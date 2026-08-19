// ============ Static game data ============

const RARITIES = [
  { key: 'common',    label: '일반',   mult: 1.0,  color: 'rarity-common',    weight: 100 },
  { key: 'uncommon',  label: '고급',   mult: 1.35, color: 'rarity-uncommon',  weight: 45 },
  { key: 'rare',      label: '희귀',   mult: 1.8,  color: 'rarity-rare',      weight: 18 },
  { key: 'epic',      label: '영웅',   mult: 2.4,  color: 'rarity-epic',      weight: 6 },
  { key: 'legendary', label: '전설',   mult: 3.2,  color: 'rarity-legendary', weight: 1.5 },
];

function pickRarity(rng, floorBonus) {
  // floorBonus nudges odds toward higher rarities on deeper floors
  const weights = RARITIES.map((r, i) => r.weight + i * floorBonus);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    if (roll < weights[i]) return RARITIES[i];
    roll -= weights[i];
  }
  return RARITIES[0];
}

const WEAPON_BASES = [
  { name: '단검', slot: 'weapon', type: 'dagger', baseDmg: [3, 6], baseSpeed: 1.3 },
  { name: '롱소드', slot: 'weapon', type: 'sword', baseDmg: [6, 11], baseSpeed: 1.0 },
  { name: '워해머', slot: 'weapon', type: 'hammer', baseDmg: [10, 18], baseSpeed: 0.7 },
  { name: '지팡이', slot: 'weapon', type: 'staff', baseDmg: [5, 9], baseSpeed: 1.0, magic: true },
  { name: '장궁', slot: 'weapon', type: 'bow', baseDmg: [4, 8], baseSpeed: 1.1, ranged: true },
];

const ARMOR_BASES = [
  { name: '가죽 갑옷', slot: 'armor', type: 'light', baseArmor: [2, 4] },
  { name: '사슬 갑옷', slot: 'armor', type: 'medium', baseArmor: [4, 7] },
  { name: '판금 갑옷', slot: 'armor', type: 'heavy', baseArmor: [7, 11] },
  { name: '로브', slot: 'armor', type: 'cloth', baseArmor: [1, 3], magic: true },
];

const ACCESSORY_BASES = [
  { name: '반지', slot: 'accessory', type: 'ring' },
  { name: '목걸이', slot: 'accessory', type: 'amulet' },
  { name: '망토', slot: 'accessory', type: 'cloak' },
];

const AFFIXES = [
  { key: 'str', label: '힘', min: 1, max: 5, stat: 'str' },
  { key: 'agi', label: '민첩', min: 1, max: 5, stat: 'agi' },
  { key: 'int', label: '지능', min: 1, max: 5, stat: 'int' },
  { key: 'vit', label: '체력', min: 1, max: 5, stat: 'vit' },
  { key: 'hp', label: '최대 체력', min: 5, max: 20, stat: 'maxHp' },
  { key: 'mp', label: '최대 마나', min: 3, max: 12, stat: 'maxMp' },
  { key: 'crit', label: '치명타 확률', min: 1, max: 6, stat: 'critChance', suffix: '%' },
  { key: 'lifesteal', label: '흡혈', min: 1, max: 5, stat: 'lifesteal', suffix: '%' },
];

const CLASSES = {
  warrior: {
    key: 'warrior', name: '전사', icon: '⚔️',
    desc: '높은 체력과 근접 화력을 가진 정통 근접 전투 직업.',
    baseStats: { str: 8, agi: 4, int: 2, vit: 8, maxHp: 60, maxMp: 20 },
    startWeapon: 'sword',
    skills: ['power_strike', 'whirlwind', 'battle_shout', 'execute'],
  },
  mage: {
    key: 'mage', name: '마법사', icon: '🔮',
    desc: '강력한 원거리 마법으로 적을 섬멸하는 지능형 딜러.',
    baseStats: { str: 2, agi: 4, int: 9, vit: 4, maxHp: 40, maxMp: 60 },
    startWeapon: 'staff',
    skills: ['fireball', 'frost_nova', 'arcane_missile', 'meteor'],
  },
  rogue: {
    key: 'rogue', name: '도적', icon: '🗡️',
    desc: '빠른 속도와 치명타로 순식간에 적을 처치하는 암살자.',
    baseStats: { str: 5, agi: 9, int: 3, vit: 5, maxHp: 48, maxMp: 30 },
    startWeapon: 'dagger',
    skills: ['backstab', 'shadow_step', 'poison_blade', 'fan_of_knives'],
  },
};

