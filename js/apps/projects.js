import { escapeHtml } from '../shared/dom.js';

export default {
    id: 'projects',
    title: 'My Projects',
    icon: 'assets/svg/projects.svg',
    width: 500, height: 420, x: 140, y: 80,
    content(ctx) {
        const projects = ctx.appData.projects;
        return `<div class="projects-content">${projects.map(p => `
            <a href="${escapeHtml(p.link || '#')}" target="_blank" rel="noopener noreferrer" class="project-card" style="text-decoration: none; color: inherit; display: block;">
                <h4>${escapeHtml(p.title)}</h4>
                <p>${escapeHtml(p.description)}</p>
                <div class="tech-tags">${p.tech.map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}</div>
            </a>
        `).join('')}</div>`;
    },
};