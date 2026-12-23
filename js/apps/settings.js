import { getSettings, setSetting } from '../core/state.js';

export default {
    id: 'settings',
    title: 'Settings',
    icon: 'assets/svg/settings.svg',
    width: 420, height: 460, x: 300, y: 110,
    content() {
        const s = getSettings();
        return `
            <div class="settings-content">
                <h3 style="color:var(--text-main);">System Settings</h3>

                <div class="settings-group">
                    <div class="settings-label">Appearance</div>
                    <div class="settings-row">
                        <span>Theme</span>
                        <div class="settings-options" data-setting="theme">
                            <button class="settings-opt" data-value="dark">Dark</button>
                            <button class="settings-opt" data-value="light">Light</button>
                        </div>
                    </div>
                </div>

                <div class="settings-group">
                    <div class="settings-label">Wallpaper</div>
                    <div class="settings-wallpapers" data-setting="wallpaper">
                        <button class="wallpaper-opt" data-value="default"><span class="wp-preview wp-default"></span>Default</button>
                        <button class="wallpaper-opt" data-value="second"><span class="wp-preview wp-second"></span>Wallpaper 2</button>
                        <button class="wallpaper-opt" data-value="third"><span class="wp-preview wp-third"></span>Wallpaper 3</button>
                    </div>
                </div>

                <div class="settings-group">
                    <div class="settings-label">Effects</div>
                    <div class="settings-row">
                        <span>Seasonal Snow</span>
                        <button class="settings-toggle" data-setting="seasonal" role="switch" aria-checked="${s.seasonal}">
                            <span class="toggle-track"><span class="toggle-thumb"></span></span>
                        </button>
                    </div>
                    <p class="settings-hint">Only active Dec 20 – Dec 31.</p>
                </div>
            </div>`;
    },
    mount(root) {
        syncUI(root);

        root.querySelectorAll('.settings-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                setSetting('theme', btn.dataset.value);
                syncUI(root);
            });
        });

        root.querySelectorAll('.wallpaper-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                setSetting('wallpaper', btn.dataset.value);
                syncUI(root);
            });
        });

        const toggle = root.querySelector('.settings-toggle');
        if (toggle) {
            toggle.addEventListener('click', () => {
                const current = getSettings().seasonal;
                setSetting('seasonal', !current);
                syncUI(root);
            });
        }
    },
};

function syncUI(root) {
    const s = getSettings();

    root.querySelectorAll('.settings-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === s.theme);
    });
    root.querySelectorAll('.wallpaper-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === s.wallpaper);
    });
    const toggle = root.querySelector('.settings-toggle');
    if (toggle) {
        toggle.setAttribute('aria-checked', String(s.seasonal));
        toggle.classList.toggle('on', s.seasonal);
    }
}