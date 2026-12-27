import { getSettings, setSetting } from '../core/state.js';

const EFFECT_STATES = ['off', 'auto', 'on'];
const EFFECT_LABELS = {
    off: 'Off',
    auto: 'Auto',
    on: 'Force On',
};
const MOVE_THRESHOLD = 4;

export default {
    id: 'settings',
    title: 'Settings',
    icon: 'assets/svg/settings.svg',
    width: 425, height: 495, x: 300, y: 110,
    content() {
        const s = getSettings();
        return `
            <div class="settings-content">
                <h3 style="color:var(--text-main);">System Settings</h3>

                <div class="settings-group">
                    <div class="settings-label">Appearance</div>
                    <div class="settings-row">
                        <span>Theme</span>
                        <div class="settings-options" data-setting="theme">
                            <button class="settings-opt" data-value="dark">Dark</button>
                            <button class="settings-opt" data-value="light">Light</button>
                        </div>
                    </div>
                </div>

                <div class="settings-group">
                    <div class="settings-label">Wallpaper</div>
                    <div class="settings-wallpapers" data-setting="wallpaper">
                        <button class="wallpaper-opt" data-value="default"><span class="wp-preview wp-default"></span>Default</button>
                        <button class="wallpaper-opt" data-value="second"><span class="wp-preview wp-second"></span>Christmas</button>
                        <button class="wallpaper-opt" data-value="third"><span class="wp-preview wp-third"></span>Text Only</button>
                    </div>
                </div>

                <div class="settings-group" data-group="effects">
                    <div class="settings-group-header">
                        <div class="settings-label">Effects</div>
                        <button class="settings-toggle master-toggle" data-setting="effectsEnabled" role="switch" aria-label="Effects" aria-checked="${s.effectsEnabled}">
                            <span class="toggle-track"><span class="toggle-thumb"></span></span>
                        </button>
                    </div>

                    <div class="settings-row effect-row">
                        <span>Snowfall</span>
                        <div class="effect-slider" data-setting="seasonal" role="slider" tabindex="0"
                             aria-label="Seasonal Snow"
                             aria-valuemin="0" aria-valuemax="2"
                             aria-valuenow="1" aria-valuetext="Auto">
                            <div class="effect-slider-track">
                                <span class="effect-stop-dot" data-stop="0"></span>
                                <span class="effect-stop-dot" data-stop="1"></span>
                                <div class="effect-slider-thumb"></div>
                            </div>
                        </div>
                    </div>
                    <p class="settings-hint" data-effect-hint>Only active Dec 20 - Dec 31.</p>
                    <br>
                    <span class="settings-hint" style="font-size: 9px;">More coming soon...</span>
                </div>
            </div>`;
    },
    mount(root) {
        syncUI(root);

        root.querySelectorAll('.settings-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                setSetting('theme', btn.dataset.value);
                syncUI(root);
            });
        });

        root.querySelectorAll('.wallpaper-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                setSetting('wallpaper', btn.dataset.value);
                syncUI(root);
            });
        });

        const masterToggle = root.querySelector('.master-toggle');
        if (masterToggle) {
            masterToggle.addEventListener('click', () => {
                setSetting('effectsEnabled', !getSettings().effectsEnabled);
                syncUI(root);
            });
        }

        const slider = root.querySelector('.effect-slider');
        if (slider) {
            setupEffectSlider(slider, 'seasonal', root);
        }
    },
};

function syncUI(root) {
    const s = getSettings();

    root.querySelectorAll('.settings-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === s.theme);
    });

    root.querySelectorAll('.wallpaper-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === s.wallpaper);
    });

    const effectsOn = Boolean(s.effectsEnabled);

    const masterToggle = root.querySelector('.master-toggle');
    if (masterToggle) {
        masterToggle.classList.toggle('on', effectsOn);
        masterToggle.setAttribute('aria-checked', String(effectsOn));
    }

    const slider = root.querySelector('.effect-slider');
    const hint = root.querySelector('[data-effect-hint]');
    const storedMode = EFFECT_STATES.includes(s.seasonal) ? s.seasonal : 'auto';
    const displayMode = effectsOn ? storedMode : 'off';
    const idx = EFFECT_STATES.indexOf(displayMode);

    if (slider) {
        const thumb = slider.querySelector('.effect-slider-thumb');
        if (thumb) thumb.style.transform = '';
        slider.dataset.state = displayMode;
        slider.classList.toggle('disabled', !effectsOn);
        slider.setAttribute('aria-disabled', String(!effectsOn));
        slider.setAttribute('aria-valuenow', String(idx));
        slider.setAttribute('aria-valuetext', EFFECT_LABELS[displayMode]);
    }

    if (hint) {
        if (!effectsOn) {
            hint.textContent = 'All effects are disabled.';
        } else if (storedMode === 'off') {
            hint.textContent = 'Seasonal snow is off.';
        } else if (storedMode === 'on') {
            hint.textContent = 'Force On — always active outside the season.';
        } else {
            hint.textContent = 'Only active Dec 20 - Dec 31.';
        }
    }
}