const SKILLS = {
  power_strike: { name: '강타', mp: 8, cd: 3, dmgMult: 2.2, desc: '한 대상에게 강력한 일격', kind: 'melee_single' },
  whirlwind:    { name: '회전 베기', mp: 14, cd: 5, dmgMult: 1.3, desc: '주변 모든 적 공격', kind: 'melee_aoe' },
  battle_shout: { name: '전투 함성', mp: 10, cd: 8, buff: { str: 6, vit: 4 }, duration: 6, desc: '힘과 체력 증가', kind: 'buff_self' },
  execute:      { name: '처형', mp: 18, cd: 6, dmgMult: 3.5, execThreshold: 0.3, desc: '체력이 낮은 적 즉시 처치 시도', kind: 'melee_single' },

  fireball:      { name: '파이어볼', mp: 12, cd: 3, dmgMult: 2.6, desc: '화염구 발사', kind: 'ranged_single' },
  frost_nova:    { name: '서리 폭발', mp: 16, cd: 6, dmgMult: 1.4, slow: 3, desc: '주변 적 빙결 및 둔화', kind: 'ranged_aoe' },
  arcane_missile:{ name: '비전 화살', mp: 6, cd: 1, dmgMult: 1.1, desc: '빠른 마법 화살', kind: 'ranged_single' },
  meteor:        { name: '메테오', mp: 28, cd: 10, dmgMult: 4.5, desc: '광역 대미지 대폭발', kind: 'ranged_aoe' },

  backstab:      { name: '기습', mp: 8, cd: 3, dmgMult: 2.8, desc: '치명타 확률 대폭 상승 공격', kind: 'melee_single' },
  shadow_step:   { name: '그림자 이동', mp: 10, cd: 5, teleport: true, desc: '적 뒤로 순간이동 후 공격', kind: 'melee_single' },
  poison_blade:  { name: '맹독 칼날', mp: 9, cd: 4, dmgMult: 1.2, poison: 4, desc: '중독 대미지 부여', kind: 'melee_single' },
  fan_of_knives: { name: '단검 난사', mp: 14, cd: 5, dmgMult: 1.5, desc: '주변 모든 적에게 단검 투척', kind: 'ranged_aoe' },
};

