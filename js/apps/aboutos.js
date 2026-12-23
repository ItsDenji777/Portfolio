export default {
    id: 'aboutos',
    title: 'About This OS',
    mobileTitle: 'Phone Info',
    icon: 'assets/svg/aboutos.svg',
    width: 360, height: 360, x: 250, y: 120,
    content(ctx) {
        const resolveValue = (val) => {
            if (typeof val === 'string' && val.startsWith('static:')) return val.slice(7);
            switch (val) {
                case 'browser': return navigator.appName || 'Unknown';
                case 'platform': return navigator.platform || 'Unknown';
                case 'language': return navigator.language || 'en';
                case 'online': return navigator.onLine ? 'Yes' : 'No';
                case 'resolution': return window.screen.width + 'x' + window.screen.height;
                default: return val;
            }
        };

        const useMobile = ctx.isMobile && ctx.appData.aboutosMobile;
        const data = useMobile ? ctx.appData.aboutosMobile : (ctx.appData.aboutos || {});

        const systemInfo = data.systemInfo || [];
        const rows = systemInfo.length > 0
            ? systemInfo.map(row => `
                <div class="system-row">
                    <span>${row.label || ''}</span>
                    <span>${resolveValue(row.value)}</span>
                </div>
            `).join('')
            : `<div class="system-row" style="color:var(--red);">⚠️ No system information loaded</div>`;

        if (useMobile) {
            return `
                <div class="aboutos-content aboutos-mobile">
                    <h3>${data.osName || 'DenjiOS'} <span class="aboutos-edition">${data.edition || 'Touch'}</span> ${data.version || '1.0'}</h3>
                    <p class="aboutos-desc">${data.description || '...'}</p>
                    <div class="system-info">${rows}</div>
                    <p class="aboutos-footer">${data.footer || ''}</p>
                </div>`;
        }

        return `
            <div class="aboutos-content">
                <h3>${data.title || 'DenjiOS'} ${data.version || ''}</h3>
                <p>${data.description || '...'}</p>
                <div class="system-info">${rows}</div>
                <p style="margin-top:12px; font-size:11px;">${data.footer || ''}</p>
            </div>`;
    },
};