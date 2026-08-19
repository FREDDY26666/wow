// ============ Canvas rendering ============
const TILE_SIZE = 24;

const ENEMY_COLORS = {
  rat: '#a08060', goblin: '#5fae4a', skeleton: '#d8d8c8', slime: '#4ac2a8',
  archer: '#5fae4a', orc: '#3f8f3f', wraith: '#8a6fd6', cultist: '#c05af0',
  ogre: '#7a5230', wight: '#6f8fbf', demon: '#d94f4f', lich_pupil: '#9f4fd9',
  boss_slimequeen: '#2ee0b8', boss_ogreking: '#a5622a', boss_wraithlord: '#6d4fd9', boss_heart: '#ff3050',
};

function render(state) {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#050408';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = Math.floor(canvas.width / TILE_SIZE);
  const rows = Math.floor(canvas.height / TILE_SIZE);
  const p = state.player;
  const dungeon = state.dungeon;

  let camX = p.x - Math.floor(cols / 2);
  let camY = p.y - Math.floor(rows / 2);
  camX = Math.max(0, Math.min(camX, dungeon.width - cols));
  camY = Math.max(0, Math.min(camY, dungeon.height - rows));
  if (dungeon.width < cols) camX = -(Math.floor((cols - dungeon.width) / 2));
  if (dungeon.height < rows) camY = -(Math.floor((rows - dungeon.height) / 2));

  for (let sy = 0; sy < rows; sy++) {
    for (let sx = 0; sx < cols; sx++) {
      const wx = camX + sx, wy = camY + sy;
      if (wx < 0 || wy < 0 || wx >= dungeon.width || wy >= dungeon.height) continue;
      const explored = dungeon.explored[wy][wx];
      if (!explored) continue;
      const visible = dungeon.visible[wy][wx];
      const t = dungeon.grid[wy][wx];
      drawTile(ctx, sx, sy, t, visible);
    }
  }

  // entities (only if visible)
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const wx = e.x, wy = e.y;
    if (wx < camX || wy < camY || wx >= camX + cols || wy >= camY + rows) continue;
    if (!dungeon.visible[wy][wx]) continue;
    drawEntity(ctx, wx - camX, wy - camY, ENEMY_COLORS[e.key] || '#ccc', e.glyph, e.isBoss);
    drawHpBar(ctx, wx - camX, wy - camY, e.hp / e.maxHp, e.isBoss);
  }

  // player
  drawEntity(ctx, p.x - camX, p.y - camY, '#ffe08a', '@', false);

  updateMinimap(state);
}

function drawTile(ctx, sx, sy, t, visible) {
  const px = sx * TILE_SIZE, py = sy * TILE_SIZE;
  let color;
  switch (t) {
    case TILE.WALL: color = visible ? '#2c2740' : '#171426'; break;
    case TILE.FLOOR: color = visible ? '#3a3552' : '#1e1c2c'; break;
    case TILE.DOOR: color = visible ? '#6b4a2a' : '#3a2a1a'; break;
    case TILE.STAIRS: color = visible ? '#e8c165' : '#6b5a30'; break;
    case TILE.CHEST: color = visible ? '#c9963e' : '#5a4620'; break;
    case TILE.TRAP: color = visible ? '#7a2a2a' : '#3a1616'; break;
    default: color = '#000';
  }
  ctx.fillStyle = color;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  if (t === TILE.WALL) {
    ctx.strokeStyle = visible ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.5)';
    ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }
  if (t === TILE.STAIRS && visible) {
    ctx.fillStyle = '#0b0a12';
    ctx.font = `${TILE_SIZE - 6}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('>', px + TILE_SIZE / 2, py + TILE_SIZE / 2 + 1);
  }
  if (t === TILE.CHEST && visible) {
    ctx.fillStyle = '#3a2a10';
    ctx.font = `${TILE_SIZE - 8}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▣', px + TILE_SIZE / 2, py + TILE_SIZE / 2 + 1);
  }
}

function drawEntity(ctx, sx, sy, color, glyph, isBoss) {
  const px = sx * TILE_SIZE + TILE_SIZE / 2, py = sy * TILE_SIZE + TILE_SIZE / 2;
  ctx.beginPath();
  ctx.arc(px, py, isBoss ? TILE_SIZE * 0.48 : TILE_SIZE * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (isBoss) { ctx.strokeStyle = '#ff3050'; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.fillStyle = '#0b0a12';
  ctx.font = `bold ${isBoss ? TILE_SIZE - 6 : TILE_SIZE - 10}px monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(glyph, px, py + 1);
}

function drawHpBar(ctx, sx, sy, ratio, isBoss) {
  const px = sx * TILE_SIZE, py = sy * TILE_SIZE - 5;
  const w = TILE_SIZE;
  ctx.fillStyle = '#300';
  ctx.fillRect(px, py, w, 3);
  ctx.fillStyle = isBoss ? '#ff3050' : '#e05050';
  ctx.fillRect(px, py, w * Math.max(0, ratio), 3);
}

function updateMinimap(state) {
  const canvas = document.getElementById('minimap-canvas');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const dungeon = state.dungeon;
  const scale = Math.min(canvas.width / dungeon.width, canvas.height / dungeon.height);
  ctx.save();
  const offX = (canvas.width - dungeon.width * scale) / 2;
  const offY = (canvas.height - dungeon.height * scale) / 2;
  ctx.translate(offX, offY);
  for (let y = 0; y < dungeon.height; y++) {
    for (let x = 0; x < dungeon.width; x++) {
      if (!dungeon.explored[y][x]) continue;
      const t = dungeon.grid[y][x];
      if (t === TILE.WALL) continue;
      ctx.fillStyle = t === TILE.STAIRS ? '#e8c165' : dungeon.visible[y][x] ? '#8a5cf6' : '#443a66';
      ctx.fillRect(x * scale, y * scale, Math.max(1, scale), Math.max(1, scale));
    }
  }
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(state.player.x * scale - 1, state.player.y * scale - 1, Math.max(2, scale + 2), Math.max(2, scale + 2));
  ctx.restore();
}
