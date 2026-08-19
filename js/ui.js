// ============ HUD / panels rendering ============

function updateHud(state) {
  const p = state.player;
  setBar('hp', p.hp, p.getMaxHp());
  setBar('mp', p.mp, p.getMaxMp());
  setBar('xp', p.xp, p.xpNext);
  document.getElementById('floor-label').textContent = `지하 ${state.floorNum}층${state.floorNum === MAX_FLOOR ? ' (최종)' : ''}`;
  document.getElementById('level-label').textContent = `${p.icon} ${p.name} Lv.${p.level}`;
  document.getElementById('gold-label').textContent = p.gold;
  document.getElementById('essence-label').textContent = state.meta.essence;
  renderSkillBar(state);
  renderMessageLog(state);
}

function setBar(prefix, cur, max) {
  const fill = document.getElementById(`${prefix}-fill`);
  const text = document.getElementById(`${prefix}-text`);
  const pct = Math.max(0, Math.min(100, (cur / max) * 100));
  fill.style.width = `${pct}%`;
  text.textContent = `${Math.max(0, Math.ceil(cur))}/${Math.floor(max)}`;
}

function renderSkillBar(state) {
  const bar = document.getElementById('skill-bar');
  bar.innerHTML = '';
  const p = state.player;
  p.skills.forEach((key, i) => {
    const skill = SKILLS[key];
    const cd = p.cooldowns[key] || 0;
    const div = document.createElement('div');
    div.className = 'skill-slot' + (cd > 0 || p.mp < skill.mp ? '' : ' ready') + (cd > 0 ? ' cooldown' : '');
    if (cd > 0) div.setAttribute('data-cd', cd);
    div.innerHTML = `<span class="key">${i + 1}</span><span class="name">${skill.name}</span>`;
    div.title = `${skill.desc} (MP ${skill.mp})`;
    bar.appendChild(div);
  });
}

let lastMsgCount = 0;
function renderMessageLog(state) {
  const log = document.getElementById('message-log');
  if (state.messages.length === lastMsgCount) return;
  lastMsgCount = state.messages.length;
  log.innerHTML = state.messages.slice(-40).map(m => `<div class="${m.cls}">${m.text}</div>`).join('');
  log.scrollTop = log.scrollHeight;
}

function renderInventory(state) {
  const p = state.player;
  const equipDiv = document.getElementById('equip-slots');
  equipDiv.innerHTML = '';
  const slotLabels = { weapon: '무기', armor: '방어구', accessory: '장신구' };
  for (const slot in slotLabels) {
    const item = p.equipment[slot];
    const div = document.createElement('div');
    div.className = 'equip-slot' + (item ? ' filled' : '');
    div.innerHTML = item ? `<span class="${item.rarityColor}">${item.displayName}</span>` : slotLabels[slot];
    if (item) {
      div.title = itemStatLine(item);
      div.onclick = () => { unequipItem(state.player, slot); renderInventory(state); };
    }
    equipDiv.appendChild(div);
  }

  const grid = document.getElementById('inventory-grid');
  grid.innerHTML = '';
  for (const item of p.inventory) {
    const div = document.createElement('div');
    div.className = 'item-slot';
    if (item.kind === 'consumable') {
      div.innerHTML = `<span>${item.name}</span><span class="qty">${item.qty}</span>`;
      div.title = item.heal ? `체력 +${item.heal}` : `마나 +${item.mp}`;
      div.onclick = () => { useConsumable(state.player, item); renderInventory(state); updateHud(state); };
    } else {
      div.innerHTML = `<span class="${item.rarityColor}">${item.displayName}</span>`;
      div.title = itemStatLine(item);
      div.onclick = () => { equipItem(state.player, item); renderInventory(state); updateHud(state); };
    }
    grid.appendChild(div);
  }
}

function renderCharacterPanel(state) {
  const p = state.player;
  const div = document.getElementById('character-stats');
  const rows = [
    ['직업', `${p.icon} ${p.name}`],
    ['레벨', p.level],
    ['경험치', `${p.xp} / ${p.xpNext}`],
    ['체력', `${Math.ceil(p.hp)} / ${p.getMaxHp()}`],
    ['마나', `${Math.ceil(p.mp)} / ${p.getMaxMp()}`],
    ['힘', p.computedStat('str')],
    ['민첩', p.computedStat('agi')],
    ['지능', p.computedStat('int')],
    ['체력(VIT)', p.computedStat('vit')],
    ['방어력', p.getArmor()],
    ['공격력', `${p.getDmgRange()[0]} - ${p.getDmgRange()[1]}`],
    ['치명타 확률', `${p.getCritChance().toFixed(1)}%`],
    ['흡혈', `${p.getLifesteal()}%`],
    ['골드', p.gold],
    ['처치 수', p.kills],
  ];
  div.innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
}

function toggleOverlay(id, state) {
  const el = document.getElementById(id);
  const isOpen = el.style.display !== 'none';
  document.querySelectorAll('.overlay-panel').forEach(p => p.style.display = 'none');
  if (!isOpen) {
    el.style.display = 'block';
    state.mode = id === 'pause-panel' ? 'paused' : 'menu';
    if (id === 'inventory-panel') renderInventory(state);
    if (id === 'character-panel') renderCharacterPanel(state);
  } else {
    state.mode = 'playing';
  }
}

function closeAllOverlays(state) {
  document.querySelectorAll('.overlay-panel').forEach(p => p.style.display = 'none');
  state.mode = 'playing';
}
