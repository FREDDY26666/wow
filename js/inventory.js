// ============ Item generation & inventory helpers ============

let __itemUid = 1;

function generateItem(kind, typeKey, floorNum, rngOrNull, forceRarity) {
  const rng = rngOrNull || makeRng((Date.now() + __itemUid) & 0xffffffff);
  let base;
  if (kind === 'weapon') base = WEAPON_BASES.find(w => w.type === typeKey) || rngChoice(rng, WEAPON_BASES);
  else if (kind === 'armor') base = ARMOR_BASES.find(a => a.type === typeKey) || rngChoice(rng, ARMOR_BASES);
  else base = ACCESSORY_BASES.find(a => a.type === typeKey) || rngChoice(rng, ACCESSORY_BASES);

  const rarity = forceRarity || pickRarity(rng, floorNum * 1.5);
  const item = {
    uid: __itemUid++,
    kind, // weapon/armor/accessory
    slot: base.slot,
    type: base.type,
    name: base.name,
    rarity: rarity.key,
    magic: !!base.magic,
    ranged: !!base.ranged,
    affixes: [],
  };

  if (kind === 'weapon') {
    const [lo, hi] = base.baseDmg;
    item.dmg = [Math.round(lo * rarity.mult), Math.round(hi * rarity.mult)];
    item.speed = base.baseSpeed;
  } else if (kind === 'armor') {
    const [lo, hi] = base.baseArmor;
    item.armor = Math.round(rngInt(rng, lo, hi) * rarity.mult);
  }

  const affixCount = rarity.key === 'common' ? 0 : rarity.key === 'uncommon' ? 1 : rarity.key === 'rare' ? 2 : rarity.key === 'epic' ? 3 : 4;
  const pool = shuffle(rng, AFFIXES);
  for (let i = 0; i < affixCount && i < pool.length; i++) {
    const a = pool[i];
    const value = rngInt(rng, a.min, a.max) + Math.floor(floorNum * 0.4);
    item.affixes.push({ stat: a.stat, label: a.label, value, suffix: a.suffix || '' });
  }

  item.displayName = `${rarity.label} ${item.name}`;
  item.rarityColor = rarity.color;
  return item;
}

function generateConsumable(key, qty) {
  const tpl = CONSUMABLES.find(c => c.key === key);
  return { uid: __itemUid++, kind: 'consumable', key, name: tpl.name, heal: tpl.heal, mp: tpl.mp, price: tpl.price, qty: qty || 1 };
}

function randomLootDrop(rng, floorNum) {
  const roll = rng();
  if (roll < 0.35) {
    const kind = rngChoice(rng, ['weapon', 'armor', 'accessory']);
    const bases = kind === 'weapon' ? WEAPON_BASES : kind === 'armor' ? ARMOR_BASES : ACCESSORY_BASES;
    const base = rngChoice(rng, bases);
    return { type: 'item', item: generateItem(kind, base.type, floorNum, rng) };
  } else if (roll < 0.55) {
    const key = rngChoice(rng, CONSUMABLES.map(c => c.key));
    return { type: 'consumable', item: generateConsumable(key, 1) };
  } else if (roll < 0.9) {
    return { type: 'gold', amount: rngInt(rng, 3, 8 + floorNum * 3) };
  }
  return null;
}

function addItemToInventory(player, item) {
  if (item.kind === 'consumable') {
    const existing = player.inventory.find(i => i.kind === 'consumable' && i.key === item.key);
    if (existing) { existing.qty += item.qty; return true; }
  }
  if (player.inventory.length >= 24) return false;
  player.inventory.push(item);
  return true;
}

function equipItem(player, item) {
  const slot = item.slot;
  const prev = player.equipment[slot];
  player.equipment[slot] = item;
  player.inventory = player.inventory.filter(i => i.uid !== item.uid);
  if (prev) player.inventory.push(prev);
  player.hp = Math.min(player.hp, player.getMaxHp());
}

function unequipItem(player, slot) {
  const item = player.equipment[slot];
  if (!item) return;
  if (player.inventory.length >= 24) return;
  player.equipment[slot] = null;
  player.inventory.push(item);
}

function useConsumable(player, item) {
  if (item.heal) player.hp = Math.min(player.getMaxHp(), player.hp + item.heal);
  if (item.mp) player.mp = Math.min(player.getMaxMp(), player.mp + item.mp);
  item.qty--;
  if (item.qty <= 0) player.inventory = player.inventory.filter(i => i.uid !== item.uid);
}

function itemStatLine(item) {
  const parts = [];
  if (item.kind === 'weapon') parts.push(`대미지 ${item.dmg[0]}-${item.dmg[1]}`);
  if (item.kind === 'armor') parts.push(`방어력 +${item.armor}`);
  for (const a of item.affixes || []) parts.push(`${a.label} +${a.value}${a.suffix || ''}`);
  return parts.join(', ');
}
