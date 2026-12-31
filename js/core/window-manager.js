import { getApp, getAllApps, getAppTitle } from './registry.js';
import { hideContribTooltip } from '../shared/contrib.js';
import {
    getDesktopSession,
    setDesktopWindowState,
    removeDesktopWindowState,
} from './session.js';

const TASKBAR_HEIGHT = 53;

let windowsContainer, taskbarApps, startBtn, startMenu, contextMenu, taskbar;
let openWindows = {};
let globalZIndex = 10;
let focusedWindowApp = null;
let appData = null;
let ctxFactory = null;

/* init */

export function initWindowManager({ data, createContext }) {
    appData = data;
    ctxFactory = createContext;

    windowsContainer = document.getElementById('windows-container');
    taskbarApps = document.getElementById('taskbar-apps');
    startBtn = document.getElementById('start-btn');
    startMenu = document.getElementById('start-menu');
    contextMenu = document.getElementById('context-menu');
    taskbar = document.getElementById('taskbar');

    windowsContainer.addEventListener('contextmenu', e => e.preventDefault());
    contextMenu.addEventListener('contextmenu', e => e.preventDefault());
    taskbar.addEventListener('contextmenu', e => e.preventDefault());
    startMenu.addEventListener('contextmenu', e => e.preventDefault());

    const taskbarGuard = document.createElement('div');
    taskbarGuard.id = 'taskbar-guard';
    document.body.appendChild(taskbarGuard);
    taskbarGuard.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });
    taskbarGuard.addEventListener('mousedown', e => e.stopPropagation());

    startBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (startMenu.classList.contains('open')) closeStartMenu();
        else openStartMenu();
    });

    document.addEventListener('click', e => {
        if (!startMenu.contains(e.target) && e.target !== startBtn && !startBtn.contains(e.target)) {
            if (startMenu.classList.contains('open')) closeStartMenu();
        }
    });

    document.addEventListener('mousedown', e => {
        if (contextMenu.style.display === 'none') return;
        if (contextMenu.contains(e.target)) return;
        contextMenu.style.display = 'none';
    });

    const desktop = document.getElementById('desktop');
    desktop.addEventListener('contextmenu', e => {
        e.preventDefault();
        contextMenu.style.display = 'block';
        contextMenu.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
        contextMenu.style.top = Math.min(e.clientY, window.innerHeight - 150) + 'px';
        closeStartMenu();
    });

    contextMenu.querySelectorAll('.ctx-item').forEach(item => {
        item.addEventListener('click', () => {
            const action = item.dataset.action;
            if (action === 'refresh') {
                desktop.style.opacity = '0.9';
                setTimeout(() => desktop.style.opacity = '1', 150);
            } else if (action === 'aboutos') {
                launchApp('aboutos');
            }
            contextMenu.style.display = 'none';
        });
    });

    initDesktopIcons();
    initDock();
    initStartMenu();

    // Restore previously open windows
    const savedSession = getDesktopSession();
    for (const appId of Object.keys(savedSession)) {
        if (getApp(appId)) launchApp(appId);
    }
}

function getDesktopApps() {
    return getAllApps().filter(app => (app.platforms || ['desktop', 'mobile']).includes('desktop') && app.showInDesktop !== false);
}

function getDockApps() {
    return getDesktopApps().filter(app => app.showInDock !== false);
}

/* desktop icons */

let desktopIconsBound = false;

