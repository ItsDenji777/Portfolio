import { getAllApps, getApp, getAppTitle } from './registry.js';
import { hideContribTooltip } from '../shared/contrib.js';
import { getMobileSession, setMobileSession } from './session.js';

const mobileState = {
    openApps: new Map(),
    currentApp: null,
    recentsOpen: false,
    lastBackPress: 0,
};

const mobileEls = {};
let recentsAnim = null;
let mobileNavBound = false;
let ctxFactory = null;

export function initMobile({ createContext }) {
    ctxFactory = createContext;

    mobileEls.home = document.getElementById('mobile-home');
    mobileEls.appView = document.getElementById('mobile-app-view');
    mobileEls.recents = document.getElementById('mobile-recents');
    mobileEls.recentsCards = document.getElementById('mobile-recents-cards');
    mobileEls.appGrid = document.getElementById('mobile-app-grid');
    mobileEls.clock = document.getElementById('mobile-clock');

    buildMobileHomeIcons();
    initMobileNav();

    restoreMobileSession();
}

function restoreMobileSession() {
    const session = getMobileSession();
    if (!session.open || session.open.length === 0) return;

    const validOpen = session.open.filter(id => getApp(id));
    validOpen.forEach(appId => {
        const entry = { el: createMobileAppElement(appId), anim: null, animDirection: null };
        entry.el.style.display = 'none';
        mobileState.openApps.set(appId, entry);
    });

    if (session.current && mobileState.openApps.has(session.current)) {
        const entry = mobileState.openApps.get(session.current);
        entry.el.style.display = 'flex';
        mobileState.currentApp = session.current;
        mobileEls.appView.style.display = 'block';

        const def = getApp(session.current);
        if (def?.onResume) {
            try { def.onResume(entry.el.querySelector('.mobile-app-content'), ctxFactory('mobile', session.current, entry.el)); } catch {}
        }
    }
}

function persistMobileSession() {
    setMobileSession(
        Array.from(mobileState.openApps.keys()),
        mobileState.currentApp
    );
}

function getMobileApps() {
    return getAllApps().filter(app => (app.platforms || ['desktop', 'mobile']).includes('mobile'));
}

function buildMobileHomeIcons() {
    mobileEls.appGrid.innerHTML = '';
    getMobileApps().forEach(def => {
        const btn = document.createElement('button');
        btn.className = 'mobile-app-icon';
        btn.dataset.app = def.id;
        const label = getAppTitle(def, true);
        btn.innerHTML = `
            <div class="mobile-app-icon-mask" style="mask-image: url('${def.icon}'); -webkit-mask-image: url('${def.icon}');"></div>
            <span>${label}</span>
        `;
        btn.addEventListener('click', () => {
            const iconEl = btn.querySelector('.mobile-app-icon-mask');
            openMobileApp(def.id, iconEl.getBoundingClientRect());
        });
        mobileEls.appGrid.appendChild(btn);
    });
}

function initMobileNav() {
    if (mobileNavBound) return;
    mobileNavBound = true;

    document.getElementById('mobile-btn-recents').addEventListener('click', () => {
        if (mobileState.recentsOpen) closeMobileRecents();
        else openMobileRecents();
    });
    document.getElementById('mobile-btn-home').addEventListener('click', goMobileHome);
    document.getElementById('mobile-btn-back').addEventListener('click', mobileBackPress);
    document.getElementById('mobile-recents-close-all').addEventListener('click', closeAllMobileApps);
}

function getMobileAppIconRect(appId) {
    const icon = mobileEls.appGrid?.querySelector(`.mobile-app-icon[data-app="${appId}"] .mobile-app-icon-mask`);
    if (icon) return icon.getBoundingClientRect();
    return { left: window.innerWidth / 2 - 12, top: window.innerHeight / 2 - 12, width: 24, height: 24 };
}

/* lifecycle helpers */

function runMount(appId, root) {
    const def = getApp(appId);
    if (def?.mount) {
        try { def.mount(root, ctxFactory('mobile', appId, root)); } catch (err) { console.error(err); }
    }
}

function runMinimize(appId, root) {
    const def = getApp(appId);
    if (def?.onMinimize) {
        try { def.onMinimize(root, ctxFactory('mobile', appId, root)); } catch (err) { console.error(err); }
    }
}

function runClose(appId, root) {
    const def = getApp(appId);
    if (def?.onClose) {
        try { def.onClose(root, ctxFactory('mobile', appId, root)); } catch (err) { console.error(err); }
    }
}