const ENEMY_TEMPLATES = [
  { key: 'rat',       name: '거대 쥐',     glyph: 'r', hp: 12, dmg: [2,4],  armor: 0, spd: 1.0, xp: 4,  gold: [1,3],  minFloor: 1 },
  { key: 'goblin',    name: '고블린',     glyph: 'g', hp: 18, dmg: [3,6],  armor: 1, spd: 1.1, xp: 7,  gold: [2,5],  minFloor: 1 },
  { key: 'skeleton',  name: '스켈레톤',   glyph: 's', hp: 24, dmg: [4,7],  armor: 2, spd: 0.9, xp: 10, gold: [3,7],  minFloor: 2 },
  { key: 'slime',     name: '슬라임',     glyph: 'o', hp: 30, dmg: [2,5],  armor: 0, spd: 0.6, xp: 8,  gold: [1,4],  minFloor: 1, splits: true },
  { key: 'archer',    name: '고블린 궁수', glyph: 'a', hp: 16, dmg: [4,8],  armor: 0, spd: 1.0, xp: 11, gold: [3,6],  minFloor: 2, ranged: true },
  { key: 'orc',       name: '오크 전사',   glyph: 'O', hp: 40, dmg: [6,11], armor: 3, spd: 0.9, xp: 16, gold: [5,10], minFloor: 3 },
  { key: 'wraith',    name: '망령',       glyph: 'w', hp: 28, dmg: [5,9],  armor: 1, spd: 1.3, xp: 15, gold: [4,9],  minFloor: 3 },
  { key: 'cultist',   name: '광신도',     glyph: 'c', hp: 22, dmg: [5,10], armor: 0, spd: 1.0, xp: 14, gold: [4,8],  minFloor: 4, ranged: true },
  { key: 'ogre',      name: '오우거',     glyph: 'G', hp: 65, dmg: [9,15], armor: 4, spd: 0.7, xp: 26, gold: [8,16], minFloor: 5 },
  { key: 'wight',     name: '와이트',     glyph: 'W', hp: 48, dmg: [7,13], armor: 3, spd: 1.0, xp: 24, gold: [7,14], minFloor: 5 },
  { key: 'demon',     name: '하급 악마',   glyph: 'D', hp: 55, dmg: [8,14], armor: 3, spd: 1.1, xp: 28, gold: [9,17], minFloor: 6 },
  { key: 'lich_pupil',name: '리치의 사도', glyph: 'L', hp: 40, dmg: [10,16],armor: 1, spd: 1.0, xp: 30, gold: [10,18],minFloor: 6, ranged: true },
];

const BOSS_TEMPLATES = {
  3: { key: 'boss_slimequeen', name: '슬라임 여왕', glyph: 'Q', hp: 140, dmg: [8,14], armor: 2, spd: 0.8, xp: 90, gold: [30,50], splits: true },
  5: { key: 'boss_ogreking',   name: '오우거 왕',   glyph: 'K', hp: 240, dmg: [12,20], armor: 5, spd: 0.8, xp: 160, gold: [50,80] },
  7: { key: 'boss_wraithlord', name: '망령 군주',   glyph: 'N', hp: 320, dmg: [15,24], armor: 4, spd: 1.2, xp: 240, gold: [70,110], ranged: true },
  8: { key: 'boss_heart',      name: '미궁의 심장', glyph: 'H', hp: 500, dmg: [18,30], armor: 6, spd: 1.0, xp: 500, gold: [150,250], ranged: true, final: true },
};

const MAX_FLOOR = 8;

const CONSUMABLES = [
  { key: 'potion_hp_small', name: '작은 회복 물약', heal: 25, mp: 0, price: 15 },
  { key: 'potion_hp_large', name: '큰 회복 물약',   heal: 60, mp: 0, price: 35 },
  { key: 'potion_mp_small', name: '작은 마나 물약', heal: 0, mp: 20, price: 15 },
  { key: 'potion_mp_large', name: '큰 마나 물약',   heal: 0, mp: 45, price: 35 },
];

const META_UPGRADES = [
  { key: 'vit1', name: '강인한 육체 I', desc: '최대 체력 +15', cost: 20, stat: 'maxHp', value: 15, max: 5 },
  { key: 'int1', name: '심오한 지식 I', desc: '최대 마나 +10', cost: 20, stat: 'maxMp', value: 10, max: 5 },
  { key: 'str1', name: '단련된 근력 I', desc: '공격력 +5%', cost: 25, stat: 'dmgPct', value: 5, max: 5 },
  { key: 'gold1', name: '행운의 손길', desc: '골드 획득 +10%', cost: 20, stat: 'goldPct', value: 10, max: 5 },
  { key: 'start_gold', name: '여행자의 자금', desc: '시작 골드 +25', cost: 15, stat: 'startGold', value: 25, max: 5 },
  { key: 'armor1', name: '단단한 가죽', desc: '방어력 +2', cost: 25, stat: 'armorFlat', value: 2, max: 5 },
];
