const STORAGE_KEY = 'denjios:session';

let state = {
    desktop: {},  // appId -> { pos, size, minimized, maximized }
    mobile: {
        open: [],       // ordered appIds (oldest first)
        current: null,  // appId visible in the foreground
    },
};

let loaded = false;

function load() {
    if (loaded) return;
    loaded = true;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            state.desktop = parsed.desktop && typeof parsed.desktop === 'object' ? parsed.desktop : {};
            state.mobile = {
                open: Array.isArray(parsed.mobile?.open) ? parsed.mobile.open : [],
                current: parsed.mobile?.current ?? null,
            };
        }
    } catch (err) {
        console.warn('[session] Failed to load:', err);
    }
}

let saveTimer = null;
function save() {
    load();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn('[session] Failed to save:', err);
        }
    }, 120);
}

/* Desktop */

export function getDesktopSession() {
    load();
    return state.desktop;
}

export function setDesktopWindowState(appId, data) {
    load();
    state.desktop[appId] = data;
    save();
}

export function removeDesktopWindowState(appId) {
    load();
    if (appId in state.desktop) {
        delete state.desktop[appId];
        save();
    }
}

/* Mobile */

export function getMobileSession() {
    load();
    return {
        open: [...state.mobile.open],
        current: state.mobile.current,
    };
}

export function setMobileSession(openIds, currentId) {
    load();
    state.mobile.open = Array.from(openIds);
    state.mobile.current = currentId || null;
    save();
}