function createMobileAppElement(appId) {
    const def = getApp(appId);
    const headerTitle = getAppTitle(def, true);
    const el = document.createElement('div');
    el.className = 'mobile-app';
    el.dataset.app = appId;
    el.innerHTML = `
        <div class="mobile-app-header">${headerTitle}</div>
        <div class="mobile-app-content"></div>
    `;
    el.style.display = 'none';
    mobileEls.appView.appendChild(el);

    const contentEl = el.querySelector('.mobile-app-content');
    contentEl.innerHTML = def.content(ctxFactory('mobile', appId, el));
    runMount(appId, contentEl);

    return el;
}

/* animations (rapid system) */

function getMobileAppViewRect() {
    const view = mobileEls.appView;
    if (view) {
        const rect = view.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    }
    const style = getComputedStyle(document.documentElement);
    const statusH = parseFloat(style.getPropertyValue('--mobile-status-height')) || 30;
    const navH = parseFloat(style.getPropertyValue('--mobile-nav-height')) || 56;
    return { left: 0, top: statusH, width: window.innerWidth, height: window.innerHeight - statusH - navH };
}

function getMobilePoseFromRect(targetRect, viewRect) {
    const scale = Math.max(targetRect.width / viewRect.width, 0.12);
    const dx = (targetRect.left + targetRect.width / 2) - (viewRect.left + viewRect.width / 2);
    const dy = (targetRect.top + targetRect.height / 2) - (viewRect.top + viewRect.height / 2);
    return { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0.4, scale };
}

function getMobileCurrentPose(el) {
    const cs = getComputedStyle(el);
    const t = cs.transform;
    const opacity = parseFloat(cs.opacity);
    if (!t || t === 'none') return { transform: 'translate(0px, 0px) scale(1)', opacity: isNaN(opacity) ? 1 : opacity, scale: 1 };
    const m = t.match(/matrix\(([^)]+)\)/);
    if (!m) return { transform: t, opacity: isNaN(opacity) ? 1 : opacity, scale: 1 };
    const parts = m[1].split(',').map(parseFloat);
    return {
        transform: `translate(${parts[4]}px, ${parts[5]}px) scale(${parts[0]})`,
        opacity: isNaN(opacity) ? 1 : opacity,
        scale: parts[0],
    };
}

function animateMobilePose(entry, fromPose, toPose, duration, onFinish) {
    const el = entry.el;
    const isOpening = toPose.scale === 1;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    el.style.transform = fromPose.transform === 'translate(0px, 0px) scale(1)' ? '' : fromPose.transform;
    el.style.opacity = String(fromPose.opacity);

    if (entry.anim) {
        entry.anim.onfinish = null;
        entry.anim.cancel();
        entry.anim = null;
    }
    entry.animDirection = null;

    if (reduceMotion || !el.animate) {
        if (isOpening) { el.style.transform = ''; el.style.opacity = ''; }
        else { el.style.transform = toPose.transform; el.style.opacity = String(toPose.opacity); }
        onFinish && onFinish();
        return;
    }

    const anim = el.animate(
        [
            { transform: fromPose.transform, opacity: fromPose.opacity },
            { transform: toPose.transform, opacity: toPose.opacity }
        ],
        {
            duration: Math.max(1, duration),
            easing: isOpening ? 'cubic-bezier(0.22, 0.9, 0.28, 1)' : 'cubic-bezier(0.4, 0, 0.6, 1)',
            fill: 'forwards',
        }
    );

    entry.anim = anim;
    entry.animDirection = isOpening ? 'open' : 'close';

    anim.onfinish = () => {
        if (entry.anim !== anim) return;
        entry.anim = null;
        entry.animDirection = null;

        if (isOpening) {
            el.style.transform = '';
            el.style.opacity = '';
        } else {
            el.style.transform = toPose.transform;
            el.style.opacity = String(toPose.opacity);
        }
        anim.cancel();
        onFinish && onFinish();
    };
}

/* open / minimize / remove */