function initDesktopIcons() {
    const desktopIcons = document.getElementById('desktop-icons');
    desktopIcons.innerHTML = '';

    getDesktopApps().filter(app => app.showOnDesktop !== false).forEach(def => {
        const icon = document.createElement('div');
        icon.className = 'desktop-icon';
        icon.dataset.app = def.id;
        const imgDiv = document.createElement('div');
        imgDiv.className = 'icon-img';
        imgDiv.style.maskImage = `url('${def.icon}')`;
        imgDiv.style.webkitMaskImage = `url('${def.icon}')`;
        const label = document.createElement('span');
        label.className = 'icon-label';
        label.textContent = def.title;
        icon.appendChild(imgDiv);
        icon.appendChild(label);
        desktopIcons.appendChild(icon);
    });

    if (desktopIconsBound) return;
    desktopIconsBound = true;

    desktopIcons.addEventListener('click', e => {
        const icon = e.target.closest('.desktop-icon');
        if (icon) {
            document.querySelectorAll('.desktop-icon.selected').forEach(i => i.classList.remove('selected'));
            icon.classList.add('selected');
            closeStartMenu();
            contextMenu.style.display = 'none';
        }
    });

    desktopIcons.addEventListener('dblclick', e => {
        const icon = e.target.closest('.desktop-icon');
        if (icon) launchApp(icon.dataset.app);
    });
}

/* dock */

function initDock() {
    taskbarApps.innerHTML = '';
    getDockApps().forEach(def => {
        const btn = document.createElement('button');
        btn.className = 'taskbar-app-btn';
        btn.dataset.app = def.id;
        btn.title = def.title;
        btn.setAttribute('aria-label', def.title);
        const iconDiv = document.createElement('div');
        iconDiv.className = 'taskbar-icon';
        iconDiv.style.maskImage = `url('${def.icon}')`;
        iconDiv.style.webkitMaskImage = `url('${def.icon}')`;
        btn.appendChild(iconDiv);
        btn.addEventListener('click', () => {
            const winData = openWindows[def.id];
            if (winData) {
                if (winData.anim || winData.minimized || focusedWindowApp === def.id) {
                    toggleMinimizeWindow(def.id);
                } else {
                    focusWindow(def.id);
                }
            } else {
                launchApp(def.id);
            }
            closeStartMenu();
        });
        taskbarApps.appendChild(btn);
    });
    updateTaskbarButtons();
}

function updateTaskbarButtons() {
    taskbarApps.querySelectorAll('.taskbar-app-btn').forEach(btn => {
        const appId = btn.dataset.app;
        const winData = openWindows[appId];
        btn.classList.remove('active', 'open', 'minimized');
        if (winData) {
            if (winData.minimized) btn.classList.add('minimized');
            else {
                btn.classList.add('open');
                if (focusedWindowApp === appId) btn.classList.add('active');
            }
        }
    });
}

/* start menu */

let menuSearchBound = false;

function initStartMenu() {
    const menuGrid = document.getElementById('menu-grid');
    menuGrid.innerHTML = '';

    getDockApps().forEach(def => {
        const item = document.createElement('button');
        item.className = 'menu-grid-item';
        item.dataset.app = def.id;
        const iconDiv = document.createElement('div');
        iconDiv.className = 'menu-icon';
        iconDiv.style.maskImage = `url('${def.icon}')`;
        iconDiv.style.webkitMaskImage = `url('${def.icon}')`;
        const label = document.createElement('span');
        label.textContent = def.title;
        item.appendChild(iconDiv);
        item.appendChild(label);
        item.addEventListener('click', () => {
            launchApp(def.id);
            closeStartMenu();
        });
        menuGrid.appendChild(item);
    });

    if (!menuSearchBound) {
        menuSearchBound = true;
        document.getElementById('menu-search-input').addEventListener('input', e => {
            const filter = e.target.value.toLowerCase();
            menuGrid.querySelectorAll('.menu-grid-item').forEach(item => {
                const def = getApp(item.dataset.app);
                const title = (def?.title || '').toLowerCase();
                item.style.display = title.includes(filter) ? '' : 'none';
            });
        });
    }
}

function openStartMenu() {
    startMenu.classList.add('open');
    startBtn.classList.add('active');
    contextMenu.style.display = 'none';
    document.getElementById('menu-search-input').value = '';
    startMenu.querySelectorAll('.menu-grid-item').forEach(item => item.style.display = '');
}

function closeStartMenu() {
    startMenu.classList.remove('open');
    startBtn.classList.remove('active');
}

/* window creation */

