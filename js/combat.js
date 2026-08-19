// ============ Combat, movement, enemy AI ============

function logMsg(state, text, cls) {
  state.messages.push({ text, cls: cls || 'msg-info' });
  if (state.messages.length > 60) state.messages.shift();
}

function computeHit(atkDmgRange, defArmor, critChance) {
  let dmg = rngInt(Math.random, atkDmgRange[0], atkDmgRange[1]);
  dmg = Math.max(1, dmg - Math.floor(defArmor * 0.6));
  const isCrit = Math.random() * 100 < critChance;
  if (isCrit) dmg = Math.round(dmg * 1.8);
  return { dmg, isCrit };
}

function spawnEnemiesForFloor(state) {
  const { dungeon, floorNum, rng } = state;
  const candidates = ENEMY_TEMPLATES.filter(e => e.minFloor <= floorNum);
  const enemies = [];
  const roomsForSpawn = dungeon.rooms.slice(1); // skip start room
  const countPerRoom = 2;

  for (const room of roomsForSpawn) {
    const n = rngInt(dungeon.rng, 0, countPerRoom + Math.floor(floorNum / 3));
    for (let i = 0; i < n; i++) {
      const tpl = rngChoice(dungeon.rng, candidates);
      const x = rngInt(dungeon.rng, room.x, room.x + room.w - 1);
      const y = rngInt(dungeon.rng, room.y, room.y + room.h - 1);
      if (dungeon.grid[y][x] !== TILE.FLOOR) continue;
      if (x === dungeon.startX && y === dungeon.startY) continue;
      enemies.push(new Enemy(tpl, floorNum, dungeon.rng, x, y, false));
    }
  }

  const bossTpl = BOSS_TEMPLATES[floorNum];
  if (bossTpl) {
    enemies.push(new Enemy(bossTpl, floorNum, dungeon.rng, dungeon.stairsX, dungeon.stairsY - 1 >= 0 ? dungeon.stairsY - 1 : dungeon.stairsY, true));
  }

  return enemies;
}

function enemyAt(state, x, y) {
  return state.enemies.find(e => e.alive && e.x === x && e.y === y);
}

function tryPlayerMove(state, dx, dy) {
  if (state.mode !== 'playing') return;
  const p = state.player;
  p.facing = { dx, dy };
  const nx = p.x + dx, ny = p.y + dy;
  const target = enemyAt(state, nx, ny);
  if (target) {
    playerAttack(state, target);
    endPlayerTurn(state);
    return;
  }
  if (isWalkable(state.dungeon, nx, ny)) {
    p.x = nx; p.y = ny;
    handleTileEnter(state, nx, ny);
    endPlayerTurn(state);
  }
}

function handleTileEnter(state, x, y) {
  const dungeon = state.dungeon;
  const t = dungeon.grid[y][x];
  const p = state.player;
  if (t === TILE.CHEST) {
    dungeon.grid[y][x] = TILE.FLOOR;
    const loot = randomLootDrop(dungeon.rng, state.floorNum);
    if (loot) grantLoot(state, loot);
    logMsg(state, '보물 상자를 열었다!', 'msg-loot');
  } else if (t === TILE.TRAP) {
    dungeon.grid[y][x] = TILE.FLOOR;
    const dmg = rngInt(Math.random, 4, 8 + state.floorNum * 2);
    p.hp -= dmg;
    logMsg(state, `함정을 밟았다! ${dmg} 피해를 입었다.`, 'msg-combat');
    if (p.hp <= 0) { p.hp = 0; p.alive = false; }
  } else if (t === TILE.STAIRS) {
    logMsg(state, 'Enter 키를 눌러 다음 층으로 내려갈 수 있다.', 'msg-info');
  }
}

function grantLoot(state, loot) {
  const p = state.player;
  if (loot.type === 'gold') {
    const amt = Math.round(loot.amount * p.getGoldMult());
    p.gold += amt;
    logMsg(state, `골드 ${amt}를 얻었다.`, 'msg-loot');
  } else if (loot.type === 'item') {
    const ok = addItemToInventory(p, loot.item);
    logMsg(state, ok ? `${loot.item.displayName}을(를) 획득했다.` : '인벤토리가 가득 찼다!', ok ? 'msg-loot' : 'msg-combat');
  } else if (loot.type === 'consumable') {
    addItemToInventory(p, loot.item);
    logMsg(state, `${loot.item.name}을(를) 획득했다.`, 'msg-loot');
  }
}