export function openMobileApp(appId, fromRect) {
    if (!getApp(appId)) return;
    hideContribTooltip();
    if (mobileState.recentsOpen) closeMobileRecents();
    if (!fromRect) fromRect = getMobileAppIconRect(appId);

    mobileEls.appView.style.display = 'block';
    mobileEls.appView.style.pointerEvents = '';

    const viewRect = getMobileAppViewRect();

    mobileState.openApps.forEach((entry, id) => {
        if (id === appId) return;
        if (entry.anim) {
            entry.anim.onfinish = null;
            entry.anim.cancel();
            entry.anim = null;
        }
        entry.animDirection = null;
        entry.el.style.display = 'none';
        entry.el.style.transform = '';
        entry.el.style.opacity = '';
        entry.el.style.pointerEvents = '';
    });

    let entry = mobileState.openApps.get(appId);
    if (!entry) {
        const el = createMobileAppElement(appId);
        entry = { el, anim: null, animDirection: null };
        mobileState.openApps.set(appId, entry);
    }

    const el = entry.el;

    if (entry.animDirection === 'open') {
        mobileState.currentApp = appId;
        el.style.display = 'flex';
        el.style.pointerEvents = '';
        persistMobileSession();
        return;
    }

    const wasVisible = el.style.display === 'flex' || entry.animDirection === 'close';

    if (!entry.anim && wasVisible && mobileState.currentApp === appId) {
        mobileState.currentApp = appId;
        el.style.display = 'flex';
        el.style.pointerEvents = '';
        persistMobileSession();
        return;
    }

    let fromPose;
    if (entry.anim || wasVisible) {
        fromPose = getMobileCurrentPose(el);
    } else {
        fromPose = getMobilePoseFromRect(fromRect, viewRect);
    }

    const hiddenScale = getMobilePoseFromRect(fromRect, viewRect).scale;
    const startScale = fromPose.scale ?? hiddenScale;
    const progress = Math.max(0, Math.min(1, (startScale - hiddenScale) / Math.max(1e-3, 1 - hiddenScale)));
    const duration = Math.max(80, 280 * (1 - progress));
    const fullPose = { transform: 'translate(0px, 0px) scale(1)', opacity: 1, scale: 1 };

    mobileState.currentApp = appId;
    persistMobileSession();

    el.style.transform = fromPose.transform === 'translate(0px, 0px) scale(1)' ? '' : fromPose.transform;
    el.style.opacity = String(fromPose.opacity);
    el.style.pointerEvents = '';
    el.style.display = 'flex';

    animateMobilePose(entry, fromPose, fullPose, duration, () => {
        el.style.transform = '';
        el.style.opacity = '';
    });
}

export function minimizeMobileApp(appId) {
    hideContribTooltip();
    const entry = mobileState.openApps.get(appId);
    if (!entry || mobileState.currentApp !== appId) return;
    if (entry.animDirection === 'close') return;

    const el = entry.el;
    const viewRect = getMobileAppViewRect();
    const iconRect = getMobileAppIconRect(appId);
    const hiddenPose = getMobilePoseFromRect(iconRect, viewRect);

    const fromPose = (entry.anim || el.style.display !== 'none')
        ? getMobileCurrentPose(el)
        : { transform: 'translate(0px, 0px) scale(1)', opacity: 1, scale: 1 };

    const startScale = fromPose.scale ?? 1;
    const hiddenScale = hiddenPose.scale;
    const progress = Math.max(0, Math.min(1, (1 - startScale) / Math.max(1e-3, 1 - hiddenScale)));
    const duration = Math.max(80, 220 * (1 - progress));

    mobileEls.appView.style.pointerEvents = 'none';
    el.style.pointerEvents = 'none';

    animateMobilePose(entry, fromPose, hiddenPose, duration, () => {
        el.style.pointerEvents = '';
        el.style.display = 'none';
        el.style.transform = '';
        el.style.opacity = '';

        runMinimize(appId, el.querySelector('.mobile-app-content'));

        if (mobileState.currentApp === appId) {
            mobileState.currentApp = null;
            mobileEls.appView.style.display = 'none';
            mobileEls.appView.style.pointerEvents = '';
        }
        persistMobileSession();
        updateMobileRecentsUI();
    });
}

export function removeMobileApp(appId) {
    hideContribTooltip();
    const entry = mobileState.openApps.get(appId);
    if (!entry) return;

    if (entry.anim) {
        entry.anim.onfinish = null;
        entry.anim.cancel();
        entry.anim = null;
    }
    entry.animDirection = null;

    runClose(appId, entry.el.querySelector('.mobile-app-content'));

    entry.el.remove();
    mobileState.openApps.delete(appId);

    if (mobileState.currentApp === appId) {
        mobileState.currentApp = null;
        mobileEls.appView.style.display = 'none';
        mobileEls.appView.style.pointerEvents = '';
    }
    persistMobileSession();
    updateMobileRecentsUI();
}

function goMobileHome() {
    if (mobileState.recentsOpen) closeMobileRecents();
    if (mobileState.currentApp) minimizeMobileApp(mobileState.currentApp);
}

