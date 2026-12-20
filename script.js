const DEVLOG_API_URL = 'https://devlog-api.denjisworkspace.workers.dev/devlogs';

const MOBILE_MQ = window.matchMedia('(pointer: coarse) and (hover: none)');
let isMobile = MOBILE_MQ.matches;

/* Seasonal Snow */

function isSnowSeason(now = new Date()) {
    // 5 days before Dec 25 (Dec 20) through 6 days after Dec 25 (Dec 31)
    return now.getMonth() === 11 && now.getDate() >= 20;
}

(function maybeLoadSnow() {
    // ?snow in the URL forces it on for testing
    const force = new URLSearchParams(window.location.search).has('snow');
    if (!force && !isSnowSeason()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.getElementById('snow-script')) return;

    const script = document.createElement('script');
    script.id = 'snow-script';
    script.src = 'snow.js?v=1';
    script.async = true;
    document.head.appendChild(script);
})();

function applyMobileBodyStyles() {
    if (isMobile) {
        document.body.style.cursor = 'default';
        document.body.style.overflow = 'auto';
    } else {
        document.body.style.cursor = '';
        document.body.style.overflow = '';
    }
}

if (isMobile) {
    window.addEventListener('DOMContentLoaded', applyMobileBodyStyles);
}

let appData = {};
let devlogCache = null;
const CONTRIB_API_URL = 'https://github-contributions-api.jogruber.de/v4/ItsDenji777?y=last';
let contribCache = null;

async function loadAppData() {
    try {
        const [aboutRes, projectsRes, techstackRes, aboutosRes] = await Promise.all([
            fetch('data/about.json'),
            fetch('data/projects.json'),
            fetch('data/techstack.json'),
            fetch('data/aboutos.json')
        ]);
        appData.about = await aboutRes.json();
        appData.projects = await projectsRes.json();
        appData.techstack = await techstackRes.json();
        appData.aboutos = await aboutosRes.json();
    } catch (err) {
        console.error('Failed to load app data:', err);
        appData.about = {
            name: 'User',
            bio: '',
            avatarIcon: 'assets/svg/about.svg',
            skills: []
        };
        appData.projects = [];
        appData.techstack = [];
        appData.aboutos = {
            title: 'DenjiOS',
            version: 'v1.0',
            description: 'A desktop‑style portfolio interface…',
            footer: 'Built with<img class="love" src="assets/svg/heart.svg">by Denji',
            systemInfo: []
        };
    }

    // Mobile-specific About data (optional — desktop data is used as fallback)
    try {
        const res = await fetch('data/aboutos-mobile.json');
        if (res.ok) appData.aboutosMobile = await res.json();
    } catch (err) {
        console.warn('[aboutos] No mobile variant found, using desktop data.');
    }
}

