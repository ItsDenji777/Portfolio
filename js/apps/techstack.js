import { escapeHtml } from '../shared/dom.js';
import { fetchTechstack, getCachedTechstack } from '../shared/portfolio-data.js';
import { preloadTechIcons } from '../shared/preload.js';

function renderTechstack(grid, techs) {
    if (!techs || techs.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-dim); text-align:center; padding:20px; grid-column: 1 / -1;">No technologies listed yet.</p>';
        return;
    }

    grid.innerHTML = techs.map(t => {
        const isLearning = t.Learning;
        const percentage = t.learntpercentage !== undefined && t.learntpercentage !== null ? t.learntpercentage : null;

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
    }).join('');
}

export default {
    id: 'techstack',
    title: 'Tech Stack',
    icon: 'assets/svg/techstack.svg',
    width: 597, height: 507, x: 200, y: 100,
    content() {
        return `
            <div class="techstack-content">
                <h3 style="color:var(--text-main);">Technologies I Use</h3>
                <p style="color:var(--text-dim); font-size:12px; margin-bottom:12px;">A curated list of tools and frameworks I work with daily.</p>
                <div class="techstack-loading">
                    <p style="font-size:16px;">Loading tech stack…</p>
                </div>
                <div class="tech-grid"></div>
            </div>`;
    },
    async mount(root) {
        const loading = root.querySelector('.techstack-loading');
        const grid = root.querySelector('.tech-grid');
        if (!grid) return;

        const cached = getCachedTechstack();
        if (cached !== null) {
            // Wait for all icons to finish loading/decoding before showing
            await preloadTechIcons(cached);
            if (loading) loading.style.display = 'none';
            renderTechstack(grid, cached);
            void grid.offsetWidth;
            grid.classList.add('slide-up');
            return;
        }

        const techs = await fetchTechstack();

        if (techs === null) {
            if (loading) {
                loading.classList.add('fade-out');
                loading.style.display = 'none';
            }
            grid.innerHTML = '<p class="load-error">Failed to load. Close and reopen to retry.</p>';
            void grid.offsetWidth;
            grid.classList.add('slide-up');
            return;
        }

        // Wait for icons to finish loading/decoding before showing
        await preloadTechIcons(techs);

        if (loading) {
            loading.classList.add('fade-out');
            loading.style.display = 'none';
        }

        renderTechstack(grid, techs);
        void grid.offsetWidth;
        grid.classList.add('slide-up');
    },
};