function playerAttack(state, enemy) {
  const p = state.player;
  const { dmg, isCrit } = computeHit(p.getDmgRange(), enemy.armor, p.getCritChance());
  enemy.hp -= dmg;
  logMsg(state, `${enemy.name}에게 ${dmg} 피해${isCrit ? ' (치명타!)' : ''}`, 'msg-combat');
  const lifesteal = p.getLifesteal();
  if (lifesteal > 0) {
    const heal = Math.round(dmg * lifesteal / 100);
    if (heal > 0) p.hp = Math.min(p.getMaxHp(), p.hp + heal);
  }
  if (enemy.hp <= 0) killEnemy(state, enemy);
}

function killEnemy(state, enemy) {
  enemy.alive = false;
  state.player.kills++;
  logMsg(state, `${enemy.name}을(를) 처치했다! (+${enemy.xp} XP)`, 'msg-combat');
  const events = state.player.gainXp(enemy.xp);
  for (const lvl of events) logMsg(state, `레벨 업! Lv.${lvl}`, 'msg-level');
  const gold = Math.round(rngInt(Math.random, enemy.goldRange[0], enemy.goldRange[1]) * state.player.getGoldMult());
  state.player.gold += gold;

  if (enemy.splits && enemy.maxHp > 20) {
    for (let i = 0; i < 2; i++) {
      const childTpl = ENEMY_TEMPLATES.find(t => t.key === 'slime');
      const child = new Enemy(childTpl, Math.max(1, state.floorNum - 1), Math.random, enemy.x, enemy.y, false);
      child.maxHp = Math.round(enemy.maxHp * 0.4);
      child.hp = child.maxHp;
      state.enemies.push(child);
    }
  }

  if (enemy.isBoss) {
    logMsg(state, `보스를 처치했다!`, 'msg-level');
    if (enemy.isFinal) state.victoryPending = true;
  }
}

const SKILL_KEYS = ['1', '2', '3', '4'];

function tryUseSkill(state, index) {
  if (state.mode !== 'playing') return;
  const p = state.player;
  const skillKey = p.skills[index];
  if (!skillKey) return;
  const skill = SKILLS[skillKey];
  if ((p.cooldowns[skillKey] || 0) > 0) { logMsg(state, `${skill.name}은(는) 재사용 대기 중이다.`, 'msg-info'); return; }
  if (p.mp < skill.mp) { logMsg(state, '마나가 부족하다.', 'msg-info'); return; }

  p.mp -= skill.mp;
  p.cooldowns[skillKey] = skill.cd;

  const nearby = getEnemiesInRange(state, 5);
  let used = false;

  switch (skill.kind) {
    case 'melee_single':
    case 'ranged_single': {
      const target = nearestEnemy(state, skill.kind === 'melee_single' ? 1.6 : 6);
      if (target) {
        let dmgRange = scaleDmgRange(p.getDmgRange(), skill.dmgMult);
        let { dmg, isCrit } = computeHit(dmgRange, target.armor, p.getCritChance() + (skillKey === 'backstab' ? 25 : 0));
        if (skill.execThreshold && target.hp / target.maxHp <= skill.execThreshold) {
          dmg = target.hp;
          logMsg(state, `${target.name}을(를) 처형했다!`, 'msg-combat');
        }
        target.hp -= dmg;
        if (skill.poison) target.statusEffects.push({ type: 'poison', power: skill.poison, turnsLeft: 4 });
        logMsg(state, `${skill.name}! ${target.name}에게 ${dmg} 피해${isCrit ? ' (치명타!)' : ''}`, 'msg-combat');
        if (target.hp <= 0) killEnemy(state, target);
        used = true;
      } else {
        logMsg(state, '대상이 없다.', 'msg-info');
      }
      break;
    }
    case 'melee_aoe':
    case 'ranged_aoe': {
      const range = skill.kind === 'melee_aoe' ? 1.8 : 3.2;
      const targets = getEnemiesInRange(state, range);
      if (targets.length === 0) { logMsg(state, '주변에 대상이 없다.', 'msg-info'); }
      for (const target of targets) {
        let dmgRange = scaleDmgRange(p.getDmgRange(), skill.dmgMult);
        const { dmg, isCrit } = computeHit(dmgRange, target.armor, p.getCritChance());
        target.hp -= dmg;
        if (skill.slow) target.statusEffects.push({ type: 'slow', power: skill.slow, turnsLeft: skill.slow });
        logMsg(state, `${skill.name}! ${target.name}에게 ${dmg} 피해${isCrit ? ' (치명타!)' : ''}`, 'msg-combat');
        if (target.hp <= 0) killEnemy(state, target);
      }
      used = true;
      break;
    }
    case 'buff_self': {
      for (const stat in skill.buff) {
        p.buffs.push({ stat, value: skill.buff[stat], turnsLeft: skill.duration });
      }
      logMsg(state, `${skill.name} 시전!`, 'msg-info');
      used = true;
      break;
    }
  }

  if (skill.teleport) {
    const target = nearestEnemy(state, 8);
    if (target) {
      const spots = [[target.x-1,target.y],[target.x+1,target.y],[target.x,target.y-1],[target.x,target.y+1]];
      for (const [sx, sy] of spots) {
        if (isWalkable(state.dungeon, sx, sy) && !enemyAt(state, sx, sy)) { p.x = sx; p.y = sy; break; }
      }
    }
  }

  if (!used) { p.mp += skill.mp; p.cooldowns[skillKey] = 0; return; }
  endPlayerTurn(state);
}