const APP_DEFS = {
    about: {
        title: 'About Me',
        icon: 'assets/svg/about.svg',
        width: 470, height: 500, x: 80, y: 50,
        content: () => {
            const data = appData.about;
            return `
                <div class="about-content">
                    <div class="about-avatar">
                        <img src="${data.avatarIcon}" alt="Avatar" style="width:100%; height:100%; object-fit: cover;">
                    </div>
                    <h2>Hello, I'm ${data.name}</h2>
                    <p style="color:var(--text-dim);line-height:1.6;max-width:320px;">${data.bio}</p>
                    <div class="skills">
                        ${data.skills.map(skill => `<span class="skill-tag">${skill}</span>`).join('')}
                    </div>
                    <div class="contrib-section">
                        <div class="contrib-header"><span class="contrib-count">…</span> Contributions in the last 6 months:</div>
                        <div class="contrib-graph">
                            <div class="contrib-loading">Loading…</div>
                        </div>
                    </div>
                </div>`;
        }
    },
    projects: {
        title: 'My Projects',
        icon: 'assets/svg/projects.svg',
        width: 500, height: 420, x: 140, y: 80,
        content: () => {
            const projects = appData.projects;
            return `<div class="projects-content">${projects.map(p => `
                <a href="${p.link || '#'}" target="_blank" class="project-card" style="text-decoration: none; color: inherit; display: block;">
                    <h4>${p.title}</h4>
                    <p>${p.description}</p>
                    <div class="tech-tags">${p.tech.map(t => `<span class="tech-tag">${t}</span>`).join('')}</div>
                </a>
            `).join('')}</div>`;
        }
    },
    techstack: {
        title: 'Tech Stack',
        icon: 'assets/svg/techstack.svg',
        width: 597, height: 507, x: 200, y: 100,
        content: () => {
            const techs = appData.techstack;
            return `<div class="techstack-content">
                <h3 style="color:var(--text-main);">Technologies I Use</h3>
                <p style="color:var(--text-dim); font-size:12px; margin-bottom:12px;">A curated list of tools and frameworks I work with daily.</p>
                <div class="tech-grid">${techs.map(t => {
                    const isLearning = t.Learning;
                    const percentage = t.learntpercentage !== undefined ? t.learntpercentage : null;

                    return `
                    <div class="tech-card ${isLearning ? 'learning' : ''}">
                        ${isLearning ? `<div class="learning-badge">Learning</div>` : ''}

                        <div class="tech-icon-wrapper">
                            ${isLearning ? `
                                <!-- Flat colored silhouette using mask -->
                                <div class="tech-icon-base" style="mask-image: url('assets/svg/tech/${t.icon}'); -webkit-mask-image: url('assets/svg/tech/${t.icon}');"></div>

                                <!-- Colored fill for the percentage -->
                                ${percentage !== null ? `
                                    <div class="tech-icon-fill" style="height: ${percentage}%;">
                                        <img src="assets/svg/tech/${t.icon}" alt="${t.name}">
                                    </div>
                                ` : ''}
                            ` : `
                                <!-- Normal full-color SVG for non-learning items -->
                                <img src="assets/svg/tech/${t.icon}" alt="${t.name}" class="tech-icon-img">
                            `}
                        </div>

                        <div class="tech-name">${t.name}</div>
                        ${percentage !== null ? `<div class="tech-percentage">${percentage}%</div>` : ''}
                    </div>
                `}).join('')}</div>
            </div>`;
        }
    },
    devlog: {
        title: 'DevLog',
        icon: 'assets/svg/devlog.svg',
        width: 480, height: 440, x: 160, y: 90,
        content: () => `
            <div class="devlog-content">
                <h3 style="color:var(--text-main);">Development Log</h3>
                <div class="devlog-loading">
                    <p style="font-size:16px;">Loading entries…</p>
                </div>
                <div class="devlog-timeline"></div>
            </div>`
    },
    contact: {
        title: 'Contact Me',
        icon: 'assets/svg/contact.svg',
        width: 420, height: 494, x: 100, y: 60,
        content: () => `
            <div class="contact-content">
                <h3 style="color:var(--text-main);">Get In Touch</h3>
                <input type="text" id="contact-name" placeholder="Your Name">
                <input type="email" id="contact-email" placeholder="Your Email">
                <textarea id="contact-message" rows="4" placeholder="Your Message..."></textarea>
                <div class="custom-send-btn" onclick="window.sendEmail()">
                    <span>Send Mail</span>
                </div>
                <div style="color:var(--text-dim); font-size:11px; text-align:center; margin-top:4px;">Or reach me on:</div>
                <div class="social-btns">
                    <div class="social-btn" onclick="window.open('https://github.com/ItsDenji777', '_blank')">
                        <div class="social-btn-icon" id="github" style="mask-image: url('assets/svg/socials/github.svg'); -webkit-mask-image: url('assets/svg/socials/github.svg');"></div>
                    </div>
                    <div class="social-btn" onclick="window.open('https://www.linkedin.com/in/kasraseydi/', '_blank')">
                        <div class="social-btn-icon" id="linkedin" style="mask-image: url('assets/svg/socials/linkedin.svg'); -webkit-mask-image: url('assets/svg/socials/linkedin.svg');"></div>
                    </div>
                    <div class="social-btn" onclick="window.open('https://x.com/DenjisWorkspace', '_blank')">
                        <div class="social-btn-icon" id="twitter" style="mask-image: url('assets/svg/socials/twitter.svg'); -webkit-mask-image: url('assets/svg/socials/twitter.svg');"></div>
                    </div>
                    <div class="social-btn" onclick="window.open('https://t.me/ItsDenji777', '_blank')">
                        <div class="social-btn-icon" id="tg" style="mask-image: url('assets/svg/socials/telegram.svg'); -webkit-mask-image: url('assets/svg/socials/telegram.svg');"></div>
                    </div>
                    <div class="social-btn" onclick="window.open('https://instagram.com/its.denji777/', '_blank')">
                        <div class="social-btn-icon" id="ig" style="mask-image: url('assets/svg/socials/instagram.svg'); -webkit-mask-image: url('assets/svg/socials/instagram.svg');"></div>
                    </div>
                </div>
                <p style="color:var(--overlay0); font-size:11px; text-align:center;">can't wait to work with you :)</p>
            </div>`
    },
    aboutos: {
        title: 'About This OS',
        mobileTitle: 'Phone Info',
        icon: 'assets/svg/aboutos.svg',
        width: 360, height: 360, x: 250, y: 120,
        content: () => {
            const resolveValue = (val) => {
                if (typeof val === 'string' && val.startsWith('static:')) return val.slice(7);
                switch (val) {
                    case 'browser': return navigator.appName || 'Unknown';
                    case 'platform': return navigator.platform || 'Unknown';
                    case 'language': return navigator.language || 'en';
                    case 'online': return navigator.onLine ? 'Yes' : 'No';
                    case 'resolution': return window.screen.width + 'x' + window.screen.height;
                    default: return val;
                }
            };

            const useMobile = isMobile && appData.aboutosMobile;
            const data = useMobile ? appData.aboutosMobile : (appData.aboutos || {});

            const systemInfo = data.systemInfo || [];
            const rows = systemInfo.length > 0
                ? systemInfo.map(row => `
                    <div class="system-row">
                        <span>${row.label || ''}</span>
                        <span>${resolveValue(row.value)}</span>
                    </div>
                `).join('')
                : `<div class="system-row" style="color:var(--red);">⚠️ No system information loaded</div>`;

            if (useMobile) {
                return `
                    <div class="aboutos-content aboutos-mobile">
                        <h3>${data.osName || 'DenjiOS'} <span class="aboutos-edition">${data.edition || 'Touch'}</span> ${data.version || '1.0'}</h3>
                        <p class="aboutos-desc">${data.description || '...'}</p>
                        <div class="system-info">${rows}</div>
                        <p class="aboutos-footer">${data.footer || ''}</p>
                    </div>`;
            }

            return `
                <div class="aboutos-content">
                    <h3>${data.title || 'DenjiOS'} ${data.version || ''}</h3>
                    <p>${data.description || '...'}</p>
                    <div class="system-info">${rows}</div>
                    <p style="margin-top:12px; font-size:11px;">${data.footer || ''}</p>
                </div>`;
        }
    },
};

