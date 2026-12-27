const STORAGE_KEY = 'denjios:settings';

const DEFAULTS = {
    theme: 'dark',          // 'dark' | 'light'
    seasonal: 'auto',       // 'off' | 'auto' | 'on'
    effectsEnabled: true,   // master switch
    wallpaper: 'default',   // 'default' | 'second' | 'third'
};

const SEASONAL_STATES = ['off', 'auto', 'on'];
let state = { ...DEFAULTS };
const listeners = new Set();

function load() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            state = { ...DEFAULTS, ...parsed };

            // Migrate legacy boolean seasonal -> 3-state
            if (typeof state.seasonal === 'boolean') {
                state.seasonal = state.seasonal ? 'auto' : 'off';
            }
            if (!SEASONAL_STATES.includes(state.seasonal)) {
                state.seasonal = 'auto';
            }
            if (typeof state.effectsEnabled !== 'boolean') {
                state.effectsEnabled = true;
            }
        }
    } catch (err) {
        console.warn('[state] Failed to load settings:', err);
    }
}

function save() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        console.warn('[state] Failed to save settings:', err);
    }
}

export function getSettings() {
    return { ...state };
}

export function getSetting(key) {
    return state[key];
}

export function setSetting(key, value) {
    if (!(key in DEFAULTS)) return;
    if (key === 'seasonal' && !SEASONAL_STATES.includes(value)) return;
    if (key === 'effectsEnabled' && typeof value !== 'boolean') return;
    if (state[key] === value) return;

    state[key] = value;
    save();
    applySetting(key, value);
    listeners.forEach(fn => {
        try { fn(key, value, { ...state }); } catch (err) { console.error(err); }
    });
}

export function subscribeSettings(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/* Applying settings to the DOM */

const WALLPAPERS = {
    default: 'url(assets/wallpaper.png)',
    second: 'url(assets/wallpaper2.png)',
    third: 'url(assets/wallpaper3.png)',
};

function applySetting(key, value) {
    if (key === 'theme') applyTheme(value);
    if (key === 'wallpaper') applyWallpaper(value);
}

export function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
}

export function applyWallpaper(name) {
    const bg = WALLPAPERS[name] || WALLPAPERS.default;
    document.documentElement.style.setProperty('--wallpaper', bg);
}

export function applyAllSettings() {
    applyTheme(state.theme);
    applyWallpaper(state.wallpaper);
}

export function initSettings() {
    load();
    applyAllSettings();
}