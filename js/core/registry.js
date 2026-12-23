const apps = new Map();

export function registerApp(def) {
    if (!def || !def.id) throw new Error('App definition needs an id');
    apps.set(def.id, def);
}

export function getApp(id) {
    return apps.get(id) || null;
}

export function getAllApps() {
    return Array.from(apps.values());
}

export function hasApp(id) {
    return apps.has(id);
}

/** Returns apps flagged for desktop/mobile visibility, in registration order */
export function getAppsFor(platform) {
    return getAllApps().filter(app => {
        const platforms = app.platforms || ['desktop', 'mobile'];
        return platforms.includes(platform);
    });
}

export function getAppTitle(def, isMobile) {
    return isMobile && def.mobileTitle ? def.mobileTitle : def.title;
}