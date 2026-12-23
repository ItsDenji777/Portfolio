import { loadDevlogData } from '../shared/devlog.js';

export default {
    id: 'devlog',
    title: 'DevLog',
    icon: 'assets/svg/devlog.svg',
    width: 480, height: 440, x: 160, y: 90,
    content() {
        return `
            <div class="devlog-content">
                <h3 style="color:var(--text-main);">Development Log</h3>
                <div class="devlog-loading">
                    <p style="font-size:16px;">Loading entries…</p>
                </div>
                <div class="devlog-timeline"></div>
            </div>`;
    },
    async mount(root) {
        await loadDevlogData(root);
    },
};