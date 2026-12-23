import { escapeHtml } from '../shared/dom.js';
import { fetchProjects, getCachedProjects } from '../shared/portfolio-data.js';

function renderProjects(list, projects) {
    if (!projects || projects.length === 0) {
        list.innerHTML = '<p style="color:var(--text-dim); text-align:center; padding:20px;">No projects yet.</p>';
        return;
    }

    list.innerHTML = projects.map(p => `
        <a href="${escapeHtml(p.link || '#')}" target="_blank" rel="noopener noreferrer" class="project-card" style="text-decoration: none; color: inherit; display: block;">
            <h4>${escapeHtml(p.title)}</h4>
            <p>${escapeHtml(p.description)}</p>
            <div class="tech-tags">${(p.tech || []).map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}</div>
        </a>
    `).join('');
}

export default {
    id: 'projects',
    title: 'My Projects',
    icon: 'assets/svg/projects.svg',
    width: 500, height: 420, x: 140, y: 80,
    content() {
        return `
            <div class="projects-content">
                <div class="projects-loading">
                    <p style="font-size:16px;">Loading projects…</p>
                </div>
                <div class="projects-list"></div>
            </div>`;
    },
    async mount(root) {
        const loading = root.querySelector('.projects-loading');
        const list = root.querySelector('.projects-list');
        if (!list) return;

        const cached = getCachedProjects();
        if (cached !== null) {
            if (loading) loading.style.display = 'none';
            renderProjects(list, cached);
            void list.offsetWidth;
            list.classList.add('slide-up');
            return;
        }

        const projects = await fetchProjects();

        if (loading) {
            loading.classList.add('fade-out');
            loading.style.display = 'none';
        }

        if (projects === null) {
            list.innerHTML = '<p class="load-error">Failed to load. Close and reopen to retry.</p>';
            void list.offsetWidth;
            list.classList.add('slide-up');
            return;
        }

        renderProjects(list, projects);
        void list.offsetWidth;
        list.classList.add('slide-up');
    },
};