function getDockIcon(appId) {
    return taskbarApps.querySelector(`.taskbar-app-btn[data-app="${appId}"]`);
}

function persistWindow(appId) {
    const w = openWindows[appId];
    if (!w) return;
    setDesktopWindowState(appId, {
        pos: { x: w.savedPos.x, y: w.savedPos.y },
        size: { width: w.savedSize.width, height: w.savedSize.height },
        minimized: Boolean(w.minimized),
        maximized: Boolean(w.maximized),
    });
}

function createWindow(appId) {
    const def = getApp(appId);
    const saved = getDesktopSession()[appId];

    const win = document.createElement('div');
    win.className = 'window';
    win.dataset.app = appId;

    if (saved?.size && saved?.pos) {
        win.style.width = saved.size.width + 'px';
        win.style.height = saved.size.height + 'px';
        win.style.left = saved.pos.x + 'px';
        win.style.top = saved.pos.y + 'px';
    } else {
        win.style.width = def.width + 'px';
        win.style.height = def.height + 'px';
        win.style.left = def.x + 'px';
        win.style.top = def.y + 'px';
    }
    win.style.zIndex = ++globalZIndex;
    win.innerHTML = `
        <div class="window-titlebar">
            <span class="window-title">${def.title}</span>
            <div class="window-controls">
                <button class="win-minimize" title="Minimize" aria-label="Minimize">
                    <div class="control-icon" style="mask-image: url('assets/svg/minimize.svg'); -webkit-mask-image: url('assets/svg/minimize.svg');"></div>
                </button>
                <button class="win-maximize" title="Maximize" aria-label="Maximize">
                    <div class="control-icon" style="mask-image: url('assets/svg/maximize.svg'); -webkit-mask-image: url('assets/svg/maximize.svg');"></div>
                </button>
                <button class="win-close" title="Close" aria-label="Close">
                    <div class="control-icon" style="mask-image: url('assets/svg/close.svg'); -webkit-mask-image: url('assets/svg/close.svg');"></div>
                </button>
            </div>
        </div>
        <div class="window-content"></div>
        ${['n','s','e','w','ne','nw','se','sw'].map(d => `<div class="resize-handle resize-${d}" data-resize="${d}"></div>`).join('')}
    `;
    windowsContainer.appendChild(win);
    setupWindowEvents(win, appId);
    return win;
}

/* events */

