// ============ Persistence (localStorage) ============
const SAVE_KEY = 'etherfall_depths_meta_v1';

function defaultMeta() {
  return { essence: 0, bestFloor: 0, totalKills: 0, upgrades: {}, ngPlus: 0 };
}

function loadMeta() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw);
    return { ...defaultMeta(), ...parsed, upgrades: parsed.upgrades || {} };
  } catch (e) {
    return defaultMeta();
  }
}

function saveMeta(meta) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch (e) {}
}

function wipeMeta() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}