window.sendEmail = function() {
    const name = document.getElementById('contact-name')?.value || '';
    const email = document.getElementById('contact-email')?.value || '';
    const message = document.getElementById('contact-message')?.value || '';
    const subject = `Portfolio Contact from ${name}`;
    const body = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;
    window.location.href = `mailto:contact-me@kasra-seydi.ir?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

const bootScreen = document.getElementById('boot-screen');
const bootLogo = document.getElementById('boot-logo');
const bootLogoText = document.getElementById('boot-logo-text');
const bootLottie = document.getElementById('boot-lottie');

bootScreen.addEventListener('contextmenu', e => e.preventDefault());

let bootFinished = false;
let bootAnimationFinished = false;
let appReady = false;
let bootTimeoutId = null;

function createLottie() {
    // The player script is deferred before script.js, but keep a safe fallback
    // in case the CDN is unavailable or the custom element fails to register.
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

function markBootAnimationFinished() {
    if (bootAnimationFinished) return;
    bootAnimationFinished = true;
    maybeFinishBoot();
}

async function finishBoot() {
    if (bootFinished || !appReady || !bootAnimationFinished) return;
    bootFinished = true;

    if (bootTimeoutId !== null) {
        clearTimeout(bootTimeoutId);
        bootTimeoutId = null;
    }

    if (isMobile) {
        initMobile();
    } else {
        initDesktop();
    }

    // Give the browser a few frames to lay out the initialized interface
    // before fading away the boot screen.
    for (let i = 0; i < 2; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
    }

    void document.getElementById('desktop').offsetHeight;
    bootScreen.classList.add('hidden');
    document.body.style.cursor = 'default';
}

function maybeFinishBoot() {
    if (appReady && bootAnimationFinished) {
        void finishBoot();
    }
}

function runBoot() {
    bootLogo.classList.add('visible');
    bootLogoText.classList.add('visible');
    bootLottie.classList.add('visible');

    // Load data and preload its assets while the boot animation is playing.
    // Previously these tasks only started after the animation had completed.
    loadAppData()
        .then(() => preloadAssets())
        .catch(error => console.error('[boot] Startup preparation failed:', error))
        .finally(() => {
            appReady = true;
            maybeFinishBoot();
        });

    createLottie();

    bootTimeoutId = setTimeout(() => {
        console.warn('[boot] Boot animation timed out — continuing when app data is ready.');
        markBootAnimationFinished();
    }, 8000);
}

const windowsContainer = document.getElementById('windows-container');
const taskbarApps = document.getElementById('taskbar-apps');
const startBtn = document.getElementById('start-btn');
const startMenu = document.getElementById('start-menu');
const contextMenu = document.getElementById('context-menu');
const taskbar = document.getElementById('taskbar');
let openWindows = {};
let globalZIndex = 10;
let focusedWindowApp = null;

const TASKBAR_HEIGHT = 53;

windowsContainer.addEventListener('contextmenu', e => e.preventDefault());
contextMenu.addEventListener('contextmenu', e => e.preventDefault());
taskbar.addEventListener('contextmenu', e => e.preventDefault());
startMenu.addEventListener('contextmenu', e => e.preventDefault());

const taskbarGuard = document.createElement('div');
taskbarGuard.id = 'taskbar-guard';
document.body.appendChild(taskbarGuard);

taskbarGuard.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
});
taskbarGuard.addEventListener('mousedown', e => {
    e.stopPropagation();
});

function getDockIcon(appId) {
    return taskbarApps.querySelector(`.taskbar-app-btn[data-app="${appId}"]`);
}

function createWindow(appId) {
    const def = APP_DEFS[appId];
    const win = document.createElement('div');
    win.className = 'window';
    win.dataset.app = appId;
    win.style.width = def.width + 'px';
    win.style.height = def.height + 'px';
    win.style.left = def.x + 'px';
    win.style.top = def.y + 'px';
    win.style.zIndex = ++globalZIndex;
    win.innerHTML = `
        <div class="window-titlebar">
            <span class="window-title">${def.title}</span>
            <div class="window-controls">
                <button class="win-minimize" title="Minimize">
                    <div class="control-icon" style="mask-image: url('assets/svg/minimize.svg'); -webkit-mask-image: url('assets/svg/minimize.svg');"></div>
                </button>
                <button class="win-maximize" title="Maximize">
                    <div class="control-icon" style="mask-image: url('assets/svg/maximize.svg'); -webkit-mask-image: url('assets/svg/maximize.svg');"></div>
                </button>
                <button class="win-close" title="Close">
                    <div class="control-icon" style="mask-image: url('assets/svg/close.svg'); -webkit-mask-image: url('assets/svg/close.svg');"></div>
                </button>
            </div>
        </div>
        <div class="window-content">${def.content()}</div>
        ${['n','s','e','w','ne','nw','se','sw'].map(d => `<div class="resize-handle resize-${d}" data-resize="${d}"></div>`).join('')}
    `;
    windowsContainer.appendChild(win);
    setupWindowEvents(win, appId);
    return win;
}

function setupWindowEvents(win, appId) {
    const titlebar = win.querySelector('.window-titlebar');
    let isDragging = false, startX, startY, startLeft, startTop;

    win.addEventListener('mousedown', () => { focusWindow(appId); closeStartMenu(); contextMenu.style.display='none'; });
    win.querySelector('.win-close').addEventListener('click', e => { e.stopPropagation(); closeWindow(appId); });
    win.querySelector('.win-maximize').addEventListener('click', e => { e.stopPropagation(); toggleMaximize(appId); });
    win.querySelector('.win-minimize').addEventListener('click', e => {e.stopPropagation(); toggleMinimizeWindow(appId);});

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
        if (isDragging) { isDragging = false; win.style.transition = ''; document.body.style.cursor = 'default'; }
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
            function onUp() { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
            e.preventDefault(); e.stopPropagation();
        });
    });
}

function launchApp(appId) {
    if (openWindows[appId]) {
        if (openWindows[appId].minimized) {
            animateRestore(appId);
        } else {
            focusWindow(appId);
        }
        return;
    }

    const win = createWindow(appId);
    openWindows[appId] = {
        element: win,
        minimized: false,
        maximized: false,
        savedPos: { x: parseFloat(win.style.left), y: parseFloat(win.style.top) },
        savedSize: { width: parseFloat(win.style.width), height: parseFloat(win.style.height) }
    };
    focusWindow(appId);

    if (appId === 'devlog') {
        loadDevlogData(win);
    }

    if (appId === 'about') {
        loadContribData(win);
    }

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

function focusWindow(appId) {
    if (!openWindows[appId]) return;
    Object.values(openWindows).forEach(w => w.element.classList.remove('focused'));
    openWindows[appId].element.classList.add('focused');
    openWindows[appId].element.style.zIndex = ++globalZIndex;
    openWindows[appId].element.style.display = 'flex';
    focusedWindowApp = appId;
    updateTaskbarButtons();
}

function toggleMinimizeWindow(appId) {
    const winData = openWindows[appId];
    if (!winData) return;
    const win = winData.element;
    const btn = getDockIcon(appId);

    // Toggle logical state immediately
    winData.minimized = !winData.minimized;
    const isMin = winData.minimized;

    if (isMin) {
        win.classList.remove('focused');
        if (focusedWindowApp === appId) focusedWindowApp = null;
    }
    updateTaskbarButtons();

    if (winData.anim) {
        winData.anim.reverse();
        return;
    }

    if (!btn) {
        win.style.transform = '';
        win.style.opacity = '';
        if (isMin) {
            win.style.display = 'none';
        } else {
            win.style.display = 'flex';
            focusWindow(appId);
        }
        return;
    }

    // Compute the resting window geometry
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
        {
            duration: 300,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards'
        }
    );
    winData.anim = anim;

    anim.onfinish = () => {
        if (winData.anim !== anim) return; // superseded
        winData.anim = null;

        win.style.transform = '';
        win.style.opacity = '';
        win.style.pointerEvents = '';
        anim.cancel();

        if (winData.minimized) {
            win.style.display = 'none';
        } else {
            win.style.display = 'flex';
            focusWindow(appId);
        }
        updateTaskbarButtons();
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
        });
    }
}

function closeWindow(appId) {
    if (!openWindows[appId]) return;
    const win = openWindows[appId].element;
    win.style.transition = 'opacity 0.15s ease, transform 0.15s ease';
    win.style.opacity = '0'; win.style.transform = 'scale(0.9)';
    setTimeout(() => {
        win.remove(); delete openWindows[appId];
        if (focusedWindowApp === appId) focusedWindowApp = null;
        updateTaskbarButtons();
    }, 150);
}

function initDock() {
    taskbarApps.innerHTML = '';
    ['about','projects','techstack','devlog','contact'].forEach(appId => {
        const def = APP_DEFS[appId];
        const btn = document.createElement('button');
        btn.className = 'taskbar-app-btn';
        btn.dataset.app = appId;
        btn.title = def.title;
        const iconDiv = document.createElement('div');
        iconDiv.className = 'taskbar-icon';
        iconDiv.style.maskImage = `url('${def.icon}')`;
        iconDiv.style.webkitMaskImage = `url('${def.icon}')`;
        btn.appendChild(iconDiv);
        btn.addEventListener('click', () => {
            const winData = openWindows[appId];
            if (winData) {
                if (winData.anim || winData.minimized || focusedWindowApp === appId) {
                    toggleMinimizeWindow(appId);
                } else {
                    focusWindow(appId);
                }
            } else {
                launchApp(appId);
            }
            closeStartMenu();
        });
        taskbarApps.appendChild(btn);
    });
    updateTaskbarButtons();
}

function updateTaskbarButtons() {
    taskbarApps.querySelectorAll('.taskbar-app-btn').forEach(btn => {
        const appId = btn.dataset.app; const winData = openWindows[appId];
        btn.classList.remove('active','open','minimized');
        if (winData) {
            if (winData.minimized) btn.classList.add('minimized');
            else { btn.classList.add('open'); if (focusedWindowApp === appId) btn.classList.add('active'); }
        }
    });
}

const desktop = document.getElementById('desktop');
const desktopIcons = document.getElementById('desktop-icons');

let desktopIconsListenersBound = false;

function initDesktopIcons() {
    desktopIcons.innerHTML = '';
    ['about','projects','techstack','devlog','contact'].forEach(appId => {
        const def = APP_DEFS[appId];
        const icon = document.createElement('div');
        icon.className = 'desktop-icon';
        icon.dataset.app = appId;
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
    
    if (!desktopIconsListenersBound) {
        desktopIconsListenersBound = true;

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
}

desktop.addEventListener('mousedown', (e) => {
    if (e.target.closest('.desktop-icon, .window, #taskbar, #start-menu, #context-menu')) return;

    document.querySelectorAll('.desktop-icon.selected').forEach(i => i.classList.remove('selected'));
    closeStartMenu();
    contextMenu.style.display = 'none';

    isSelecting = true;
    wasDragSelection = false;

    const rect = desktop.getBoundingClientRect();
    selectionStartX = e.clientX - rect.left;
    selectionStartY = e.clientY - rect.top;

    selectionBox.style.display = 'none';
});

document.addEventListener('mousemove', (e) => {
    if (!isSelecting) return;

    const rect = desktop.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    const dx = currentX - selectionStartX;
    const dy = currentY - selectionStartY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (!wasDragSelection && distance > 5) {
        wasDragSelection = true;
        selectionBox.style.display = 'block';
    }

    if (wasDragSelection) {
        const left = Math.min(selectionStartX, currentX);
        const top = Math.min(selectionStartY, currentY);
        const width = Math.abs(currentX - selectionStartX);
        const height = Math.abs(currentY - selectionStartY);

        selectionBox.style.left = left + 'px';
        selectionBox.style.top = top + 'px';
        selectionBox.style.width = width + 'px';
        selectionBox.style.height = height + 'px';
    }
});

document.addEventListener('mouseup', () => {
    if (!isSelecting) return;
    isSelecting = false;

    selectionBox.style.display = 'none';

    if (wasDragSelection) {
        const boxRect = selectionBox.getBoundingClientRect();
        const icons = document.querySelectorAll('.desktop-icon');
        icons.forEach(icon => {
            const iconRect = icon.getBoundingClientRect();
            if (
                iconRect.left >= boxRect.left &&
                iconRect.right <= boxRect.right &&
                iconRect.top >= boxRect.top &&
                iconRect.bottom <= boxRect.bottom
            ) {
                icon.classList.add('selected');
            } else {
                icon.classList.remove('selected');
            }
        });
    }
});

desktop.addEventListener('click', (e) => {
    if (wasDragSelection) {
        wasDragSelection = false;
        return;
    }

    if (!e.target.closest('.desktop-icon, .window, #taskbar, #start-menu, #context-menu')) {
        document.querySelectorAll('.desktop-icon.selected').forEach(i => i.classList.remove('selected'));
        closeStartMenu();
        contextMenu.style.display = 'none';
    }
});

const selectionBox = document.getElementById('selection-box');
let isSelecting = false;
let selectionStartX = 0, selectionStartY = 0;
let wasDragSelection = false;

function openStartMenu() {
    startMenu.classList.add('open');
    startBtn.classList.add('active');
    document.getElementById('menu-search-input').value = '';
    startMenu.querySelectorAll('.menu-grid-item').forEach(item => item.style.display = '');
}

function closeStartMenu() {
    startMenu.classList.remove('open');
    startBtn.classList.remove('active');
}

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

let menuSearchBound = false;

function initStartMenu() {
    const menuGrid = document.getElementById('menu-grid');
    menuGrid.innerHTML = '';
    ['about','projects','techstack','devlog','contact'].forEach(appId => {
        const def = APP_DEFS[appId];
        const item = document.createElement('button');
        item.className = 'menu-grid-item';
        item.dataset.app = appId;
        const iconDiv = document.createElement('div');
        iconDiv.className = 'menu-icon';
        iconDiv.style.maskImage = `url('${def.icon}')`;
        iconDiv.style.webkitMaskImage = `url('${def.icon}')`;
        const label = document.createElement('span');
        label.textContent = def.title;
        item.appendChild(iconDiv);
        item.appendChild(label);
        item.addEventListener('click', () => {
            launchApp(appId);
            closeStartMenu();
        });
        menuGrid.appendChild(item);
    });
    if (!menuSearchBound) {
        menuSearchBound = true;
        document.getElementById('menu-search-input').addEventListener('input', e => {
            const filter = e.target.value.toLowerCase();
            menuGrid.querySelectorAll('.menu-grid-item').forEach(item => {
                const appId = item.dataset.app;
                const title = APP_DEFS[appId]?.title.toLowerCase() || '';
                item.style.display = title.includes(filter) ? '' : 'none';
            });
        });
    }
}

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
            desktop.style.opacity = '0.9'; setTimeout(() => desktop.style.opacity = '1', 150);
        } else if (action === 'aboutos') {
            launchApp('aboutos');
        }
        contextMenu.style.display = 'none';
    });
});

async function fetchDevlogEntries() {
    try {
        const response = await fetch(DEVLOG_API_URL);

        if (!response.ok) {
            throw new Error(`DevLog API error: ${response.status}`);
        }

        const entries = await response.json();
        return Array.isArray(entries) ? entries : [];
    } catch (err) {
        console.error('Failed to fetch DevLog:', err);
        return [];
    }
}

async function loadDevlogData(win) {
    const timeline = win.querySelector('.devlog-timeline');
    const loading = win.querySelector('.devlog-loading');
    if (!timeline) return;

    let entries;
    if (devlogCache !== null) {
        entries = devlogCache;
    } else {
        entries = await fetchDevlogEntries();
        devlogCache = entries;
    }

    if (loading) {
        loading.classList.add('fade-out');
        await new Promise(r => setTimeout(r, 300));
        loading.style.display = 'none';
    }

    if (entries.length === 0) {
        timeline.innerHTML = '<p style="color:var(--text-dim); text-align:center;">No entries yet.</p>';
    } else {
        timeline.innerHTML = entries.map(entry => {
            const timestamp = entry.created_at ? new Date(entry.created_at) : null;
            const dateStr = timestamp
                ? timestamp.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                : 'Unknown date';
            const timeStr = timestamp
                ? timestamp.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
                : '';

            const rawHtml = marked.parse(entry.content || '', { breaks: true, gfm: true });
            const safeHtml = DOMPurify.sanitize(rawHtml, {
                ALLOWED_TAGS: ['p','br','strong','em','b','i','u','s','a','ul','ol','li','code','pre','blockquote','h1','h2','h3','h4','h5','h6','hr','img','del','table','thead','tbody','tr','th','td'],
                ALLOWED_ATTR: ['href','title','target','rel','src','alt']
            }).replace(/<a /g, '<a target="_blank" rel="noopener noreferrer" ');

            return `
                <div class="devlog-card">
                    <div class="devlog-card-header">
                        <span class="devlog-date">${dateStr}</span>
                        <span class="devlog-time">${timeStr}</span>
                    </div>
                    <div class="devlog-card-body">${safeHtml}</div>
                </div>
            `;
        }).join('');
    }

    void timeline.offsetWidth;
    timeline.classList.add('slide-up');
}

async function fetchContributions() {
    if (contribCache !== null) return contribCache;

    const response = await fetch(CONTRIB_API_URL);
    if (!response.ok) {
        throw new Error(`Contributions API error: ${response.status}`);
    }

    const data = await response.json();
    contribCache = Array.isArray(data.contributions) ? data.contributions : [];
    return contribCache;
}

function parseContribDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
}

function formatContribDate(date) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

const CONTRIB_DAYS = 182; // ~6 months

function buildRecentContributions(all) {
    if (!all || all.length === 0) return null;

    const sorted = [...all].sort((a, b) => a.date.localeCompare(b.date));
    const endDate = parseContribDate(sorted[sorted.length - 1].date);
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (CONTRIB_DAYS - 1));
    startDate.setUTCDate(1);

    const dayCount = Math.round((endDate - startDate) / 86400000) + 1;

    const byDate = new Map();
    for (const entry of sorted) {
        if (entry && typeof entry.date === 'string') byDate.set(entry.date, entry);
    }

    const cells = [];
    let total = 0;
    const cursor = new Date(startDate);
    for (let i = 0; i < dayCount; i++) {
        const key = formatContribDate(cursor);
        const entry = byDate.get(key);
        const count = entry?.count ?? 0;
        const level = entry?.level ?? 0;
        total += count;
        cells.push({ date: key, count, level });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return { startDate, cells, total };
}

function renderContributionGraph(container, { startDate, cells }) {
    const startWeekday = startDate.getUTCDay();
    const totalSlots = startWeekday + cells.length;
    const totalCols = Math.ceil(totalSlots / 7);

    const months = document.createElement('div');
    months.className = 'contrib-months';

    const monthLabels = new Map();
    let prevMonthKey = null;

    cells.forEach((cell, i) => {
        const dateObj = parseContribDate(cell.date);
        const monthKey = `${dateObj.getUTCFullYear()}-${dateObj.getUTCMonth()}`;
        if (monthKey !== prevMonthKey) {
            const col = Math.floor((startWeekday + i) / 7);
            const label = dateObj.toLocaleDateString(undefined, {
                month: 'short',
                timeZone: 'UTC'
            });
            if (!monthLabels.has(col)) monthLabels.set(col, label);
            prevMonthKey = monthKey;
        }
    });

    for (let c = 0; c < totalCols; c++) {
        const m = document.createElement('div');
        m.className = 'contrib-month';
        m.textContent = monthLabels.get(c) || '';
        months.appendChild(m);
    }

    const grid = document.createElement('div');
    grid.className = 'contrib-grid';

    for (let i = 0; i < startWeekday; i++) {
        const spacer = document.createElement('div');
        spacer.className = 'contrib-cell contrib-empty';
        grid.appendChild(spacer);
    }

    for (const cell of cells) {
        const el = document.createElement('div');
        el.className = 'contrib-cell';
        el.dataset.level = String(cell.level);

        const dateObj = parseContribDate(cell.date);
        const niceDate = dateObj.toLocaleDateString(undefined, {
            month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
        });
        el.dataset.tooltip = cell.count === 0
            ? `No contributions on ${niceDate}`
            : `${cell.count} contribution${cell.count === 1 ? '' : 's'} on ${niceDate}`;
        grid.appendChild(el);
    }

    const legend = document.createElement('div');
    legend.className = 'contrib-legend';
    legend.innerHTML = `
        <span>Less</span>
        <div class="contrib-legend-cells">
            ${[0, 1, 2, 3, 4].map(l =>
                `<div class="contrib-legend-cell" data-level="${l}"></div>`
            ).join('')}
        </div>
        <span>More</span>
    `;

    container.innerHTML = '';
    container.appendChild(months);
    container.appendChild(grid);
    container.appendChild(legend);

    bindContribTooltip(container);
}

let contribTooltipEl = null;
let contribPinnedCell = null;

function ensureContribTooltip() {
    if (contribTooltipEl) return contribTooltipEl;

    const el = document.createElement('div');
    el.className = 'contrib-tooltip';
    document.body.appendChild(el);
    contribTooltipEl = el;

    window.addEventListener('scroll', hideContribTooltip, true);
    window.addEventListener('resize', hideContribTooltip);
    document.addEventListener('pointerdown', (e) => {
        if (e.target && e.target.closest && e.target.closest('.contrib-graph')) return;
        hideContribTooltip();
    });

    return el;
}

function showContribTooltip(cell) {
    const tooltip = ensureContribTooltip();
    tooltip.textContent = cell.dataset.tooltip;
    tooltip.classList.add('visible');

    const rect = cell.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    const pad = 6;

    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    let top = rect.top - tipRect.height - 8;

    left = Math.max(pad, Math.min(left, window.innerWidth - tipRect.width - pad));
    if (top < pad) top = rect.bottom + 8;
    top = Math.min(top, window.innerHeight - tipRect.height - pad);

    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
}

function hideContribTooltip() {
    if (contribTooltipEl) contribTooltipEl.classList.remove('visible');
    if (contribPinnedCell) {
        contribPinnedCell.classList.remove('contrib-active');
        contribPinnedCell = null;
    }
}

function findNearestContribCell(graphEl, x, y, maxDist = 14) {
    const cells = graphEl.querySelectorAll('.contrib-cell:not(.contrib-empty)');
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (const cell of cells) {
        const r = cell.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2);
        const dy = y - (r.top + r.height / 2);
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
            bestD2 = d2;
            best = cell;
        }
    }
    return best;
}

function bindContribTooltip(container) {
    if (container.dataset.contribTooltipBound === '1') return;
    container.dataset.contribTooltipBound = '1';

    // Desktop: hover
    container.addEventListener('mouseover', e => {
        if (isMobile) return;
        const cell = e.target.closest('.contrib-cell');
        if (!cell || cell.classList.contains('contrib-empty') || !cell.dataset.tooltip) return;
        showContribTooltip(cell);
    });

    container.addEventListener('mouseout', e => {
        if (isMobile) return;
        if (e.target.closest('.contrib-cell')) hideContribTooltip();
    });

    // Mobile: tap to pin/toggle
    container.addEventListener('pointerdown', e => {
        if (!isMobile) return;

        let cell = e.target.closest('.contrib-cell');
        if (!cell || cell.classList.contains('contrib-empty') || !cell.dataset.tooltip) {
            cell = findNearestContribCell(container, e.clientX, e.clientY);
        }
        if (!cell || !cell.dataset.tooltip) return;

        if (contribPinnedCell === cell) {
            hideContribTooltip();
        } else {
            if (contribPinnedCell) contribPinnedCell.classList.remove('contrib-active');
            contribPinnedCell = cell;
            cell.classList.add('contrib-active');
            showContribTooltip(cell);
        }
    });
}

async function loadContribData(win) {
    const graphEl = win.querySelector('.contrib-graph');
    const countEl = win.querySelector('.contrib-count');
    if (!graphEl) return;

    try {
        const all = await fetchContributions();
        const data = buildRecentContributions(all);
        if (!data) throw new Error('No contribution data available');

        if (countEl) countEl.textContent = data.total;
        renderContributionGraph(graphEl, data);
    } catch (err) {
        console.error('Failed to load contributions:', err);
        if (countEl) countEl.textContent = '—';
        graphEl.innerHTML = `<div class="contrib-error">Couldn't load contributions · <a href="https://github.com/ItsDenji777" target="_blank" rel="noopener noreferrer">view on GitHub ↗</a></div>`;
    }
}

