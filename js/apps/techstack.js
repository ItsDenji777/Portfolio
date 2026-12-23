import { escapeHtml } from '../shared/dom.js';

export default {
    id: 'techstack',
    title: 'Tech Stack',
    icon: 'assets/svg/techstack.svg',
    width: 597, height: 507, x: 200, y: 100,
    content(ctx) {
        const techs = ctx.appData.techstack;
        return `<div class="techstack-content">
            <h3 style="color:var(--text-main);">Technologies I Use</h3>
            <p style="color:var(--text-dim); font-size:12px; margin-bottom:12px;">A curated list of tools and frameworks I work with daily.</p>
            <div class="tech-grid">${techs.map(t => {
                const isLearning = t.Learning;
                const percentage = t.learntpercentage !== undefined ? t.learntpercentage : null;
                return `
                <div class="tech-card ${isLearning ? 'learning' : ''}">
                    ${isLearning ? `<div class="learning-badge">Learning</div>` : ''}
                    <div class="tech-icon-wrapper">
                        ${isLearning ? `
                            <div class="tech-icon-base" style="mask-image: url('assets/svg/tech/${escapeHtml(t.icon)}'); -webkit-mask-image: url('assets/svg/tech/${escapeHtml(t.icon)}');"></div>
                            ${percentage !== null ? `
                                <div class="tech-icon-fill" style="height: ${percentage}%;">
                                    <img src="assets/svg/tech/${escapeHtml(t.icon)}" alt="${escapeHtml(t.name)}">
                                </div>
                            ` : ''}
                        ` : `
                            <img src="assets/svg/tech/${escapeHtml(t.icon)}" alt="${escapeHtml(t.name)}" class="tech-icon-img">
                        `}
                    </div>
                    <div class="tech-name">${escapeHtml(t.name)}</div>
                    ${percentage !== null ? `<div class="tech-percentage">${percentage}%</div>` : ''}
                </div>`;
            }).join('')}</div>
        </div>`;
    },
};