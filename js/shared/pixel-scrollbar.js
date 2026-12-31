const TARGET_SELECTOR = '.window-content, .mobile-app-content, .mobile-recents-cards, #mobile-home, #cp-list';
const TRACK_WIDTH = 8;

const bound = new WeakSet();
const observers = new WeakMap();

export function refreshPixelScrollbar(el) {
    if (!el) return;
    if (!bound.has(el)) attachPixelScrollbar(el);
    el._pixelScrollbar?.update();
}

export function initPixelScrollbars() {
    document.querySelectorAll(TARGET_SELECTOR).forEach(attachPixelScrollbar);

    const mo = new MutationObserver(mutations => {
        for (const m of mutations) {
            for (const node of m.addedNodes) {
                if (!(node instanceof HTMLElement)) continue;
                if (node.matches(TARGET_SELECTOR)) attachPixelScrollbar(node);
                node.querySelectorAll?.(TARGET_SELECTOR).forEach(attachPixelScrollbar);
            }
        }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('resize', () => {
        document.querySelectorAll(TARGET_SELECTOR).forEach(el => {
            if (el._pixelScrollbar) el._pixelScrollbar.update();
        });
    }, { passive: true });
}

function attachPixelScrollbar(el) {
    if (bound.has(el)) return;
    const host = el.parentElement;
    if (!host) return;
    bound.add(el);

    el.classList.add('pixel-scrollbar-host');

    const isWindowHost = host.classList.contains('window');
    const isMobileHomeHost = host.id === 'mobile-os';

    const track = document.createElement('div');
    track.className = 'pixel-scrollbar-track';

    if (isWindowHost) {
        // Below .resize-handle (z-index: 5) so window edges stay resizable
        track.style.zIndex = '4';
    } else if (isMobileHomeHost) {
        // Above home (1), below app view (10) and recents (20)
        track.style.zIndex = '2';
    }

    const thumb = document.createElement('div');
    thumb.className = 'pixel-scrollbar-thumb';
    track.appendChild(thumb);
    host.appendChild(track);

    let dragging = false;
    let dragStartY = 0;
    let dragStartScrollTop = 0;

    function getTrackHeight() {
        return track.offsetHeight;
    }

    function update() {
        const contentH = el.clientHeight;
        const scrollH = el.scrollHeight;

        if (scrollH <= contentH + 1) {
            track.style.display = 'none';
            return;
        }

        track.style.display = 'block';
        track.style.top = el.offsetTop + 'px';
        track.style.left = (el.offsetLeft + el.offsetWidth - TRACK_WIDTH) + 'px';

        const trackH = el.offsetHeight;
        track.style.height = trackH + 'px';

        const thumbH = Math.max(20, Math.round((contentH / scrollH) * trackH));
        const maxScroll = scrollH - contentH;
        const maxThumbTravel = Math.max(0, trackH - thumbH);

        const ratio = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
        const thumbTop = Math.round(ratio * maxThumbTravel);

        thumb.style.height = thumbH + 'px';
        thumb.style.top = thumbTop + 'px';
    }

    el.addEventListener('scroll', update, { passive: true });

    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(host);
    observers.set(el, ro);

    thumb.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        dragging = true;
        dragStartY = e.clientY;
        dragStartScrollTop = el.scrollTop;
        thumb.setPointerCapture?.(e.pointerId);
        e.preventDefault();
        e.stopPropagation();
    });

    thumb.addEventListener('pointermove', e => {
        if (!dragging) return;
        const contentH = el.clientHeight;
        const scrollH = el.scrollHeight;
        const trackH = getTrackHeight();
        const thumbH = Math.max(20, Math.round((contentH / scrollH) * trackH));
        const maxThumbTravel = Math.max(1, trackH - thumbH);
        const maxScroll = Math.max(1, scrollH - contentH);

        const dy = e.clientY - dragStartY;
        const scrollDelta = (dy / maxThumbTravel) * maxScroll;
        el.scrollTop = dragStartScrollTop + scrollDelta;
    });

    function endDrag(e) {
        if (!dragging) return;
        dragging = false;
        try { thumb.releasePointerCapture?.(e.pointerId); } catch {}
    }

    thumb.addEventListener('pointerup', endDrag);
    thumb.addEventListener('pointercancel', endDrag);

    track.addEventListener('pointerdown', e => {
        if (e.target === thumb) return;
        const rect = track.getBoundingClientRect();
        const clickY = e.clientY - rect.top;
        const contentH = el.clientHeight;
        const scrollH = el.scrollHeight;
        const trackH = getTrackHeight();
        const thumbH = Math.max(20, Math.round((contentH / scrollH) * trackH));
        const maxThumbTravel = Math.max(1, trackH - thumbH);
        const maxScroll = Math.max(1, scrollH - contentH);
        const targetTop = Math.max(0, Math.min(maxThumbTravel, clickY - thumbH / 2));
        el.scrollTo({ top: (targetTop / maxThumbTravel) * maxScroll, behavior: 'smooth' });
    });

    el._pixelScrollbar = { update, track, thumb };
    requestAnimationFrame(update);
}