function scaleDmgRange([lo, hi], mult) {
  return [Math.round(lo * mult), Math.round(hi * mult)];
}

function dist(x1, y1, x2, y2) { return Math.hypot(x1 - x2, y1 - y2); }

function getEnemiesInRange(state, range) {
  const p = state.player;
  return state.enemies.filter(e => e.alive && dist(e.x, e.y, p.x, p.y) <= range);
}

function nearestEnemy(state, maxRange) {
  const p = state.player;
  let best = null, bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d <= maxRange && d < bestD) { best = e; bestD = d; }
  }
  return best;
}

function endPlayerTurn(state) {
  state.turn++;
  state.player.tickCooldowns();
  computeFov(state.dungeon, state.player.x, state.player.y, 8);
  if (!state.player.alive) { state.mode = 'dead'; return; }
  enemiesAct(state);
  if (!state.player.alive) { state.mode = 'dead'; return; }
  if (state.victoryPending) { state.mode = 'victory'; }
}

function enemiesAct(state) {
  const p = state.player;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (e.attackCd > 0) e.attackCd--;
    e.statusEffects = e.statusEffects.filter(s => {
      if (s.type === 'poison') e.hp -= s.power;
      s.turnsLeft--;
      return s.turnsLeft > 0;
    });
    if (e.hp <= 0) { killEnemy(state, e); continue; }

    const d = dist(e.x, e.y, p.x, p.y);
    const isSlowed = e.statusEffects.some(s => s.type === 'slow');
    if (isSlowed && Math.random() < 0.5) continue;

    if (d <= 1.6) {
      if (e.attackCd <= 0) {
        const { dmg, isCrit } = computeHit(e.dmg, p.getArmor(), 4);
        p.hp -= dmg;
        logMsg(state, `${e.name}에게 ${dmg} 피해를 입었다${isCrit ? ' (치명타!)' : ''}`, 'msg-combat');
        e.attackCd = Math.round(1 / e.spd);
        if (p.hp <= 0) { p.hp = 0; p.alive = false; return; }
      }
    } else if (e.ranged && d <= 6 && hasLineOfSight(state.dungeon, e.x, e.y, p.x, p.y)) {
      if (e.attackCd <= 0) {
        const rdmg = [Math.max(1, Math.round(e.dmg[0] * 0.7)), Math.max(1, Math.round(e.dmg[1] * 0.7))];
        const { dmg, isCrit } = computeHit(rdmg, p.getArmor(), 4);
        p.hp -= dmg;
        logMsg(state, `${e.name}의 원거리 공격! ${dmg} 피해${isCrit ? ' (치명타!)' : ''}`, 'msg-combat');
        e.attackCd = Math.round(2 / e.spd);
        if (p.hp <= 0) { p.hp = 0; p.alive = false; return; }
      }
    } else if (d <= 8) {
      stepToward(state, e);
    }
  }
}

function hasLineOfSight(dungeon, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    if (dungeon.grid[y] && dungeon.grid[y][x] === TILE.WALL) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

function stepToward(state, e) {
  const p = state.player;
  const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
  const options = [];
  if (dx !== 0) options.push([dx, 0]);
  if (dy !== 0) options.push([0, dy]);
  if (dx !== 0 && dy !== 0) options.push([dx, dy]);
  shuffleArrInPlace(options);
  for (const [ox, oy] of options) {
    const nx = e.x + ox, ny = e.y + oy;
    if (isWalkable(state.dungeon, nx, ny) && !enemyAt(state, nx, ny) && !(nx === p.x && ny === p.y)) {
      e.x = nx; e.y = ny;
      return;
    }
  }
}

function shuffleArrInPlace(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

function tryDescend(state) {
  const p = state.player;
  if (p.x === state.dungeon.stairsX && p.y === state.dungeon.stairsY) {
    return true;
  }
  logMsg(state, '계단 위에 있어야 한다.', 'msg-info');
  return false;
}
