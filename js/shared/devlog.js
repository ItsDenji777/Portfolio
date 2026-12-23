import { escapeHtml } from './dom.js';

const DEVLOG_API_URL = 'https://devlog-api.denjisworkspace.workers.dev/devlogs';
let devlogCache = null;

async function fetchDevlogEntries() {
    try {
        const response = await fetch(DEVLOG_API_URL);
        if (!response.ok) throw new Error(`DevLog API error: ${response.status}`);
        const entries = await response.json();
        return Array.isArray(entries) ? entries : [];
    } catch (err) {
        console.error('Failed to fetch DevLog:', err);
        return [];
    }
}

export async function loadDevlogData(root) {
    const timeline = root.querySelector('.devlog-timeline');
    const loading = root.querySelector('.devlog-loading');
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