function setupWindowEvents(win, appId) {
    const titlebar = win.querySelector('.window-titlebar');
    let isDragging = false, startX, startY, startLeft, startTop;

    win.addEventListener('mousedown', () => { focusWindow(appId); closeStartMenu(); contextMenu.style.display = 'none'; });
    win.querySelector('.win-close').addEventListener('click', e => { e.stopPropagation(); closeWindow(appId); });
    win.querySelector('.win-maximize').addEventListener('click', e => { e.stopPropagation(); toggleMaximize(appId); });
    win.querySelector('.win-minimize').addEventListener('click', e => { e.stopPropagation(); toggleMinimizeWindow(appId); });

    titlebar.addEventListener('mousedown', e => {
        if (e.target.closest('.window-controls')) return;

        if (openWindows[appId]?.maximized) {
            const winData = openWindows[appId];
            const normalW = winData.savedSize?.width || 800;
            const normalH = winData.savedSize?.height || 600;
            win.style.transition = 'none';

            const mouseX = e.clientX;
            const mouseY = e.clientY;
            const oldRect = win.getBoundingClientRect();
            const relX = (mouseX - oldRect.left) / oldRect.width;
            const relY = (mouseY - oldRect.top) / oldRect.height;

            let newLeft = mouseX - normalW * relX;
            let newTop  = mouseY - normalH * relY;

            const maxLeft = window.innerWidth - normalW;
            const maxTop  = window.innerHeight - TASKBAR_HEIGHT - normalH;
            newLeft = Math.max(0, Math.min(newLeft, maxLeft));
            newTop  = Math.max(0, Math.min(newTop, maxTop));

            win.style.width  = normalW + 'px';
            win.style.height = normalH + 'px';
            win.style.left   = newLeft + 'px';
            win.style.top    = newTop + 'px';
            win.classList.remove('maximized');
            winData.maximized = false;

            winData.savedPos  = { x: newLeft, y: newTop };
            winData.savedSize = { width: normalW, height: normalH };

            const maxBtn = win.querySelector('.win-maximize');
            if (maxBtn) {
                const maxIcon = maxBtn.querySelector('.control-icon');
                if (maxIcon) {
                    maxIcon.style.maskImage = "url('assets/svg/maximize.svg')";
                    maxIcon.style.webkitMaskImage = "url('assets/svg/maximize.svg')";
                }
                maxBtn.title = 'Maximize';
            }
            persistWindow(appId);
            void win.offsetWidth;
        }

        isDragging = true;
        const rect = win.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startLeft = rect.left;
        startTop  = rect.top;
        win.style.transition = 'none';
        document.body.style.cursor = 'grabbing';
        e.preventDefault();
    });

    document.addEventListener('mousemove', e => {
        if (!isDragging) return;
        const dx = e.clientX - startX, dy = e.clientY - startY;
        let newLeft = startLeft + dx, newTop = startTop + dy;
        newLeft = Math.max(0, Math.min(newLeft, window.innerWidth - win.offsetWidth));
        newTop = Math.max(0, Math.min(newTop, window.innerHeight - TASKBAR_HEIGHT - win.offsetHeight));
        win.style.left = newLeft + 'px';
        win.style.top = newTop + 'px';
        if (openWindows[appId]) openWindows[appId].savedPos = { x: newLeft, y: newTop };
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            win.style.transition = '';
            document.body.style.cursor = 'default';
            persistWindow(appId);
        }
    });

    win.querySelectorAll('.resize-handle').forEach(handle => {
        handle.addEventListener('mousedown', e => {
            if (openWindows[appId]?.maximized) return;
            const dir = handle.dataset.resize;
            const rect = win.getBoundingClientRect();
            const startX = e.clientX, startY = e.clientY;
            const startW = rect.width, startH = rect.height, startL = rect.left, startT = rect.top;

            function onMove(e) {
                let newW = startW, newH = startH, newL = startL, newT = startT;
                const dx = e.clientX - startX, dy = e.clientY - startY;
                if (dir.includes('e')) newW = Math.max(280, startW + dx);
                if (dir.includes('w')) { newW = Math.max(280, startW - dx); newL = startL + (startW - newW); }
                if (dir.includes('s')) newH = Math.max(160, startH + dy);
                if (dir.includes('n')) { newH = Math.max(160, startH - dy); newT = startT + (startH - newH); }
                win.style.width = newW + 'px'; win.style.height = newH + 'px';
                win.style.left = newL + 'px'; win.style.top = newT + 'px';
                if (openWindows[appId]) {
                    openWindows[appId].savedSize = { width: newW, height: newH };
                    openWindows[appId].savedPos = { x: newL, y: newT };
                }
            }
            function onUp() {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                persistWindow(appId);
            }
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
            e.preventDefault(); e.stopPropagation();
        });
    });
}

/* launch / focus / close */

