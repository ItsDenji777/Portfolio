(function () {
    'use strict';

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.__denjiSnowLoaded) return;
    window.__denjiSnowLoaded = true;

    const MOBILE_MQ = window.matchMedia('(pointer: coarse) and (hover: none)');
    const SETTLE_MAX = 140;
    const MELT_TIME = 1.6;
    const SETTLE_TIME = 0.18;
    const SETTLED_ALPHA = 0.98;
    const WRAP_MARGIN = 64;
    const TAU = Math.PI * 2;

    let mode = MOBILE_MQ.matches ? 'mobile' : 'desktop';

    function rand(min, max) { return min + Math.random() * (max - min); }
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

    function pickRotationState() {
        // 0 = upright, 1/2 = small tilt, 3/4 = larger tilt
        const pick = Math.floor(Math.random() * 5);
        switch (pick) {
            case 1: return -rand(0.18, 0.38);
            case 2: return rand(0.18, 0.38);
            case 3: return -rand(0.52, 0.92);
            case 4: return rand(0.52, 0.92);
            default: return 0;
        }
    }

    /* ---------- Snowflake sprite (pixel art SVG) ---------- */

    const snowflakeImg = new Image();
    let snowflakeReady = false;

    snowflakeImg.onload = () => { snowflakeReady = true; };
    snowflakeImg.onerror = () => {
        console.warn('[snow] Failed to load assets/svg/effects/snowflake.svg — falling back to circles.');
    };
    snowflakeImg.src = 'assets/svg/effects/snowflake.svg';

    /* ---------- canvases + style ---------- */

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
    let running = false;

    /* ---------- Wind / gusts ---------- */

    let windTime = 0;
    let gustStrength = 0;
    let gustTarget = 0;
    let gustTimer = rand(2.5, 6.0);

    function updateWind(dt) {
        windTime += dt;
        gustTimer -= dt;

        if (gustTimer <= 0) {
            gustTarget = rand(-1, 1) * rand(18, 48);
            gustTimer = rand(3.5, 9.0);
        }

        gustStrength += (gustTarget - gustStrength) * (1 - Math.exp(-dt * 1.1));

        const base =
            10 * Math.sin(windTime * 0.12) +
            6 * Math.sin(windTime * 0.31 + 1.7);

        return base + gustStrength;
    }

    /* ---------- Placement / measurement ---------- */

    function applyCanvasPlacement() {
        const mobileOs = document.getElementById('mobile-os');

        if (mode === 'mobile' && mobileOs) {
            mobileOs.appendChild(fallingCanvas);
            mobileOs.appendChild(settleCanvas);
            fallingCanvas.style.zIndex = '5';
            fallingCanvas.style.opacity = '1';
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

        fctx.imageSmoothingEnabled = false;
        sctx.imageSmoothingEnabled = false;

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

    /* ---------- Flakes ---------- */

    function flakeDrawX(f) {
        return f.x
            + Math.sin(f.swayPhase1) * f.swayAmp1
            + Math.sin(f.swayPhase2) * f.swayAmp2;
    }

    function resetFlake(f, initial) {
        // More far/small flakes than near/large ones
        const depth = Math.pow(Math.random(), 1.35);
        f.depth = depth;

        // Size range: ~6px far up to ~19px near
        f.r = 2.2 + depth * 7.2;
        f.size = Math.max(6, Math.round(f.r * 2));

        f.x = rand(-WRAP_MARGIN, width + WRAP_MARGIN);
        f.y = initial ? rand(-height, height) : rand(-60, -20);

        // Larger flakes descend faster (terminal velocity scaled by radius)
        const speedVar = rand(0.82, 1.18);
        f.vy = (16 + depth * 46 + f.r * 2.2) * speedVar;

        // Dual-harmonic sway, independent phase and frequency per flake
        f.swayPhase1 = rand(0, TAU);
        f.swayPhase2 = rand(0, TAU);
        f.swayFreq1 = rand(0.55, 1.45);
        f.swayFreq2 = f.swayFreq1 * rand(1.6, 2.3);
        f.swayAmp1 = (7 + depth * 20) * rand(0.75, 1.2);
        f.swayAmp2 = f.swayAmp1 * rand(0.22, 0.42);

        // Subtle vertical bob
        f.vPhase = rand(0, TAU);
        f.vFreq = rand(0.5, 1.4);
        f.vAmp = rand(2, 8) * (0.5 + depth * 0.8);

        // Slow random tilt states + continuous gentle flutter rock
        f.rotBase = pickRotationState();
        f.rotTarget = pickRotationState();
        f.rotTimer = rand(1.5, 5.5);
        f.rockPhase = rand(0, TAU);
        f.rockFreq = rand(0.7, 2.0);
        f.rockAmp = rand(0.08, 0.28);
        f.rot = f.rotBase;

        // 3D tumble squash on some mid/near flakes
        f.tumble = depth > 0.3 && Math.random() < 0.55;
        f.tumblePhase = rand(0, TAU);
        f.tumbleFreq = rand(0.5, 1.3);
        f.squashMin = rand(0.78, 0.92);
        f.squashY = 1;

        // Twinkle (more noticeable on distant flakes)
        f.twinklePhase = rand(0, TAU);
        f.twinkleFreq = rand(0.7, 2.2);
        f.twinkleAmp = (0.22 - depth * 0.12) * rand(0.7, 1.3);

        // Wind response
        f.windFactor = (0.35 + depth * 0.85) * rand(0.75, 1.25);
        f.draught = rand(-6, 6);

        f.baseAlpha = 0.5 + depth * 0.45;
        f.alpha = f.baseAlpha;
    }

    function createFlakes() {
        const area = width * height;
        const count = clamp(Math.round(area / 23000), 30, 120);
        flakes = new Array(count);
        for (let i = 0; i < count; i++) {
            const f = {};
            resetFlake(f, true);
            flakes[i] = f;
        }
    }

    function advanceFlake(f, dt, wind) {
        f.swayPhase1 += f.swayFreq1 * dt;
        f.swayPhase2 += f.swayFreq2 * dt;
        f.vPhase += f.vFreq * dt;
        f.rockPhase += f.rockFreq * dt;
        f.twinklePhase += f.twinkleFreq * dt;

        if (f.tumble) {
            f.tumblePhase += f.tumbleFreq * dt;
            f.squashY = 1 - (1 - f.squashMin) * (0.5 + 0.5 * Math.sin(f.tumblePhase));
        }

        f.rotTimer -= dt;
        if (f.rotTimer <= 0) {
            f.rotTarget = pickRotationState();
            f.rotTimer = rand(2.0, 6.0);
        }

        const rotLerp = 1 - Math.exp(-dt * 1.8);
        f.rotBase += (f.rotTarget - f.rotBase) * rotLerp;
        f.rot = f.rotBase + Math.sin(f.rockPhase) * f.rockAmp;

        f.x += (wind * f.windFactor + f.draught) * dt;
        f.y += (f.vy + Math.sin(f.vPhase) * f.vAmp) * dt;

        const tw = 1 - f.twinkleAmp + f.twinkleAmp * Math.sin(f.twinklePhase);
        f.alpha = clamp(f.baseAlpha * tw, 0.05, 1);
    }

    function updateFlakes(dt) {
        const wind = updateWind(dt);
        const dockTop = dockRect ? dockRect.top : Infinity;
        const dockLeft = dockRect ? dockRect.left : 0;
        const dockRight = dockRect ? dockRect.right : 0;
        const wrapSpan = width + WRAP_MARGIN * 2;

        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];

            const prevY = f.y;
            const prevDrawX = flakeDrawX(f);

            advanceFlake(f, dt, wind);

            const drawXBeforeWrap = flakeDrawX(f);

            // Landing on dock / nav bar
            if (dockRect) {
                const bottomPrev = prevY + f.r;
                const bottomNew = f.y + f.r;

                if (bottomPrev <= dockTop && bottomNew >= dockTop) {
                    const denom = bottomNew - bottomPrev;
                    const t = denom > 0 ? clamp((dockTop - bottomPrev) / denom, 0, 1) : 1;

                    const landX = prevDrawX + (drawXBeforeWrap - prevDrawX) * t;
                    const landY = prevY + (f.y - prevY) * t;

                    if (landX >= dockLeft + 2 && landX <= dockRight - 2) {
                        if (settled.length >= SETTLE_MAX) settled.shift();

                        settled.push({
                            u: clamp((landX - dockLeft) / dockRect.width, 0.01, 0.99),
                            startDy: landY - dockTop,
                            restDy: rand(-0.5, 2.5),
                            r: f.r,
                            restR: f.r * rand(0.95, 1.1),
                            rot: f.rot,
                            startAlpha: f.alpha,
                            restAlpha: SETTLED_ALPHA,
                            age: 0,
                            settleDur: SETTLE_TIME,
                            life: rand(4.5, 9.0),
                            melt: MELT_TIME
                        });

                        resetFlake(f, false);
                        continue;
                    }
                }
            }

            // Horizontal wrap
            if (f.x < -WRAP_MARGIN) f.x += wrapSpan;
            else if (f.x > width + WRAP_MARGIN) f.x -= wrapSpan;

            // Recycle below screen
            if (f.y - f.r > height + 20) {
                resetFlake(f, false);
            }
        }
    }

    function updateSettled(dt) {
        for (let i = settled.length - 1; i >= 0; i--) {
            settled[i].age += dt;
            if (settled[i].age >= settled[i].life) settled.splice(i, 1);
        }
    }

    /* ---------- Rendering ---------- */

    function drawFalling() {
        fctx.clearRect(0, 0, width, height);

        if (snowflakeReady) {
            // Far flakes first, then near flakes
            for (let pass = 0; pass < 2; pass++) {
                const nearPass = pass === 1;

                for (const f of flakes) {
                    if ((f.depth >= 0.5) !== nearPass) continue;

                    const drawX = flakeDrawX(f);
                    const half = f.size / 2;

                    if (drawX < -30 || drawX > width + 30 || f.y < -30 || f.y > height + 30) continue;

                    fctx.save();
                    fctx.translate(drawX, f.y);

                    if (f.squashY < 0.999) {
                        fctx.scale(1, f.squashY);
                    }

                    fctx.rotate(f.rot);
                    fctx.globalAlpha = f.alpha;
                    fctx.drawImage(snowflakeImg, -half, -half, f.size, f.size);
                    fctx.restore();
                }
            }

            fctx.globalAlpha = 1;
            return;
        }

        // Fallback circles while SVG is loading or if it fails
        fctx.fillStyle = '#ffffff';
        for (const f of flakes) {
            const drawX = flakeDrawX(f);
            if (drawX < -20 || drawX > width + 20 || f.y < -20 || f.y > height + 20) continue;

            fctx.globalAlpha = f.alpha;
            fctx.beginPath();
            fctx.arc(drawX, f.y, Math.max(1, f.r * 0.55), 0, TAU);
            fctx.fill();
        }
        fctx.globalAlpha = 1;
    }

    function drawSettled() {
        sctx.clearRect(0, 0, width, height);
        if (!dockRect || settled.length === 0) return;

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
            if (r <= 0.3 || alpha <= 0.01) continue;

            const x = dockRect.left + s.u * dockRect.width;
            const y = dockRect.top + dy;

            if (snowflakeReady) {
                const size = Math.max(6, Math.round(r * 2));
                const half = size / 2;

                sctx.save();
                sctx.translate(x, y);
                sctx.rotate(s.rot || 0);
                sctx.globalAlpha = alpha;
                sctx.drawImage(snowflakeImg, -half, -half, size, size);
                sctx.restore();
            } else {
                sctx.fillStyle = '#ffffff';
                sctx.globalAlpha = alpha;
                sctx.beginPath();
                sctx.ellipse(x, y, r * 0.8, r * 0.68, 0, 0, TAU);
                sctx.fill();
            }
        }
        sctx.globalAlpha = 1;
    }

    /* ---------- Loop ---------- */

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

    /* ---------- Events ---------- */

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

    window.__denjiSnowStop = () => {
        stop();
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('load', measure);
        document.removeEventListener('visibilitychange', handleVisibility);
        if (MOBILE_MQ.addEventListener) MOBILE_MQ.removeEventListener('change', handleModeChange);
        else MOBILE_MQ.removeListener(handleModeChange);
    };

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