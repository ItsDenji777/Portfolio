import { registerApp, getApp } from './core/registry.js';
import { initSettings, subscribeSettings, getSetting } from './core/state.js';
import { initWindowManager, launchAppById } from './core/window-manager.js';
import { initMobile, openMobileApp } from './core/mobile.js';
import { toggleCommandPalette, closeCommandPalette, isCommandPaletteOpen } from './core/command-palette.js';
import { preloadAssets, preloadTechIcons } from './shared/preload.js';
import { hideContribTooltip } from './shared/contrib.js';
import { prefetchProjects, prefetchTechstack } from './shared/portfolio-data.js';
import { prefetchDevlog } from './shared/devlog.js';
import { initPixelScrollbars } from './shared/pixel-scrollbar.js';

import aboutApp from './apps/about.js';
import projectsApp from './apps/projects.js';
import techstackApp from './apps/techstack.js';
import devlogApp from './apps/devlog.js';
import contactApp from './apps/contact.js';
import aboutosApp from './apps/aboutos.js';
import settingsApp from './apps/settings.js';

/* ---------- register all apps ---------- */

[aboutApp, projectsApp, techstackApp, devlogApp, contactApp, aboutosApp, settingsApp].forEach(registerApp);

const overrides = {
    aboutos: { showInDock: false, showOnDesktop: false },
};
for (const [id, opts] of Object.entries(overrides)) {
    const app = getApp(id);
    if (app) Object.assign(app, opts);
}

/* ---------- device mode ---------- */

const MOBILE_MQ = window.matchMedia('(pointer: coarse) and (hover: none)');
let isMobile = MOBILE_MQ.matches;

function applyMobileBodyStyles() {
    if (isMobile) {
        document.body.style.cursor = 'default';
        document.body.style.overflow = 'auto';
    } else {
        document.body.style.cursor = '';
        document.body.style.overflow = '';
    }
}

/* ---------- app data ---------- */

let appData = {};

async function loadAppData() {
    try {
        const [aboutRes, aboutosRes] = await Promise.all([
            fetch('data/about.json'),
            fetch('data/aboutos.json'),
        ]);
        appData.about = await aboutRes.json();
        appData.aboutos = await aboutosRes.json();
    } catch (err) {
        console.error('Failed to load app data:', err);
        appData.about = {
            name: 'User',
            bio: '',
            avatarIcon: 'assets/svg/about.svg',
            skills: [],
        };
        appData.aboutos = {
            title: 'DenjiOS',
            version: 'v1.0',
            description: 'A desktop‑style portfolio interface…',
            footer: 'Built with<img class="love" src="assets/svg/heart.svg">by Denji',
            systemInfo: [],
        };
    }

    appData.projects = appData.projects || [];
    appData.techstack = appData.techstack || [];

    try {
        const res = await fetch('data/aboutos-mobile.json');
        if (res.ok) appData.aboutosMobile = await res.json();
    } catch (err) {
        console.warn('[aboutos] No mobile variant found, using desktop data.');
    }
}

/* ---------- shared context for app lifecycle ---------- */

function createContext(platform, appId, rootEl) {
    return {
        platform,
        appId,
        isMobile: platform === 'mobile',
        appData,
        openApp: (id) => openAppFromAnywhere(id),
        closeSelf: () => {
            if (platform === 'desktop') {
                const win = document.querySelector(`.window[data-app="${appId}"] .win-close`);
                if (win) win.click();
            }
        },
        rootEl,
    };
}

function openAppFromAnywhere(appId) {
    if (!getApp(appId)) return;
    if (isMobile) {
        const gridIcon = document.querySelector(`.mobile-app-icon[data-app="${appId}"] .mobile-app-icon-mask`);
        const rect = gridIcon ? gridIcon.getBoundingClientRect() : null;
        openMobileApp(appId, rect || undefined);
    } else {
        launchAppById(appId);
    }
}

window.__denjiOpenApp = openAppFromAnywhere;

/* ---------- boot sequence ---------- */

const bootScreen = document.getElementById('boot-screen');
const bootLogo = document.getElementById('boot-logo');
const bootLogoText = document.getElementById('boot-logo-text');
const bootLottie = document.getElementById('boot-lottie');

bootScreen.addEventListener('contextmenu', e => e.preventDefault());

let bootFinished = false;
let bootAnimationFinished = false;
let appReady = false;
let bootTimeoutId = null;

function markBootAnimationFinished() {
    if (bootAnimationFinished) return;
    bootAnimationFinished = true;
    maybeFinishBoot();
}

function createLottie() {
    if (!customElements.get('lottie-player')) {
        console.warn('[boot] Lottie player unavailable — skipping boot animation.');
        markBootAnimationFinished();
        return;
    }
    const player = document.createElement('lottie-player');
    player.setAttribute('src', 'assets/lottie/loading.json');
    player.setAttribute('background', 'transparent');
    player.setAttribute('speed', '2.5');
    player.loop = false;
    player.setAttribute('autoplay', '');
    player.setAttribute('style', 'width: 100%; height: 100%;');
    player.addEventListener('complete', markBootAnimationFinished, { once: true });
    player.addEventListener('error', () => {
        console.warn('[boot] Lottie failed to load — skipping boot animation.');
        markBootAnimationFinished();
    }, { once: true });
    bootLottie.appendChild(player);
}

