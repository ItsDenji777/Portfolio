const API_BASE = 'https://denjios-api.denjisworkspace.workers.dev';
const FETCH_TIMEOUT = 10000;
const RETRY_DELAYS = [500, 1500];

let projectsCache = null;
let techstackCache = null;

async function fetchJsonOnce(url, label) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`${label} API error: ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timeoutId);
    }
}

async function fetchJsonWithRetry(url, label) {
    let lastErr;
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
        try {
            return await fetchJsonOnce(url, label);
        } catch (err) {
            lastErr = err;
            if (attempt < RETRY_DELAYS.length) {
                await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt]));
            }
        }
    }
    console.error(`[portfolio] Failed to fetch ${label} after retries:`, lastErr);
    return null;
}

export async function fetchProjects() {
    if (projectsCache !== null) return projectsCache;
    const data = await fetchJsonWithRetry(`${API_BASE}/projects`, 'Projects');
    if (data === null) return null;
    projectsCache = Array.isArray(data) ? data : [];
    return projectsCache;
}

export function getCachedProjects() {
    return projectsCache;
}

export async function prefetchProjects() {
    if (projectsCache !== null) return projectsCache;
    const data = await fetchJsonWithRetry(`${API_BASE}/projects`, 'Projects');
    if (data !== null) projectsCache = Array.isArray(data) ? data : [];
    return projectsCache;
}

export async function fetchTechstack() {
    if (techstackCache !== null) return techstackCache;
    const data = await fetchJsonWithRetry(`${API_BASE}/techstack`, 'Tech Stack');
    if (data === null) return null;
    techstackCache = Array.isArray(data) ? data : [];
    return techstackCache;
}

export function getCachedTechstack() {
    return techstackCache;
}

export async function prefetchTechstack() {
    if (techstackCache !== null) return techstackCache;
    const data = await fetchJsonWithRetry(`${API_BASE}/techstack`, 'Tech Stack');
    if (data !== null) techstackCache = Array.isArray(data) ? data : [];
    return techstackCache;
}