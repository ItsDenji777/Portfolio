export function preloadAssets(isMobile) {
    const fixedSvgs = [
        'assets/svg/about.svg','assets/svg/aboutos.svg','assets/svg/close.svg',
        'assets/svg/contact.svg','assets/svg/devlog.svg','assets/svg/lock.svg',
        'assets/svg/maximize.svg','assets/svg/minimize.svg','assets/svg/refresh.svg',
        'assets/svg/restore.svg','assets/svg/search.svg','assets/svg/shutdown.svg',
        'assets/svg/start.svg','assets/svg/techstack.svg','assets/svg/user.svg',
        'assets/svg/projects.svg','assets/svg/settings.svg',
        'assets/svg/socials/github.svg','assets/svg/socials/twitter.svg',
        'assets/svg/socials/telegram.svg','assets/svg/socials/instagram.svg',
        'assets/svg/socials/linkedin.svg','assets/svg/heart.svg',
        'assets/svg/mobile/battery.svg','assets/svg/mobile/airplane.svg',
        'assets/svg/mobile/home.svg','assets/svg/mobile/back.svg',
        'assets/svg/mobile/recents.svg',
    ];

    const uiImages = [
        'assets/ui/hover.png','assets/ui/not_focused.png','assets/ui/selected.png',
        'assets/ui/minimized.png','assets/ui/btn.png','assets/ui/btn_hover.png',
        'assets/ui/btn_click.png','assets/ui/small_btn.png','assets/ui/small_btn_hover.png',
        'assets/ui/small_btn_click.png',
    ];

    const cursors = [
        'assets/cursors/pointer-dark.png','assets/cursors/grab-dark.png',
        'assets/cursors/grabbing-dark.png','assets/cursors/n-resize.png',
        'assets/cursors/s-resize.png','assets/cursors/e-resize.png',
        'assets/cursors/w-resize.png','assets/cursors/ne-resize.png',
        'assets/cursors/nw-resize.png','assets/cursors/se-resize.png',
        'assets/cursors/sw-resize.png',
    ];

    const allAssets = [
        ...fixedSvgs,
        ...uiImages,
        ...(isMobile ? [] : cursors),
    ];

    return Promise.all(allAssets.map(src => new Promise(resolve => {
        const img = new Image();
        img.onload = resolve;
        img.onerror = () => resolve();
        img.src = src;
    })));
}

export function preloadTechIcons(techstack) {
    if (!Array.isArray(techstack) || techstack.length === 0) return Promise.resolve();

    const icons = techstack
        .map(t => `assets/svg/tech/${t.icon}`)
        .filter(Boolean);

    return Promise.all(icons.map(src => new Promise(resolve => {
        const img = new Image();
        img.onload = resolve;
        img.onerror = () => resolve();
        img.src = src;
    })));
}