function mobileBackPress() {
    const now = performance.now();
    const isDouble = (now - mobileState.lastBackPress) < 450;

    if (mobileState.recentsOpen) {
        closeMobileRecents();
        mobileState.lastBackPress = 0;
        return;
    }

    if (mobileState.currentApp) {
        mobileState.lastBackPress = now;
        if (isDouble) {
            mobileState.lastBackPress = 0;
            goMobileHome();
        }
        return;
    }

    mobileState.lastBackPress = now;
}

function openMobileRecents() {
    hideContribTooltip();
    updateMobileRecentsUI();
    mobileEls.recents.style.display = 'flex';
    mobileState.recentsOpen = true;

    if (recentsAnim) recentsAnim.cancel();
    recentsAnim = mobileEls.recents.animate(
        [
            { transform: 'translateY(100%)', opacity: 0.7 },
            { transform: 'translateY(0)', opacity: 1 }
        ],
        { duration: 260, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' }
    );
}

function closeMobileRecents() {
    if (!mobileState.recentsOpen) return;
    hideContribTooltip();
    mobileState.recentsOpen = false;

    if (recentsAnim) recentsAnim.cancel();
    const anim = mobileEls.recents.animate(
        [
            { transform: 'translateY(0)', opacity: 1 },
            { transform: 'translateY(100%)', opacity: 0 }
        ],
        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }
    );
    recentsAnim = anim;
    anim.onfinish = () => {
        if (!mobileState.recentsOpen) mobileEls.recents.style.display = 'none';
    };
}

function updateMobileRecentsUI() {
    const container = mobileEls.recentsCards;
    if (!container) return;
    container.innerHTML = '';

    if (mobileState.openApps.size === 0) {
        const empty = document.createElement('div');
        empty.className = 'mobile-recents-empty';
        empty.textContent = 'No background apps';
        container.appendChild(empty);
        return;
    }

    const appIds = Array.from(mobileState.openApps.keys()).reverse();

    appIds.forEach(appId => {
        const def = getApp(appId);
        if (!def) return;
        const card = document.createElement('div');
        card.className = 'recents-card';
        card.dataset.app = appId;
        const cardTitle = getAppTitle(def, true);
        card.innerHTML = `
            <div class="recents-card-icon" style="mask-image: url('${def.icon}'); -webkit-mask-image: url('${def.icon}');"></div>
            <div class="recents-card-title">${cardTitle}</div>
            <button class="recents-card-close" title="Close ${def.title}" aria-label="Close ${def.title}">
                <div class="recents-close-icon" style="mask-image: url('assets/svg/close.svg'); -webkit-mask-image: url('assets/svg/close.svg');"></div>
            </button>
        `;

        card.addEventListener('click', e => {
            if (e.target.closest('.recents-card-close')) return;
            const rect = card.getBoundingClientRect();
            closeMobileRecents();
            openMobileApp(appId, rect);
        });

        card.querySelector('.recents-card-close').addEventListener('click', e => {
            e.stopPropagation();
            animateRecentsCardClose(card, () => removeMobileApp(appId));
        });

        container.appendChild(card);
    });
}

function animateRecentsCardClose(card, onDone) {
    if (!card.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        onDone && onDone();
        return;
    }
    card.style.pointerEvents = 'none';
    const anim = card.animate(
        [
            { transform: 'translateX(0)', opacity: 1 },
            { transform: 'translateX(calc(-100% - 40px))', opacity: 0 }
        ],
        { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
    );
    anim.onfinish = () => onDone && onDone();
}

function cleanupAllMobileApps() {
    mobileState.openApps.forEach(entry => {
        if (entry.anim) {
            entry.anim.onfinish = null;
            entry.anim.cancel();
            entry.anim = null;
        }
        entry.animDirection = null;
        entry.el.remove();
    });
    mobileState.openApps.clear();
    mobileState.currentApp = null;
    mobileEls.appView.style.display = 'none';
    mobileEls.appView.style.pointerEvents = '';
    persistMobileSession();
}

function closeAllMobileApps() {
    const cards = Array.from(mobileEls.recentsCards.querySelectorAll('.recents-card'));
    if (cards.length === 0) {
        cleanupAllMobileApps();
        closeMobileRecents();
        return;
    }

    let remaining = cards.length;
    cards.forEach((card, i) => {
        setTimeout(() => {
            animateRecentsCardClose(card, () => {
                remaining--;
                if (remaining === 0) {
                    cleanupAllMobileApps();
                    closeMobileRecents();
                    setTimeout(() => updateMobileRecentsUI(), 240);
                }
            });
        }, i * 50);
    });
}

export function isMobileAppOpen(appId) {
    return mobileState.openApps.has(appId);
}

export function isRecentsOpen() {
    return mobileState.recentsOpen;
}