(function() {
  function makeAllImagesNotDraggable() {
    document.querySelectorAll('img').forEach(img => {
      if (!img.hasAttribute('draggable')) {
        img.setAttribute('draggable', 'false');
      }
    });
  }
  document.addEventListener('DOMContentLoaded', makeAllImagesNotDraggable);
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeName === 'IMG') {
          node.setAttribute('draggable', 'false');
        } else if (node.querySelectorAll) {
          node.querySelectorAll('img').forEach(img => {
            img.setAttribute('draggable', 'false');
          });
        }
      });
    });
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
})();

function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    document.getElementById('taskbar-time').textContent = timeStr;
    document.getElementById('taskbar-date').textContent = now.toLocaleDateString([], {month:'short', day:'numeric'});
    const mobileClock = document.getElementById('mobile-clock');
    if (mobileClock) mobileClock.textContent = timeStr;
}
updateClock(); setInterval(updateClock, 1000);

function preloadAssets() {
    const fixedSvgs = [
        'assets/svg/about.svg',
        'assets/svg/aboutos.svg',
        'assets/svg/close.svg',
        'assets/svg/contact.svg',
        'assets/svg/devlog.svg',
        'assets/svg/lock.svg',
        'assets/svg/maximize.svg',
        'assets/svg/minimize.svg',
        'assets/svg/refresh.svg',
        'assets/svg/restore.svg',
        'assets/svg/search.svg',
        'assets/svg/shutdown.svg',
        'assets/svg/start.svg',
        'assets/svg/techstack.svg',
        'assets/svg/user.svg',
        'assets/svg/projects.svg',
        'assets/svg/socials/github.svg',
        'assets/svg/socials/twitter.svg',
        'assets/svg/socials/telegram.svg',
        'assets/svg/socials/instagram.svg',
        'assets/svg/socials/linkedin.svg',
        'assets/svg/heart.svg',
        'assets/svg/mobile/battery.svg',
        'assets/svg/mobile/airplane.svg',
        'assets/svg/mobile/home.svg',
        'assets/svg/mobile/back.svg',
        'assets/svg/mobile/recents.svg',
    ];

    const uiImages = [
        'assets/ui/hover.png',
        'assets/ui/not_focused.png',
        'assets/ui/selected.png',
        'assets/ui/minimized.png',
        'assets/ui/btn.png',
        'assets/ui/btn_hover.png',
        'assets/ui/btn_click.png',
        'assets/ui/small_btn.png',
        'assets/ui/small_btn_hover.png',
        'assets/ui/small_btn_click.png',
        'assets/images/denji.png'
    ];

    const cursors = [
        'assets/cursors/pointer-dark.png',
        'assets/cursors/grab-dark.png',
        'assets/cursors/grabbing-dark.png',
        'assets/cursors/n-resize.png',
        'assets/cursors/s-resize.png',
        'assets/cursors/e-resize.png',
        'assets/cursors/w-resize.png',
        'assets/cursors/ne-resize.png',
        'assets/cursors/nw-resize.png',
        'assets/cursors/se-resize.png',
        'assets/cursors/sw-resize.png',
    ];

    const techIcons = (appData.techstack || [])
        .map(t => `assets/svg/tech/${t.icon}`)
        .filter(path => path);

    const allAssets = [...fixedSvgs, ...uiImages, ...(isMobile ? [] : cursors), ...techIcons];

    return Promise.all(
        allAssets.map(src => {
            return new Promise((resolve) => {
                const img = new Image();
                img.onload = resolve;
                img.onerror = () => resolve();
                img.src = src;
            });
        })
    );
}

