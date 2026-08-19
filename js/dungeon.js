// ============ Procedural dungeon generation ============
const TILE = {
  WALL: 0,
  FLOOR: 1,
  DOOR: 2,
  STAIRS: 3,
  CHEST: 4,
  TRAP: 5,
};

class Room {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
  }
  get cx() { return Math.floor(this.x + this.w / 2); }
  get cy() { return Math.floor(this.y + this.h / 2); }
  intersects(other, pad = 1) {
    return (
      this.x - pad < other.x + other.w &&
      this.x + this.w + pad > other.x &&
      this.y - pad < other.y + other.h &&
      this.y + this.h + pad > other.y
    );
  }
}

function generateDungeon(seed, floorNum) {
  const rng = makeRng(seed);
  const W = 48 + Math.min(floorNum * 2, 20);
  const H = 34 + Math.min(floorNum * 2, 14);
  const grid = new Array(H);
  for (let y = 0; y < H; y++) grid[y] = new Array(W).fill(TILE.WALL);

  const rooms = [];
  const maxRooms = 10 + Math.floor(floorNum * 1.2);
  const attempts = maxRooms * 6;

  for (let i = 0; i < attempts && rooms.length < maxRooms; i++) {
    const rw = rngInt(rng, 5, 10);
    const rh = rngInt(rng, 4, 8);
    const rx = rngInt(rng, 1, W - rw - 2);
    const ry = rngInt(rng, 1, H - rh - 2);
    const room = new Room(rx, ry, rw, rh);
    if (rooms.some(r => room.intersects(r, 2))) continue;
    rooms.push(room);
    carveRoom(grid, room);
  }

  // connect rooms in order (with a bit of extra connectivity)
  for (let i = 1; i < rooms.length; i++) {
    connectRooms(grid, rng, rooms[i - 1], rooms[i]);
    if (rngChance(rng, 0.3) && i > 1) {
      connectRooms(grid, rng, rooms[rngInt(rng, 0, i - 2)], rooms[i]);
    }
  }

  // place doors at corridor/room boundaries occasionally (visual only, walkable)
  // stairs in last room, far from start
  const startRoom = rooms[0];
  let stairsRoom = rooms[rooms.length - 1];
  let bestDist = -1;
  for (const r of rooms) {
    const d = Math.abs(r.cx - startRoom.cx) + Math.abs(r.cy - startRoom.cy);
    if (d > bestDist) { bestDist = d; stairsRoom = r; }
  }
  grid[stairsRoom.cy][stairsRoom.cx] = TILE.STAIRS;

  // chests
  const chestCount = rngInt(rng, 2, 4);
  const chestRooms = shuffle(rng, rooms.slice(1)).slice(0, chestCount);
  for (const r of chestRooms) {
    if (r === startRoom || r === stairsRoom) continue;
    const cx = rngInt(rng, r.x, r.x + r.w - 1);
    const cy = rngInt(rng, r.y, r.y + r.h - 1);
    if (grid[cy][cx] === TILE.FLOOR) grid[cy][cx] = TILE.CHEST;
  }

  // traps
  const trapCount = rngInt(rng, 1, 3 + Math.floor(floorNum / 2));
  for (let i = 0; i < trapCount; i++) {
    const r = rngChoice(rng, rooms);
    if (r === startRoom) continue;
    const tx = rngInt(rng, r.x, r.x + r.w - 1);
    const ty = rngInt(rng, r.y, r.y + r.h - 1);
    if (grid[ty][tx] === TILE.FLOOR) grid[ty][tx] = TILE.TRAP;
  }

  return {
    grid, width: W, height: H, rooms,
    startX: startRoom.cx, startY: startRoom.cy,
    stairsX: stairsRoom.cx, stairsY: stairsRoom.cy,
    visible: makeBoolGrid(W, H, false),
    explored: makeBoolGrid(W, H, false),
    rng,
  };
}

function makeBoolGrid(w, h, val) {
  const g = new Array(h);
  for (let y = 0; y < h; y++) g[y] = new Array(w).fill(val);
  return g;
}

function carveRoom(grid, room) {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      grid[y][x] = TILE.FLOOR;
    }
  }
}

function carveCorridorH(grid, x1, x2, y) {
  const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
  for (let x = a; x <= b; x++) if (grid[y][x] === TILE.WALL) grid[y][x] = TILE.FLOOR;
}
function carveCorridorV(grid, y1, y2, x) {
  const [a, b] = y1 < y2 ? [y1, y2] : [y2, y1];
  for (let y = a; y <= b; y++) if (grid[y][x] === TILE.WALL) grid[y][x] = TILE.FLOOR;
}

function connectRooms(grid, rng, r1, r2) {
  const x1 = r1.cx, y1 = r1.cy, x2 = r2.cx, y2 = r2.cy;
  if (rngChance(rng, 0.5)) {
    carveCorridorH(grid, x1, x2, y1);
    carveCorridorV(grid, y1, y2, x2);
  } else {
    carveCorridorV(grid, y1, y2, x1);
    carveCorridorH(grid, x1, x2, y2);
  }
}

function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isWalkable(dungeon, x, y) {
  if (x < 0 || y < 0 || x >= dungeon.width || y >= dungeon.height) return false;
  const t = dungeon.grid[y][x];
  return t !== TILE.WALL;
}

// simple recursive-shadowcasting-lite: circular FOV via bresenham rays
function computeFov(dungeon, px, py, radius) {
  for (let y = 0; y < dungeon.height; y++) {
    for (let x = 0; x < dungeon.width; x++) dungeon.visible[y][x] = false;
  }
  const rays = 180;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let x = px, y = py;
    for (let step = 0; step < radius; step++) {
      x += dx; y += dy;
      const ix = Math.round(x), iy = Math.round(y);
      if (ix < 0 || iy < 0 || ix >= dungeon.width || iy >= dungeon.height) break;
      dungeon.visible[iy][ix] = true;
      dungeon.explored[iy][ix] = true;
      if (dungeon.grid[iy][ix] === TILE.WALL) break;
    }
  }
  dungeon.visible[py][px] = true;
  dungeon.explored[py][px] = true;
}
