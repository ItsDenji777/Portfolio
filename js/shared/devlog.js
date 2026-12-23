const DEVLOG_API_URL = 'https://denjios-api.denjisworkspace.workers.dev/devlogs';
const FETCH_TIMEOUT = 10000;
const RETRY_DELAYS = [500, 1500];

let devlogCache = null;

async function fetchDevlogOnce() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    try {
        const response = await fetch(DEVLOG_API_URL, { signal: controller.signal });
        if (!response.ok) throw new Error(`DevLog API error: ${response.status}`);
        const entries = await response.json();
        return Array.isArray(entries) ? entries : [];
    } finally {
        clearTimeout(timeoutId);
    }
}

async function fetchDevlogEntries() {
    let lastErr;
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
        try {
            return await fetchDevlogOnce();
        } catch (err) {
            lastErr = err;
            if (attempt < RETRY_DELAYS.length) {
                await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt]));
            }
        }
    }
    console.error('[devlog] Failed to fetch after retries:', lastErr);
    return null;
}

export async function prefetchDevlog() {
    if (devlogCache !== null) return devlogCache;
    const entries = await fetchDevlogEntries();
    if (entries !== null) devlogCache = entries;
    return devlogCache;
}

function renderEntries(timeline, entries) {
    if (entries.length === 0) {
        timeline.innerHTML = '<p style="color:var(--text-dim); text-align:center;">No entries yet.</p>';
        return;
    }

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

export async function loadDevlogData(root) {
    const timeline = root.querySelector('.devlog-timeline');
    const loading = root.querySelector('.devlog-loading');
    if (!timeline) return;

    if (devlogCache !== null) {
        if (loading) loading.style.display = 'none';
        renderEntries(timeline, devlogCache);
        void timeline.offsetWidth;
        timeline.classList.add('slide-up');
        return;
    }

    const entries = await fetchDevlogEntries();

    if (loading) {
        loading.classList.add('fade-out');
        loading.style.display = 'none';
    }

    if (entries === null) {
        timeline.innerHTML = '<p class="load-error">Failed to load. Close and reopen to retry.</p>';
        void timeline.offsetWidth;
        timeline.classList.add('slide-up');
        return;
    }

    devlogCache = entries;
    renderEntries(timeline, entries);
    void timeline.offsetWidth;
    timeline.classList.add('slide-up');
}