function initDesktop() {
    initDock();
    initDesktopIcons();
    initStartMenu();
}

/* ============================================================
   MOBILE UI
   ============================================================ */

const MOBILE_APPS = ['about', 'projects', 'techstack', 'devlog', 'contact', 'aboutos'];

const mobileState = {
    openApps: new Map(), // appId -> { el, minimizing }
    currentApp: null,
    recentsOpen: false,
    lastBackPress: 0
};

const mobileEls = {};
let recentsAnim = null;

function initMobile() {
    mobileEls.home = document.getElementById('mobile-home');
    mobileEls.appView = document.getElementById('mobile-app-view');
    mobileEls.recents = document.getElementById('mobile-recents');
    mobileEls.recentsCards = document.getElementById('mobile-recents-cards');
    mobileEls.appGrid = document.getElementById('mobile-app-grid');
    mobileEls.clock = document.getElementById('mobile-clock');

    buildMobileHomeIcons();
    initMobileNav();
}

function buildMobileHomeIcons() {
    mobileEls.appGrid.innerHTML = '';
    MOBILE_APPS.forEach(appId => {
        const def = APP_DEFS[appId];
        const btn = document.createElement('button');
        btn.className = 'mobile-app-icon';
        btn.dataset.app = appId;
        const label = (isMobile && def.mobileTitle) ? def.mobileTitle : def.title;
        btn.innerHTML = `
            <div class="mobile-app-icon-mask" style="mask-image: url('${def.icon}'); -webkit-mask-image: url('${def.icon}');"></div>
            <span>${label}</span>
        `;
        btn.addEventListener('click', () => {
            const iconEl = btn.querySelector('.mobile-app-icon-mask');
            openMobileApp(appId, iconEl.getBoundingClientRect());
        });
        mobileEls.appGrid.appendChild(btn);
    });
}

