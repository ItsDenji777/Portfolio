import { escapeHtml } from '../shared/dom.js';
import { loadContribData, hideContribTooltip } from '../shared/contrib.js';

export default {
    id: 'about',
    title: 'About Me',
    icon: 'assets/svg/about.svg',
    width: 470, height: 500, x: 80, y: 50,
    content(ctx) {
        const data = ctx.appData.about;
        return `
            <div class="about-content">
                <div class="about-avatar">
                    <img src="${escapeHtml(data.avatarIcon)}" alt="Avatar" style="width:100%; height:100%; object-fit: cover;">
                </div>
                <h2>Hello, I'm ${escapeHtml(data.name)}</h2>
                <p style="color:var(--text-dim);line-height:1.6;max-width:320px;">${escapeHtml(data.bio)}</p>
                <div class="skills">
                    ${data.skills.map(skill => `<span class="skill-tag">${escapeHtml(skill)}</span>`).join('')}
                </div>
                <div class="contrib-section">
                    <div class="contrib-header"><span class="contrib-count">…</span> Contributions in the last 6 months:</div>
                    <div class="contrib-graph"><div class="contrib-loading">Loading…</div></div>
                </div>
            </div>`;
    },
    mount(root) {
        loadContribData(root);
    },
    onClose() {
        hideContribTooltip();
    },
};