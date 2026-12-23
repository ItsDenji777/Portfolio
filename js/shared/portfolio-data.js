const API_BASE = 'https://denjios-api.denjisworkspace.workers.dev';

let projectsCache = null;
let techstackCache = null;

async function fetchJson(url, label) {
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${label} API error: ${res.status}`);
        return await res.json();
    } catch (err) {
        console.error(`Failed to fetch ${label}:`, err);
        return null;
    }
}

export async function fetchProjects() {
    if (projectsCache !== null) return projectsCache;
    const data = await fetchJson(`${API_BASE}/projects`, 'Projects');
    projectsCache = Array.isArray(data) ? data : [];
    return projectsCache;
}

export function getCachedProjects() {
    return projectsCache;
}

export async function fetchTechstack() {
    if (techstackCache !== null) return techstackCache;
    const data = await fetchJson(`${API_BASE}/techstack`, 'Tech Stack');
    techstackCache = Array.isArray(data) ? data : [];
    return techstackCache;
}

export function getCachedTechstack() {
    return techstackCache;
}