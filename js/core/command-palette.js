import { getAllApps, getAppTitle } from './registry.js';
import { refreshPixelScrollbar } from '../shared/pixel-scrollbar.js';

let paletteEl = null;
let inputEl = null;
let listEl = null;
let actions = [];
let filtered = [];
let activeIndex = 0;
let isOpen = false;

export function openCommandPalette() {
    if (isOpen) return;
    ensurePalette();
    isOpen = true;
    paletteEl.classList.add('open');
    inputEl.value = '';
    buildActions();
    renderResults('');
    inputEl.focus();
}

export function closeCommandPalette() {
    if (!isOpen) return;
    isOpen = false;
    paletteEl.classList.remove('open');
}

export function toggleCommandPalette() {
    if (isOpen) closeCommandPalette();
    else openCommandPalette();
}

export function isCommandPaletteOpen() {
    return isOpen;
}

/* internals */

function ensurePalette() {
    if (paletteEl) return;

    paletteEl = document.createElement('div');
    paletteEl.id = 'command-palette';
    paletteEl.setAttribute('role', 'dialog');
    paletteEl.setAttribute('aria-label', 'Command Palette');
    paletteEl.innerHTML = `
        <div class="cp-box">
            <div class="cp-input-wrap">
                <div class="cp-search-icon"></div>
                <input id="cp-input" type="text" placeholder="Search apps, actions…" autocomplete="off" spellcheck="false">
                <span class="cp-kbd">ESC</span>
            </div>
            <div class="cp-list" id="cp-list" role="listbox"></div>
            <div class="cp-footer">
                <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
                <span><kbd>Enter</kbd> open</span>
                <span><kbd>Esc</kbd> close</span>
            </div>
        </div>
    `;
    document.body.appendChild(paletteEl);
    requestAnimationFrame(() => refreshPixelScrollbar(listEl));

    inputEl = paletteEl.querySelector('#cp-input');
    listEl = paletteEl.querySelector('#cp-list');

    inputEl.addEventListener('input', () => renderResults(inputEl.value));

    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
            renderResults(inputEl.value, false);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeIndex = Math.max(activeIndex - 1, 0);
            renderResults(inputEl.value, false);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filtered[activeIndex]) {
                const action = filtered[activeIndex];
                closeCommandPalette();
                action.run();
            }
        }
    });

    paletteEl.addEventListener('mousedown', (e) => {
        if (e.target === paletteEl) closeCommandPalette();
    });

    listEl.addEventListener('click', (e) => {
        const item = e.target.closest('.cp-item');
        if (!item) return;
        const idx = Number(item.dataset.index);
        if (filtered[idx]) {
            const action = filtered[idx];
            closeCommandPalette();
            action.run();
        }
    });
}

function buildActions() {
    const isMobile = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
    const appActions = getAllApps().map(def => ({
        id: `app:${def.id}`,
        title: getAppTitle(def, isMobile),
        subtitle: 'Open application',
        icon: def.icon,
        keywords: `${def.id} ${def.title} ${def.mobileTitle || ''}`,
        run: () => {
            // The palette is opened from main.js, which injects openApp
            if (window.__denjiOpenApp) window.__denjiOpenApp(def.id);
        },
    }));

    actions = [...appActions];
}

function fuzzyMatch(query, text) {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    if (!q) return true;
    if (t.includes(q)) return true;
    let qi = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
        if (t[i] === q[qi]) qi++;
    }
    return qi === q.length;
}

function renderResults(query, resetIndex = true) {
    if (resetIndex) activeIndex = 0;
    const q = query.trim();
    filtered = actions.filter(a => fuzzyMatch(q, `${a.title} ${a.keywords || ''} ${a.subtitle || ''}`));

    if (filtered.length === 0) {
        listEl.innerHTML = `<div class="cp-empty">No matches for "${q}"</div>`;
        refreshPixelScrollbar(listEl);
        return;
    }

    activeIndex = Math.max(0, Math.min(activeIndex, filtered.length - 1));

    listEl.innerHTML = filtered.map((a, i) => `
        <div class="cp-item ${i === activeIndex ? 'active' : ''}" data-index="${i}" role="option">
            <div class="cp-item-icon" style="mask-image: url('${a.icon}'); -webkit-mask-image: url('${a.icon}');"></div>
            <div class="cp-item-text">
                <div class="cp-item-title">${a.title}</div>
                <div class="cp-item-subtitle">${a.subtitle || ''}</div>
            </div>
        </div>
    `).join('');

    const active = listEl.querySelector('.cp-item.active');
    if (active) active.scrollIntoView({ block: 'nearest' });

    refreshPixelScrollbar(listEl);
}