let mobileNavBound = false;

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
    return {
        left: window.innerWidth / 2 - 12,
        top: window.innerHeight / 2 - 12,
        width: 24,
        height: 24
    };
}

function createMobileAppElement(appId) {
    const def = APP_DEFS[appId];
    const headerTitle = (isMobile && def.mobileTitle) ? def.mobileTitle : def.title;
    const el = document.createElement('div');
    el.className = 'mobile-app';
    el.dataset.app = appId;
    el.innerHTML = `
        <div class="mobile-app-header">${headerTitle}</div>
        <div class="mobile-app-content">${def.content()}</div>
    `;
    el.style.display = 'none';
    mobileEls.appView.appendChild(el);

    if (appId === 'devlog') loadDevlogData(el);
    if (appId === 'about') loadContribData(el);

    return el;
}

function getMobileAppViewRect() {
    const view = mobileEls.appView;
    if (view) {
        const rect = view.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
        }
    }
    const style = getComputedStyle(document.documentElement);
    const statusH = parseFloat(style.getPropertyValue('--mobile-status-height')) || 30;
    const navH = parseFloat(style.getPropertyValue('--mobile-nav-height')) || 56;
    return {
        left: 0,
        top: statusH,
        width: window.innerWidth,
        height: window.innerHeight - statusH - navH
    };
}

