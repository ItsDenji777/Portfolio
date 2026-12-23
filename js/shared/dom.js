export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function maskStyle(iconPath) {
    return `mask-image: url('${iconPath}'); -webkit-mask-image: url('${iconPath}');`;
}