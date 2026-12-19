(function () {
    'use strict';

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.__denjiSnowLoaded) return;
    window.__denjiSnowLoaded = true;

    const MOBILE_MQ = window.matchMedia('(pointer: coarse) and (hover: none)');
    const SETTLE_MAX = 140;
    const MELT_TIME = 1.6;
    const SETTLE_TIME = 0.18;
    const MOBILE_FALLING_OPACITY = 0.8;
    const FALLING_ALPHA_MIN = 0.8;
    const FALLING_ALPHA_MAX = 1.0;
    const SETTLED_ALPHA = 0.98;

    let mode = MOBILE_MQ.matches ? 'mobile' : 'desktop';

    const styleEl = document.createElement('style');
    styleEl.textContent = `
        .snow-canvas {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            display: block;
        }
    `;
    document.head.appendChild(styleEl);

    const fallingCanvas = document.createElement('canvas');
    fallingCanvas.id = 'snow-falling';
    fallingCanvas.className = 'snow-canvas';
    fallingCanvas.setAttribute('aria-hidden', 'true');

    const settleCanvas = document.createElement('canvas');
    settleCanvas.id = 'snow-settle';
    settleCanvas.className = 'snow-canvas';
    settleCanvas.setAttribute('aria-hidden', 'true');

    let fctx = null;
    let sctx = null;

    let width = 0, height = 0, dpr = 1;
    let dockRect = null;
    let flakes = [];
    let settled = [];
    let rafId = null;
    let lastFrame = 0;
    let windTime = 0;
    let running = false;

    function rand(min, max) { return min + Math.random() * (max - min); }
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

    function applyCanvasPlacement() {
        const mobileOs = document.getElementById('mobile-os');

        if (mode === 'mobile' && mobileOs) {
            mobileOs.appendChild(fallingCanvas);
            mobileOs.appendChild(settleCanvas);

            fallingCanvas.style.zIndex = '15';
            fallingCanvas.style.opacity = String(MOBILE_FALLING_OPACITY);
            settleCanvas.style.zIndex = '45';
            settleCanvas.style.opacity = '1';
        } else {
            document.body.appendChild(fallingCanvas);
            document.body.appendChild(settleCanvas);

            fallingCanvas.style.zIndex = '4';
            fallingCanvas.style.opacity = '1';
            settleCanvas.style.zIndex = '1500';
            settleCanvas.style.opacity = '1';
        }
    }

    function measure() {
        width = window.innerWidth;
        height = window.innerHeight;
        const cap = mode === 'mobile' ? 1.5 : 2;
        dpr = Math.min(window.devicePixelRatio || 1, cap);

        for (const c of [fallingCanvas, settleCanvas]) {
            c.width = Math.round(width * dpr);
            c.height = Math.round(height * dpr);
        }

        fctx = fallingCanvas.getContext('2d');
        sctx = settleCanvas.getContext('2d');
        fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        refreshDockRect();
    }

    function refreshDockRect() {
        const el = mode === 'mobile'
            ? document.getElementById('mobile-nav-bar')
            : document.getElementById('taskbar');

        if (!el) { dockRect = null; return; }

        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
            dockRect = {
                left: r.left,
                top: r.top,
                right: r.right,
                bottom: r.bottom,
                width: r.width,
                height: r.height
            };
        } else {
            dockRect = null;
        }
    }

    function createFlake(initial) {
        const r = rand(1.0, 3.0);
        return {
            x: rand(-20, width + 20),
            y: initial ? rand(-height, height) : rand(-40, -10),
            r,
            vy: rand(20, 38) + r * 6,
            swayAmp: rand(6, 18),
            swaySpeed: rand(0.6, 1.6),
            phase: rand(0, Math.PI * 2),
            windFactor: rand(-0.2, 1.0),
            alpha: rand(FALLING_ALPHA_MIN, FALLING_ALPHA_MAX)
        };
    }

    function createFlakes() {
        const area = width * height;
        const count = clamp(Math.round(area / 20000), 32, 130);
        flakes = [];
        for (let i = 0; i < count; i++) flakes.push(createFlake(true));
    }

    function updateFlakes(dt) {
        windTime += dt;
        const wind = Math.sin(windTime * 0.25) * 14 + Math.sin(windTime * 0.11 + 1.7) * 6;
        const fallingOpacity = mode === 'mobile' ? MOBILE_FALLING_OPACITY : 1;

        const dockTop = dockRect ? dockRect.top : Infinity;
        const dockLeft = dockRect ? dockRect.left : 0;
        const dockRight = dockRect ? dockRect.right : 0;

        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];

            const prevY = f.y;
            const prevDrawX = f.x + Math.sin(f.phase) * f.swayAmp;

            f.phase += f.swaySpeed * dt;
            f.x += wind * f.windFactor * dt;
            f.y += f.vy * dt;

            const drawX = f.x + Math.sin(f.phase) * f.swayAmp;
            const bottomPrev = prevY + f.r;
            const bottomNew = f.y + f.r;

            if (dockRect && bottomPrev <= dockTop && bottomNew >= dockTop) {
                const denom = bottomNew - bottomPrev;
                const t = denom > 0 ? clamp((dockTop - bottomPrev) / denom, 0, 1) : 1;

                const landX = prevDrawX + (drawX - prevDrawX) * t;
                const landY = prevY + (f.y - prevY) * t;

                if (landX >= dockLeft + 2 && landX <= dockRight - 2) {
                    if (settled.length >= SETTLE_MAX) settled.shift();

                    settled.push({
                        u: clamp((landX - dockLeft) / dockRect.width, 0.01, 0.99),
                        startDy: landY - dockTop,
                        restDy: rand(-0.5, 2.5),
                        r: f.r,
                        restR: f.r * rand(1.0, 1.15),
                        startAlpha: f.alpha * fallingOpacity,
                        restAlpha: SETTLED_ALPHA,
                        age: 0,
                        settleDur: SETTLE_TIME,
                        life: rand(4.5, 9.0),
                        melt: MELT_TIME
                    });

                    flakes[i] = createFlake(false);
                    continue;
                }
            }

            if (f.y - f.r > height + 12 || drawX < -40 || drawX > width + 40) {
                flakes[i] = createFlake(false);
            }
        }
    }

    function updateSettled(dt) {
        for (let i = settled.length - 1; i >= 0; i--) {
            settled[i].age += dt;
            if (settled[i].age >= settled[i].life) settled.splice(i, 1);
        }
    }

    function drawFalling() {
        fctx.clearRect(0, 0, width, height);
        fctx.fillStyle = '#ffffff';

        for (const f of flakes) {
            const drawX = f.x + Math.sin(f.phase) * f.swayAmp;
            if (drawX < -10 || drawX > width + 10 || f.y < -10 || f.y > height + 10) continue;

            fctx.globalAlpha = f.alpha;
            fctx.beginPath();
            fctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
            fctx.fill();
        }
        fctx.globalAlpha = 1;
    }

    function drawSettled() {
        sctx.clearRect(0, 0, width, height);
        if (!dockRect || settled.length === 0) return;

        sctx.fillStyle = '#ffffff';

        for (const s of settled) {
            let dy, r, alpha;

            if (s.age < s.settleDur) {
                const p = clamp(s.age / s.settleDur, 0, 1);
                const e = 1 - Math.pow(1 - p, 3);
                dy = s.startDy + (s.restDy - s.startDy) * e;
                r = s.r + (s.restR - s.r) * e;
                alpha = s.startAlpha + (s.restAlpha - s.startAlpha) * e;
            } else {
                dy = s.restDy;
                r = s.restR;
                alpha = s.restAlpha;
            }

            const meltStart = s.life - s.melt;
            if (s.age > meltStart) {
                const t = clamp((s.age - meltStart) / s.melt, 0, 1);
                r *= (1 - t * 0.85);
                alpha *= (1 - t);
            }
            if (r <= 0.05 || alpha <= 0.01) continue;

            const x = dockRect.left + s.u * dockRect.width;
            const y = dockRect.top + dy;

            sctx.globalAlpha = alpha;
            sctx.beginPath();
            sctx.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
            sctx.fill();
        }
        sctx.globalAlpha = 1;
    }

    function frame(now) {
        if (!running) return;
        rafId = requestAnimationFrame(frame);

        if (!lastFrame) lastFrame = now;
        let dt = (now - lastFrame) / 1000;
        lastFrame = now;
        if (dt <= 0) return;
        if (dt > 0.05) dt = 0.05;

        updateFlakes(dt);
        updateSettled(dt);
        drawFalling();
        drawSettled();
    }

    function start() {
        if (running) return;
        running = true;
        lastFrame = 0;
        rafId = requestAnimationFrame(frame);
    }

    function stop() {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        lastFrame = 0;
    }

    function handleModeChange() {
        const next = MOBILE_MQ.matches ? 'mobile' : 'desktop';
        if (next === mode) return;
        mode = next;
        applyCanvasPlacement();
        measure();
    }

    function handleResize() {
        measure();
    }

    function handleVisibility() {
        if (document.hidden) {
            stop();
        } else {
            measure();
            start();
        }
    }

    function init() {
        applyCanvasPlacement();
        measure();
        createFlakes();

        window.addEventListener('resize', handleResize, { passive: true });
        window.addEventListener('load', measure, { once: true });

        if (MOBILE_MQ.addEventListener) MOBILE_MQ.addEventListener('change', handleModeChange);
        else MOBILE_MQ.addListener(handleModeChange);

        document.addEventListener('visibilitychange', handleVisibility);

        start();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();