function getMobilePoseFromRect(targetRect, viewRect) {
    const scale = Math.max(targetRect.width / viewRect.width, 0.12);
    const dx = (targetRect.left + targetRect.width / 2) - (viewRect.left + viewRect.width / 2);
    const dy = (targetRect.top + targetRect.height / 2) - (viewRect.top + viewRect.height / 2);
    return {
        transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
        opacity: 0.4,
        scale
    };
}

function getMobileCurrentPose(el) {
    const cs = getComputedStyle(el);
    const t = cs.transform;
    const opacity = parseFloat(cs.opacity);

    if (!t || t === 'none') {
        return { transform: 'translate(0px, 0px) scale(1)', opacity: isNaN(opacity) ? 1 : opacity, scale: 1 };
    }

    const m = t.match(/matrix\(([^)]+)\)/);
    if (!m) {
        return { transform: t, opacity: isNaN(opacity) ? 1 : opacity, scale: 1 };
    }

    const parts = m[1].split(',').map(parseFloat);
    const a = parts[0]; // scaleX
    const e = parts[4]; // translateX
    const f = parts[5]; // translateY

    return {
        transform: `translate(${e}px, ${f}px) scale(${a})`,
        opacity: isNaN(opacity) ? 1 : opacity,
        scale: a
    };
}

