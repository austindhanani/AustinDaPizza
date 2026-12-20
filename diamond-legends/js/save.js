// Persistence via localStorage, with an in-memory fallback and JSON export/import.
const KEY = 'diamondLegends3D.save.v1';
const SETTINGS_KEY = 'diamondLegends3D.settings.v1';

let storageOK = true;
try {
  const t = '__dl_test__';
  localStorage.setItem(t, '1');
  localStorage.removeItem(t);
} catch {
  storageOK = false;
}
const memory = {};

export const persistent = () => storageOK;

function read(key) {
  try {
    return storageOK ? localStorage.getItem(key) : memory[key] ?? null;
  } catch {
    return memory[key] ?? null;
  }
}
function write(key, val) {
  memory[key] = val;
  if (!storageOK) return false;
  try {
    localStorage.setItem(key, val);
    return true;
  } catch {
    return false;
  }
}

export function loadSave() {
  const raw = read(KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    return data && data.version === 1 ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(state) {
  return write(KEY, JSON.stringify(state));
}

export function clearSave() {
  delete memory[KEY];
  try {
    if (storageOK) localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

export const DEFAULT_SETTINGS = {
  master: 0.8,
  sfx: 0.9,
  crowd: 0.6,
  music: 0.5,
  umpireVoice: true,
  soundOn: true, // master on/off switch for all game audio
  quality: 'high', // low | medium | high
  shadows: true,
  difficulty: 'pro', // rookie | pro | legend
  autoRun: true, // your fielder runs to the ball by himself
  pitchSpeed: 1, // multiplier on pitch travel speed
  hints: true,
  touch: 'auto', // auto | on | off
  cameraShake: true,
  startInning: 6, // games join in progress at this inning (earlier innings are simulated)
  codes: {},
};

export function loadSettings() {
  try {
    const stored = JSON.parse(read(SETTINGS_KEY));
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    // Phones/tablets start on medium graphics for smooth frame rates.
    const base = touch && !stored ? { ...DEFAULT_SETTINGS, quality: 'medium' } : DEFAULT_SETTINGS;
    return { ...base, ...(stored || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeSettings(s) {
  write(SETTINGS_KEY, JSON.stringify(s));
}

export function exportSave(state) {
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `diamond-legends-${(state.season?.teams?.USER?.abbr || 'save').toLowerCase()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function importSave(file) {
  return file.text().then((txt) => {
    const data = JSON.parse(txt);
    if (!data || data.version !== 1 || !data.season) throw new Error('Not a Diamond Legends save file.');
    return data;
  });
}