function setupEffectSlider(sliderEl, settingKey, root) {
    const track = sliderEl.querySelector('.effect-slider-track');
    const thumb = sliderEl.querySelector('.effect-slider-thumb');
    if (!track || !thumb) return;

    let dragging = false;
    let pointerId = null;
    let startX = 0;
    let grabOffset = 0;
    let grabbedThumb = false;
    let hasMoved = false;
    let currentPx = 0;
    let maxTravel = 48;

    function computeMaxTravel() {
        const trackRect = track.getBoundingClientRect();
        const thumbWidth = thumb.offsetWidth || 18;
        // 2px border + 2px left inset + 2px right inset + thumb width
        return Math.max(1, trackRect.width - 6 - thumbWidth);
    }

    function stateIndex() {
        const s = getSettings()[settingKey] || 'auto';
        return Math.max(0, EFFECT_STATES.indexOf(s));
    }

    function statePx(idx) {
        return (idx / (EFFECT_STATES.length - 1)) * maxTravel;
    }

    function readThumbPx() {
        const t = getComputedStyle(thumb).transform;
        if (!t || t === 'none') return 0;
        const m = t.match(/matrix\(([^)]+)\)/);
        if (!m) return 0;
        const parts = m[1].split(',').map(parseFloat);
        return parts.length >= 6 ? parts[4] : 0;
    }

    function pxFromPointer(clientX) {
        const trackRect = track.getBoundingClientRect();
        const thumbWidth = thumb.offsetWidth || 18;
        const centerX = clientX - grabOffset;
        // 1px track border + 2px thumb inset + half thumb
        const raw = centerX - trackRect.left - 1 - 2 - thumbWidth / 2;
        return Math.max(0, Math.min(maxTravel, raw));
    }

    function setThumbPx(px) {
        currentPx = px;
        thumb.style.transform = `translateX(${px}px)`;
    }

    function commitPx(px) {
        const lastIdx = EFFECT_STATES.length - 1;
        const idx = Math.round((px / maxTravel) * lastIdx);
        const clamped = Math.max(0, Math.min(lastIdx, idx));
        setSetting(settingKey, EFFECT_STATES[clamped]);
        syncUI(root);
    }

    function cycle() {
        const next = (stateIndex() + 1) % EFFECT_STATES.length;
        setSetting(settingKey, EFFECT_STATES[next]);
        syncUI(root);
    }

    sliderEl.addEventListener('pointerdown', (e) => {
        if (!getSettings().effectsEnabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        maxTravel = computeMaxTravel();

        const thumbRect = thumb.getBoundingClientRect();
        grabbedThumb = e.clientX >= thumbRect.left && e.clientX <= thumbRect.right;

        startX = e.clientX;
        hasMoved = false;

        if (grabbedThumb) {
            grabOffset = e.clientX - (thumbRect.left + thumbRect.width / 2);
            currentPx = readThumbPx();
        } else {
            grabOffset = 0;
            currentPx = statePx(stateIndex());
        }

        dragging = true;
        pointerId = e.pointerId;
        sliderEl.classList.add('dragging');

        if (sliderEl.setPointerCapture) {
            try { sliderEl.setPointerCapture(e.pointerId); } catch {}
        }

        e.preventDefault();
    });

    sliderEl.addEventListener('pointermove', (e) => {
        if (!dragging || e.pointerId !== pointerId) return;

        const dx = Math.abs(e.clientX - startX);

        if (!hasMoved) {
            if (dx < MOVE_THRESHOLD) return;
            hasMoved = true;

            // Started on track and dragged: jump thumb to pointer, then follow
            if (!grabbedThumb) {
                setThumbPx(pxFromPointer(e.clientX));
                return;
            }
        }

        setThumbPx(pxFromPointer(e.clientX));
    });

    function endDrag(e, cancelled) {
        if (!dragging) return;
        if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;

        dragging = false;
        sliderEl.classList.remove('dragging');

        if (pointerId !== null && sliderEl.releasePointerCapture) {
            try { sliderEl.releasePointerCapture(pointerId); } catch {}
        }
        pointerId = null;

        if (cancelled) {
            syncUI(root);
            return;
        }

        if (!hasMoved) {
            cycle();
            return;
        }

        commitPx(currentPx);
    }

    sliderEl.addEventListener('pointerup', (e) => endDrag(e, false));
    sliderEl.addEventListener('pointercancel', (e) => endDrag(e, true));

    sliderEl.addEventListener('keydown', (e) => {
        if (!getSettings().effectsEnabled) return;

        const current = stateIndex();
        let next = current;

        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, current - 1);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(EFFECT_STATES.length - 1, current + 1);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = EFFECT_STATES.length - 1;
        else if (e.key === ' ' || e.key === 'Enter') next = (current + 1) % EFFECT_STATES.length;
        else return;

        e.preventDefault();
        setSetting(settingKey, EFFECT_STATES[next]);
        syncUI(root);
    });
}