function animateMobilePose(entry, fromPose, toPose, duration, onFinish) {
    const el = entry.el;
    const isOpening = toPose.scale === 1;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Put inline style at the start pose before cancelling the old animation,
    // so removing its fill:forwards effect can't cause a visual jump.
    el.style.transform = fromPose.transform === 'translate(0px, 0px) scale(1)' ? '' : fromPose.transform;
    el.style.opacity = String(fromPose.opacity);

    if (entry.anim) {
        entry.anim.onfinish = null;
        entry.anim.cancel();
        entry.anim = null;
    }
    entry.animDirection = null;

    if (reduceMotion || !el.animate) {
        if (isOpening) {
            el.style.transform = '';
            el.style.opacity = '';
        } else {
            el.style.transform = toPose.transform;
            el.style.opacity = String(toPose.opacity);
        }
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
            fill: 'forwards'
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

function openMobileApp(appId, fromRect) {
    hideContribTooltip();
    if (!APP_DEFS[appId]) return;
    if (mobileState.recentsOpen) closeMobileRecents();
    if (!fromRect) fromRect = getMobileAppIconRect(appId);

    // Ensure the app view is measurable and interactive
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
        return;
    }

    const wasVisible = el.style.display === 'flex' || entry.animDirection === 'close';

    if (!entry.anim && wasVisible && mobileState.currentApp === appId) {
        mobileState.currentApp = appId;
        el.style.display = 'flex';
        el.style.pointerEvents = '';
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

    el.style.transform = fromPose.transform === 'translate(0px, 0px) scale(1)' ? '' : fromPose.transform;
    el.style.opacity = String(fromPose.opacity);
    el.style.pointerEvents = '';
    el.style.display = 'flex';

    animateMobilePose(entry, fromPose, fullPose, duration, () => {
        el.style.transform = '';
        el.style.opacity = '';
    });
}

function minimizeMobileApp(appId) {
    hideContribTooltip();
    const entry = mobileState.openApps.get(appId);
    if (!entry || mobileState.currentApp !== appId) return;
    if (entry.animDirection === 'close') return; // already minimizing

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

    // Let taps pass through to home icons immediately while the app shrinks away
    mobileEls.appView.style.pointerEvents = 'none';
    el.style.pointerEvents = 'none';

    animateMobilePose(entry, fromPose, hiddenPose, duration, () => {
        el.style.pointerEvents = '';
        el.style.display = 'none';
        el.style.transform = '';
        el.style.opacity = '';

        if (mobileState.currentApp === appId) {
            mobileState.currentApp = null;
            mobileEls.appView.style.display = 'none';
            mobileEls.appView.style.pointerEvents = '';
        }
        updateMobileRecentsUI();
    });
}

function removeMobileApp(appId) {
    hideContribTooltip();
    const entry = mobileState.openApps.get(appId);
    if (!entry) return;

    if (entry.anim) {
        entry.anim.onfinish = null;
        entry.anim.cancel();
        entry.anim = null;
    }
    entry.animDirection = null;

    entry.el.remove();
    mobileState.openApps.delete(appId);

    if (mobileState.currentApp === appId) {
        mobileState.currentApp = null;
        mobileEls.appView.style.display = 'none';
        mobileEls.appView.style.pointerEvents = '';
    }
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
        // Single press does nothing — app stays open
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
        if (!mobileState.recentsOpen) {
            mobileEls.recents.style.display = 'none';
        }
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
        const def = APP_DEFS[appId];
        const card = document.createElement('div');
        card.className = 'recents-card';
        card.dataset.app = appId;
        const cardTitle = (isMobile && def.mobileTitle) ? def.mobileTitle : def.title;
        card.innerHTML = `
            <div class="recents-card-icon" style="mask-image: url('${def.icon}'); -webkit-mask-image: url('${def.icon}');"></div>
            <div class="recents-card-title">${cardTitle}</div>
            <button class="recents-card-close" title="Close ${def.title}">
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
            animateRecentsCardClose(card, () => {
                removeMobileApp(appId);
            });
        });

        container.appendChild(card);
    });
}

function animateRecentsCardClose(card, onDone) {
    card.style.pointerEvents = 'none';

    const anim = card.animate(
        [
            { transform: 'translateX(0)', opacity: 1 },
            { transform: 'translateX(calc(-100% - 40px))', opacity: 0 }
        ],
        { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
    );

    anim.onfinish = () => { onDone && onDone(); };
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

function handleViewportModeChange() {
    const nextIsMobile = MOBILE_MQ.matches;
    if (nextIsMobile === isMobile) return;

    isMobile = nextIsMobile;
    applyMobileBodyStyles();

    if (!bootFinished) return;

    // Dismiss transient desktop overlays
    closeStartMenu();
    contextMenu.style.display = 'none';
    hideContribTooltip();

    if (isMobile) {
        closeMobileRecents();
        initMobile();
    } else {
        initDesktop();
    }
}

if (MOBILE_MQ.addEventListener) {
    MOBILE_MQ.addEventListener('change', handleViewportModeChange);
} else {
    MOBILE_MQ.addListener(handleViewportModeChange); // older Safari
}

runBoot();