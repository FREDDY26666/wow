// ============ Player & Enemy entities ============

function xpForLevel(lvl) {
  return Math.floor(20 * Math.pow(lvl, 1.55));
}

class Player {
  constructor(classKey, meta) {
    const cls = CLASSES[classKey];
    this.classKey = classKey;
    this.name = cls.name;
    this.icon = cls.icon;
    this.level = 1;
    this.xp = 0;
    this.xpNext = xpForLevel(1);
    this.statPoints = 0;

    this.base = { ...cls.baseStats };
    // apply meta permanent upgrades
    this.meta = meta;
    const bonusHp = (meta.upgrades.vit1 || 0) * 15;
    const bonusMp = (meta.upgrades.int1 || 0) * 10;
    this.base.maxHp += bonusHp;
    this.base.maxMp += bonusMp;

    this.x = 0; this.y = 0;
    this.gold = 20 + (meta.upgrades.start_gold || 0) * 25;

    this.equipment = { weapon: null, armor: null, accessory: null };
    this.inventory = [];
    this.skills = cls.skills;
    this.cooldowns = {};
    this.buffs = []; // {stat, value, turnsLeft}
    this.statusEffects = []; // poison etc {type, turnsLeft, power}

    this.facing = { dx: 0, dy: 1 };
    this.kills = 0;
    this.alive = true;

    this.hp = this.getMaxHp();
    this.mp = this.getMaxMp();

    // give starting weapon
    const startW = generateItem('weapon', cls.startWeapon, 1, () => 0.99, RARITIES[0]);
    this.equipment.weapon = startW;
    this.inventory.push(generateConsumable('potion_hp_small', 2));
  }

  computedStat(key) {
    let v = this.base[key] || 0;
    for (const slot of ['weapon', 'armor', 'accessory']) {
      const it = this.equipment[slot];
      if (it && it.affixes) {
        for (const a of it.affixes) if (a.stat === key) v += a.value;
      }
    }
    for (const b of this.buffs) if (b.stat === key) v += b.value;
    return v;
  }

  getMaxHp() {
    return Math.floor(this.computedStat('maxHp') + this.computedStat('vit') * 4);
  }
  getMaxMp() {
    return Math.floor(this.computedStat('maxMp') + this.computedStat('int') * 2);
  }
  getArmor() {
    const w = this.equipment.armor;
    let a = w ? (w.armor || 0) : 0;
    a += (this.meta.upgrades.armor1 || 0) * 2;
    return a + this.computedStat('armorFlat');
  }
  getDmgRange() {
    const w = this.equipment.weapon;
    let [lo, hi] = w ? w.dmg : [1, 2];
    const statBonus = w && w.magic ? this.computedStat('int') * 0.8 : this.computedStat('str') * 0.6;
    const dmgPct = 1 + ((this.meta.upgrades.dmgPct || 0) * 5) / 100;
    return [Math.round((lo + statBonus) * dmgPct), Math.round((hi + statBonus) * dmgPct)];
  }
  getCritChance() {
    return 5 + this.computedStat('agi') * 0.5 + this.computedStat('critChance');
  }
  getLifesteal() {
    return this.computedStat('lifesteal');
  }
  getGoldMult() {
    return 1 + ((this.meta.upgrades.gold1 || 0) * 10) / 100;
  }

  gainXp(amount) {
    this.xp += amount;
    const events = [];
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = xpForLevel(this.level);
      this.statPoints += 3;
      this.base.maxHp += 6;
      this.base.maxMp += 3;
      this.hp = this.getMaxHp();
      this.mp = this.getMaxMp();
      events.push(this.level);
    }
    return events;
  }

  tickCooldowns() {
    for (const k in this.cooldowns) if (this.cooldowns[k] > 0) this.cooldowns[k]--;
    this.buffs = this.buffs.filter(b => { b.turnsLeft--; return b.turnsLeft > 0; });
    this.statusEffects = this.statusEffects.filter(s => {
      if (s.type === 'poison') this.hp -= s.power;
      s.turnsLeft--;
      return s.turnsLeft > 0 && this.hp > 0;
    });
    if (this.hp <= 0) this.alive = false;
  }
}

class Enemy {
  constructor(template, floorNum, rng, x, y, isBoss) {
    const scale = 1 + (floorNum - 1) * 0.18;
    this.key = template.key;
    this.name = template.name;
    this.glyph = template.glyph;
    this.maxHp = Math.round(template.hp * scale);
    this.hp = this.maxHp;
    this.dmg = [Math.round(template.dmg[0] * scale), Math.round(template.dmg[1] * scale)];
    this.armor = template.armor;
    this.spd = template.spd;
    this.xp = Math.round(template.xp * scale);
    this.goldRange = template.gold;
    this.ranged = !!template.ranged;
    this.splits = !!template.splits;
    this.isBoss = !!isBoss;
    this.isFinal = !!template.final;
    this.x = x; this.y = y;
    this.alive = true;
    this.state = 'idle'; // idle, chase, attack
    this.statusEffects = [];
    this.moveAccum = 0;
    this.attackCd = 0;
  }
}