function maybeFinishBoot() {
    if (appReady && bootAnimationFinished) void finishBoot();
}

async function finishBoot() {
    if (bootFinished || !appReady || !bootAnimationFinished) return;
    bootFinished = true;

    if (bootTimeoutId !== null) { clearTimeout(bootTimeoutId); bootTimeoutId = null; }

    if (isMobile) {
        initMobile({ createContext });
    } else {
        initWindowManager({ data: appData, createContext });
    }

    for (let i = 0; i < 2; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
    }

    void document.getElementById('desktop').offsetHeight;
    initPixelScrollbars();
    bootScreen.classList.add('hidden');
    document.body.style.cursor = 'default';
}

function runBoot() {
    bootLogo.classList.add('visible');
    bootLogoText.classList.add('visible');
    bootLottie.classList.add('visible');

    loadAppData()
        .then(() => preloadAssets(isMobile))
        .catch(error => console.error('[boot] Startup preparation failed:', error))
        .finally(() => {
            appReady = true;
            maybeFinishBoot();

            // Staggered API cache warm-up
            setTimeout(() => {
                prefetchProjects();
                setTimeout(() => {
                    prefetchTechstack().then(tech => {
                        if (tech) preloadTechIcons(tech);
                    });
                }, 200);
                setTimeout(() => {
                    prefetchDevlog();
                }, 400);
            }, 100);
        });

    createLottie();

    bootTimeoutId = setTimeout(() => {
        console.warn('[boot] Boot animation timed out — continuing when app data is ready.');
        markBootAnimationFinished();
    }, 8000);
}

/* ---------- live mode switch ---------- */

function handleViewportModeChange() {
    const nextIsMobile = MOBILE_MQ.matches;
    if (nextIsMobile === isMobile) return;

    isMobile = nextIsMobile;
    applyMobileBodyStyles();

    if (!bootFinished) return;

    hideContribTooltip();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    if (isMobile) {
        initMobile({ createContext });
    } else {
        initWindowManager({ data: appData, createContext });
    }
}

if (MOBILE_MQ.addEventListener) MOBILE_MQ.addEventListener('change', handleViewportModeChange);
else MOBILE_MQ.addListener(handleViewportModeChange);

/* ---------- clock ---------- */

function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    document.getElementById('taskbar-time').textContent = timeStr;
    document.getElementById('taskbar-date').textContent = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const mobileClock = document.getElementById('mobile-clock');
    if (mobileClock) mobileClock.textContent = timeStr;
}
updateClock();
setInterval(updateClock, 1000);

/* ---------- keyboard: command palette + Escape ---------- */

document.addEventListener('keydown', (e) => {
    if (!bootFinished) return;

    const isMac = navigator.platform.toLowerCase().includes('mac');
    const modifier = isMac ? e.metaKey : e.ctrlKey;

    if (modifier && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleCommandPalette();
        return;
    }

    if (e.key === 'Escape') {
        if (isCommandPaletteOpen()) {
            e.preventDefault();
            closeCommandPalette();
        }
    }
});

/* ---------- seasonal effects / snow gate ---------- */

function isSnowSeason(now = new Date()) {
    return now.getMonth() === 11 && now.getDate() >= 20;
}

function stopSnow() {
    if (window.__denjiSnowStop) {
        try { window.__denjiSnowStop(); } catch {}
    }
    document.querySelectorAll('.snow-canvas').forEach(c => c.remove());
    const script = document.getElementById('snow-script');
    if (script) script.remove();
    window.__denjiSnowLoaded = false;
    window.__denjiSnowStop = null;
}

function maybeLoadSnow() {
    const forceQuery = new URLSearchParams(window.location.search).has('snow');
    const effectsEnabled = getSetting('effectsEnabled') !== false;
    const seasonalMode = getSetting('seasonal') || 'auto';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let shouldRun = false;
    if (forceQuery) {
        shouldRun = true;
    } else if (effectsEnabled) {
        if (seasonalMode === 'on') shouldRun = true;
        else if (seasonalMode === 'auto') shouldRun = isSnowSeason();
    }

    if (!shouldRun || reducedMotion) {
        stopSnow();
        return;
    }

    if (document.getElementById('snow-script')) return;

    const script = document.createElement('script');
    script.id = 'snow-script';
    script.src = 'snow.js?v=1';
    script.async = true;
    document.head.appendChild(script);
}

/* ---------- settings init + live effects ---------- */

initSettings();

subscribeSettings((key) => {
    if (key === 'seasonal' || key === 'effectsEnabled') {
        maybeLoadSnow();
    }
});

maybeLoadSnow();

/* ---------- boot ---------- */

runBoot();