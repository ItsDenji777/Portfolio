const CONTRIB_API_URL = 'https://github-contributions-api.jogruber.de/v4/ItsDenji777?y=last';
let contribCache = null;
let contribTooltipEl = null;
let contribPinnedCell = null;

export async function fetchContributions() {
    if (contribCache !== null) return contribCache;
    const response = await fetch(CONTRIB_API_URL);
    if (!response.ok) throw new Error(`Contributions API error: ${response.status}`);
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

const CONTRIB_DAYS = 182;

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
            const label = dateObj.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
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
            ${[0, 1, 2, 3, 4].map(l => `<div class="contrib-legend-cell" data-level="${l}"></div>`).join('')}
        </div>
        <span>More</span>
    `;

    container.innerHTML = '';
    container.appendChild(months);
    container.appendChild(grid);
    container.appendChild(legend);

    bindContribTooltip(container);
}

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

export function hideContribTooltip() {
    if (contribTooltipEl) contribTooltipEl.classList.remove('visible');
    if (contribPinnedCell) {
        contribPinnedCell.classList.remove('contrib-active');
        contribPinnedCell = null;
    }
}

function findNearestContribCell(graphEl, x, y, maxDist = 14) {
    const cells = graphEl.querySelectorAll('.contrib-cell:not(.contrib-empty)');
    let best = null, bestD2 = maxDist * maxDist;
    for (const cell of cells) {
        const r = cell.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2);
        const dy = y - (r.top + r.height / 2);
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = cell; }
    }
    return best;
}

function bindContribTooltip(container) {
    if (container.dataset.contribTooltipBound === '1') return;
    container.dataset.contribTooltipBound = '1';

    const isMobile = window.matchMedia('(pointer: coarse) and (hover: none)').matches;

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

export async function loadContribData(root) {
    const graphEl = root.querySelector('.contrib-graph');
    const countEl = root.querySelector('.contrib-count');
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