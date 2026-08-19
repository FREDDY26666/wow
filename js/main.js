// ============ Main game orchestration ============

let state = null;
let meta = loadMeta();

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
  document.getElementById(id).style.display = 'flex';
}

function initBoot() {
  showScreen('boot-screen');
  document.getElementById('btn-wipe').style.display = hasSave() ? 'inline-block' : 'none';
  document.getElementById('btn-start').onclick = () => {
    meta = loadMeta();
    renderTownScreen(meta);
    showScreen('town-screen');
  };
  document.getElementById('btn-wipe').onclick = () => {
    if (confirm('정말로 모든 저장 데이터를 삭제하시겠습니까?')) {
      wipeMeta();
      meta = loadMeta();
      initBoot();
    }
  };
  document.getElementById('btn-descend').onclick = () => {
    startRun(getSelectedClass());
  };
}

function startRun(classKey) {
  const runSeed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  state = {
    player: new Player(classKey, meta),
    floorNum: 1,
    runSeed,
    messages: [],
    mode: 'playing',
    meta,
    turn: 0,
    victoryPending: false,
  };
  lastMsgCount = 0;
  logMsg(state, `${state.player.name}(으)로 미궁에 입장했다.`, 'msg-info');
  enterFloor(state, 1);
  showScreen('game-screen');
}

function enterFloor(state, floorNum) {
  state.floorNum = floorNum;
  const floorSeed = (state.runSeed + floorNum * 7919) >>> 0;
  const dungeon = generateDungeon(floorSeed, floorNum);
  state.dungeon = dungeon;
  state.player.x = dungeon.startX;
  state.player.y = dungeon.startY;
  computeFov(dungeon, state.player.x, state.player.y, 8);
  state.enemies = spawnEnemiesForFloor(state);
  logMsg(state, `지하 ${floorNum}층에 도착했다.`, 'msg-info');
}

function handleDescend() {
  if (!tryDescend(state)) return;
  if (state.floorNum >= MAX_FLOOR) {
    // final floor requires boss kill, handled via victoryPending
    logMsg(state, '미궁의 심장을 먼저 처치해야 한다.', 'msg-info');
    return;
  }
  enterFloor(state, state.floorNum + 1);
}

function endRun(victory) {
  const p = state.player;
  const floorReached = state.floorNum;
  const essenceGain = Math.round(floorReached * 8 + p.kills * 1.2 + p.level * 3 + (victory ? 80 : 0));
  meta.essence += essenceGain;
  meta.bestFloor = Math.max(meta.bestFloor, floorReached);
  meta.totalKills += p.kills;
  if (victory) meta.ngPlus = (meta.ngPlus || 0) + 1;
  saveMeta(meta);

  const summaryHtml = `
    <div>도달 층: ${floorReached}층</div>
    <div>캐릭터 레벨: ${p.level}</div>
    <div>처치 수: ${p.kills}</div>
    <div>획득 에테르 정수: +${essenceGain} 💎</div>
  `;
  if (victory) {
    document.getElementById('victory-summary').innerHTML = summaryHtml;
    showScreen('victory-screen');
  } else {
    document.getElementById('death-summary').innerHTML = summaryHtml;
    showScreen('death-screen');
  }
}

function backToTown() {
  renderTownScreen(meta);
  showScreen('town-screen');
}

document.addEventListener('keydown', (ev) => {
  if (!state) return;
  const key = ev.key.toLowerCase();

  if (key === 'escape') {
    if (state.mode === 'playing' || state.mode === 'paused') {
      ev.preventDefault();
      toggleOverlay('pause-panel', state);
    } else if (state.mode === 'menu') {
      closeAllOverlays(state);
    }
    return;
  }
  if (key === 'i') { ev.preventDefault(); toggleOverlay('inventory-panel', state); return; }
  if (key === 'c') { ev.preventDefault(); toggleOverlay('character-panel', state); return; }

  if (state.mode !== 'playing') return;

  let handled = true;
  switch (key) {
    case 'w': case 'arrowup': tryPlayerMove(state, 0, -1); break;
    case 's': case 'arrowdown': tryPlayerMove(state, 0, 1); break;
    case 'a': case 'arrowleft': tryPlayerMove(state, -1, 0); break;
    case 'd': case 'arrowright': tryPlayerMove(state, 1, 0); break;
    case '1': tryUseSkill(state, 0); break;
    case '2': tryUseSkill(state, 1); break;
    case '3': tryUseSkill(state, 2); break;
    case '4': tryUseSkill(state, 3); break;
    case 'enter': handleDescend(); break;
    default: handled = false;
  }
  if (handled) ev.preventDefault();
});

document.getElementById('btn-resume').onclick = () => closeAllOverlays(state);
document.getElementById('btn-save-quit').onclick = () => {
  closeAllOverlays(state);
  backToTown();
};
document.getElementById('btn-death-continue').onclick = () => backToTown();
document.getElementById('btn-victory-continue').onclick = () => backToTown();

function gameLoop() {
  if (state) {
    if (state.mode === 'dead') {
      endRun(false);
      state = null;
    } else if (state.mode === 'victory') {
      endRun(true);
      state = null;
    } else {
      render(state);
      updateHud(state);
      if (state.mode === 'menu') {
        const invOpen = document.getElementById('inventory-panel').style.display !== 'none';
        const chrOpen = document.getElementById('character-panel').style.display !== 'none';
        if (invOpen) renderInventory(state);
        if (chrOpen) renderCharacterPanel(state);
      }
    }
  }
  requestAnimationFrame(gameLoop);
}

initBoot();
requestAnimationFrame(gameLoop);
