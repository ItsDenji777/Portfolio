import { maskStyle } from '../shared/dom.js';
import { toast } from '../shared/notifications.js';

export default {
    id: 'contact',
    title: 'Contact Me',
    icon: 'assets/svg/contact.svg',
    width: 420, height: 494, x: 100, y: 60,
    content() {
        return `
            <div class="contact-content">
                <h3 style="color:var(--text-main);">Get In Touch</h3>
                <input type="text" id="contact-name" placeholder="Your Name">
                <input type="email" id="contact-email" placeholder="Your Email">
                <textarea id="contact-message" rows="4" placeholder="Your Message..."></textarea>
                <div class="custom-send-btn" data-action="send-email" role="button" tabindex="0">
                    <span>Send Mail</span>
                </div>
                <div style="color:var(--text-dim); font-size:11px; text-align:center; margin-top:4px;">Or reach me on:</div>
                <div class="social-btns">
                    <a class="social-btn" href="https://github.com/ItsDenji777" target="_blank" rel="noopener noreferrer" aria-label="GitHub">
                        <div class="social-btn-icon" id="github" style="${maskStyle('assets/svg/socials/github.svg')}"></div>
                    </a>
                    <a class="social-btn" href="https://www.linkedin.com/in/kasraseydi/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                        <div class="social-btn-icon" id="linkedin" style="${maskStyle('assets/svg/socials/linkedin.svg')}"></div>
                    </a>
                    <a class="social-btn" href="https://x.com/DenjisWorkspace" target="_blank" rel="noopener noreferrer" aria-label="Twitter / X">
                        <div class="social-btn-icon" id="twitter" style="${maskStyle('assets/svg/socials/twitter.svg')}"></div>
                    </a>
                    <a class="social-btn" href="https://t.me/ItsDenji777" target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                        <div class="social-btn-icon" id="tg" style="${maskStyle('assets/svg/socials/telegram.svg')}"></div>
                    </a>
                    <a class="social-btn" href="https://instagram.com/its.denji777/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                        <div class="social-btn-icon" id="ig" style="${maskStyle('assets/svg/socials/instagram.svg')}"></div>
                    </a>
                </div>
                <p style="color:var(--overlay0); font-size:11px; text-align:center;">can't wait to work with you :)</p>
            </div>`;
    },
    mount(root) {
        const sendBtn = root.querySelector('[data-action="send-email"]');
        const send = () => {
            const name = root.querySelector('#contact-name')?.value || '';
            const email = root.querySelector('#contact-email')?.value || '';
            const message = root.querySelector('#contact-message')?.value || '';
            const subject = `Portfolio Contact from ${name}`;
            const body = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;
            window.location.href = `mailto:contact-me@kasra-seydi.ir?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
            toast('Opening your mail client…');
        };
        if (sendBtn) {
            sendBtn.addEventListener('click', send);
            sendBtn.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); send(); }
            });
        }
    },
};