export function launchApp(appId) {
    const def = getApp(appId);
    if (!def) return;

    if (openWindows[appId]) {
        if (openWindows[appId].minimized) toggleMinimizeWindow(appId);
        else focusWindow(appId);
        return;
    }

    const saved = getDesktopSession()[appId];
    const win = createWindow(appId);
    const contentEl = win.querySelector('.window-content');
    contentEl.innerHTML = def.content(ctxFactory('desktop', appId, win));

    const rect = win.getBoundingClientRect();

    openWindows[appId] = {
        element: win,
        minimized: Boolean(saved?.minimized),
        maximized: Boolean(saved?.maximized),
        anim: null,
        animDirection: null,
        savedPos: saved?.pos ? { ...saved.pos } : { x: rect.left, y: rect.top },
        savedSize: saved?.size ? { ...saved.size } : { width: rect.width, height: rect.height },
    };

    focusWindow(appId);

    if (typeof def.mount === 'function') {
        def.mount(contentEl, ctxFactory('desktop', appId, win));
    }

    if (saved?.maximized) {
        win.style.width = '100vw';
        win.style.height = `calc(100vh - ${TASKBAR_HEIGHT}px)`;
        win.style.left = '0px';
        win.style.top = '0px';
        win.classList.add('maximized');

        const maxBtn = win.querySelector('.win-maximize');
        const maxIcon = maxBtn?.querySelector('.control-icon');
        if (maxIcon) {
            maxIcon.style.maskImage = "url('assets/svg/restore.svg')";
            maxIcon.style.webkitMaskImage = "url('assets/svg/restore.svg')";
        }
        if (maxBtn) maxBtn.title = 'Restore';
    }

    if (saved?.minimized) {
        win.style.display = 'none';
        win.classList.remove('focused');
        if (focusedWindowApp === appId) focusedWindowApp = null;
        updateTaskbarButtons();
    }

    persistWindow(appId);

    if (saved?.minimized || saved?.maximized) {
        win.style.opacity = '1';
        win.style.transform = 'scale(1)';
    } else {
        win.style.opacity = '0';
        win.style.transform = 'scale(0.9)';
        win.style.transition = 'none';
        void win.offsetWidth;

        requestAnimationFrame(() => {
            win.style.transition = 'opacity 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)';
            win.style.opacity = '1';
            win.style.transform = 'scale(1)';

            const onOpenEnd = () => {
                win.removeEventListener('transitionend', onOpenEnd);
                win.style.transition = '';
            };
            win.addEventListener('transitionend', onOpenEnd);
        });
    }
}

function focusWindow(appId) {
    if (!openWindows[appId]) return;
    Object.values(openWindows).forEach(w => w.element.classList.remove('focused'));
    openWindows[appId].element.classList.add('focused');
    openWindows[appId].element.style.zIndex = ++globalZIndex;
    openWindows[appId].element.style.display = 'flex';
    focusedWindowApp = appId;
    updateTaskbarButtons();
}

/* rapid minimize / restore (WAAPI) */

