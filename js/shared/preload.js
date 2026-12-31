const preloaded = new Set();
const imageLoadPromises = new Map();

function scheduleAsset(url, mode = 'prefetch') {
    if (!url || preloaded.has(url)) return;
    preloaded.add(url);

    const link = document.createElement('link');
    link.rel = mode;
    if (mode === 'preload') {
        link.as = 'image';
    }
    link.href = url;
    document.head.appendChild(link);
}

function scheduleAll(urls, mode) {
    urls.forEach(url => scheduleAsset(url, mode));
}

function loadImagePromise(url) {
    if (imageLoadPromises.has(url)) return imageLoadPromises.get(url);

    const promise = new Promise(resolve => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = url;
    });
    imageLoadPromises.set(url, promise);
    return promise;
}

export function preloadAssets(isMobile) {
    const sharedSvgs = [
        'assets/svg/about.svg', 'assets/svg/aboutos.svg', 'assets/svg/close.svg',
        'assets/svg/contact.svg', 'assets/svg/devlog.svg', 'assets/svg/techstack.svg',
        'assets/svg/projects.svg', 'assets/svg/settings.svg', 'assets/svg/heart.svg',
        'assets/svg/socials/github.svg', 'assets/svg/socials/twitter.svg',
        'assets/svg/socials/telegram.svg', 'assets/svg/socials/instagram.svg',
        'assets/svg/socials/linkedin.svg',
    ];

    const desktopSvgs = [
        'assets/svg/lock.svg', 'assets/svg/maximize.svg', 'assets/svg/minimize.svg',
        'assets/svg/refresh.svg', 'assets/svg/restore.svg', 'assets/svg/search.svg',
        'assets/svg/shutdown.svg', 'assets/svg/start.svg', 'assets/svg/user.svg',
    ];

    const mobileSvgs = [
        'assets/svg/mobile/battery.svg', 'assets/svg/mobile/airplane.svg',
        'assets/svg/mobile/home.svg', 'assets/svg/mobile/back.svg',
        'assets/svg/mobile/recents.svg',
    ];

    const sharedUi = [
        'assets/ui/btn.png', 'assets/ui/btn_hover.png', 'assets/ui/btn_click.png',
        'assets/ui/small_btn.png', 'assets/ui/small_btn_hover.png',
        'assets/ui/small_btn_click.png',
    ];

    const desktopUi = [
        'assets/ui/hover.png', 'assets/ui/not_focused.png',
        'assets/ui/selected.png', 'assets/ui/minimized.png',
    ];

    const cursors = [
        'assets/cursors/default-alt-dark.png', 'assets/cursors/pointer-dark.png',
        'assets/cursors/grab-dark.png', 'assets/cursors/grabbing-dark.png',
        'assets/cursors/n-resize.png', 'assets/cursors/s-resize.png',
        'assets/cursors/e-resize.png', 'assets/cursors/w-resize.png',
        'assets/cursors/ne-resize.png', 'assets/cursors/nw-resize.png',
        'assets/cursors/se-resize.png', 'assets/cursors/sw-resize.png',
    ];

    const critical = [...sharedSvgs, ...(isMobile ? mobileSvgs : desktopSvgs)];
    scheduleAll(critical, 'preload');

    const background = [
        ...sharedUi,
        ...(isMobile ? [] : [...desktopUi, ...cursors]),
    ];
    scheduleAll(background, 'prefetch');

    return Promise.resolve();
}

export function preloadTechIcons(techstack) {
    if (!Array.isArray(techstack) || techstack.length === 0) return Promise.resolve();

    const icons = techstack
        .map(t => (t && t.icon ? `assets/svg/tech/${t.icon}` : null))
        .filter(Boolean);

    // Low-priority network hint in parallel
    scheduleAll(icons, 'prefetch');

    // Return a Promise that resolves when each icon has actually loaded/decoded
    return Promise.all(icons.map(loadImagePromise)).then(() => undefined);
}