function toggleMinimizeWindow(appId) {
    const winData = openWindows[appId];
    if (!winData) return;
    const win = winData.element;
    const btn = getDockIcon(appId);

    winData.minimized = !winData.minimized;
    const isMin = winData.minimized;

    if (isMin) {
        win.classList.remove('focused');
        if (focusedWindowApp === appId) focusedWindowApp = null;
    }
    updateTaskbarButtons();
    persistWindow(appId);

    if (winData.anim) {
        winData.anim.reverse();
        return;
    }

    if (!btn) {
        win.style.transform = '';
        win.style.opacity = '';
        if (isMin) {
            win.style.display = 'none';
            const def = getApp(appId);
            if (def?.onMinimize) def.onMinimize(win.querySelector('.window-content'), ctxFactory('desktop', appId, win));
        } else {
            win.style.display = 'flex';
            focusWindow(appId);
            const def = getApp(appId);
            if (def?.onResume) def.onResume(win.querySelector('.window-content'), ctxFactory('desktop', appId, win));
        }
        persistWindow(appId);
        return;
    }

    let restLeft, restTop, restWidth, restHeight;
    if (winData.maximized) {
        restLeft = 0;
        restTop = 0;
        restWidth = window.innerWidth;
        restHeight = window.innerHeight - TASKBAR_HEIGHT;
    } else {
        restLeft = winData.savedPos.x;
        restTop = winData.savedPos.y;
        restWidth = winData.savedSize.width;
        restHeight = winData.savedSize.height;
    }

    const btnRect = btn.getBoundingClientRect();
    const dx = (btnRect.left + btnRect.width / 2) - (restLeft + restWidth / 2);
    const dy = (btnRect.top + btnRect.height / 2) - (restTop + restHeight / 2);

    const restTransform = 'translate(0px, 0px) scale(1)';
    const dockTransform = `translate(${dx}px, ${dy}px) scale(0.2)`;

    const fromTransform = isMin ? restTransform : dockTransform;
    const toTransform = isMin ? dockTransform : restTransform;
    const fromOpacity = isMin ? 1 : 0;
    const toOpacity = isMin ? 0 : 1;

    if (!isMin) {
        win.style.transform = dockTransform;
        win.style.opacity = '0';
        win.style.display = 'flex';
    }

    win.style.pointerEvents = 'none';

    const anim = win.animate(
        [
            { transform: fromTransform, opacity: fromOpacity },
            { transform: toTransform, opacity: toOpacity }
        ],
        { duration: 300, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
    );
    winData.anim = anim;

    anim.onfinish = () => {
        if (winData.anim !== anim) return;
        winData.anim = null;

        win.style.transform = '';
        win.style.opacity = '';
        win.style.pointerEvents = '';
        anim.cancel();

        if (winData.minimized) {
            win.style.display = 'none';
            const def = getApp(appId);
            if (def?.onMinimize) def.onMinimize(win.querySelector('.window-content'), ctxFactory('desktop', appId, win));
        } else {
            win.style.display = 'flex';
            focusWindow(appId);
            const def = getApp(appId);
            if (def?.onResume) def.onResume(win.querySelector('.window-content'), ctxFactory('desktop', appId, win));
        }
        updateTaskbarButtons();
        persistWindow(appId);
    };
}

function toggleMaximize(appId) {
    const winData = openWindows[appId];
    if (!winData) return;
    const win = winData.element;
    const maxBtn = win.querySelector('.win-maximize');
    const maxIcon = maxBtn.querySelector('.control-icon');

    if (winData.maximized) {
        requestAnimationFrame(() => {
            win.style.width = winData.savedSize.width + 'px';
            win.style.height = winData.savedSize.height + 'px';
            win.style.left = winData.savedPos.x + 'px';
            win.style.top = winData.savedPos.y + 'px';
            win.classList.remove('maximized');
            winData.maximized = false;

            maxIcon.style.maskImage = "url('assets/svg/maximize.svg')";
            maxIcon.style.webkitMaskImage = "url('assets/svg/maximize.svg')";
            maxBtn.title = 'Maximize';
            persistWindow(appId);
        });
    } else {
        const rect = win.getBoundingClientRect();
        winData.savedPos = { x: rect.left, y: rect.top };
        winData.savedSize = { width: rect.width, height: rect.height };

        requestAnimationFrame(() => {
            win.style.width = '100vw';
            win.style.height = `calc(100vh - ${TASKBAR_HEIGHT}px)`;
            win.style.left = '0px';
            win.style.top = '0px';
            win.classList.add('maximized');
            winData.maximized = true;

            maxIcon.style.maskImage = "url('assets/svg/restore.svg')";
            maxIcon.style.webkitMaskImage = "url('assets/svg/restore.svg')";
            maxBtn.title = 'Restore';
            persistWindow(appId);
        });
    }
}

function closeWindow(appId) {
    if (!openWindows[appId]) return;
    const win = openWindows[appId].element;
    const def = getApp(appId);

    if (win.getAnimations) win.getAnimations().forEach(a => a.cancel());

    win.style.transition = 'opacity 0.15s ease, transform 0.15s ease';
    win.style.opacity = '0';
    win.style.transform = 'scale(0.9)';

    removeDesktopWindowState(appId);

    setTimeout(() => {
        if (def?.onClose) {
            try { def.onClose(win.querySelector('.window-content'), ctxFactory('desktop', appId, win)); } catch (err) { console.error(err); }
        }
        win.remove();
        delete openWindows[appId];
        if (focusedWindowApp === appId) focusedWindowApp = null;
        updateTaskbarButtons();
        hideContribTooltip();
    }, 150);
}

/* external API */

export function launchAppById(appId) {
    launchApp(appId);
}

export function isWindowOpen(appId) {
    return Boolean(openWindows[appId]);
}