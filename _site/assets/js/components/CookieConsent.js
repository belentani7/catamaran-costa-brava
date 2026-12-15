/* ==========================================================================
   Catamaran Costa Brava — Cookie Consent Component
   GDPR/ePrivacy compliant, granular categories, remembers choices
   ========================================================================== */

class CookieConsent {
  constructor(options = {}) {
    this.cookieName = options.cookieName || 'catamaran_consent';
    this.categories = options.categories || [
      { id: 'necessary', name: 'Necessary', required: true, description: 'Required for basic site functionality' },
      { id: 'analytics', name: 'Analytics', required: false, description: 'Help us understand how visitors interact with the site' },
      { id: 'marketing', name: 'Marketing', required: false, description: 'Used to deliver personalized advertisements' },
    ];
    this.translations = options.translations || {};
    this.currentLang = options.currentLang || 'es';
    this.gaMeasurementId = options.gaMeasurementId || null;
    this.fbPixelId = options.fbPixelId || null;
    this.consent = this.getConsent();

    this.init();
  }

  init() {
    // Don't show if already consented
    if (this.consent && this.consent.timestamp) {
      this.applyConsent(this.consent);
      return;
    }

    this.render();
    this.bindEvents();
  }

  getConsent() {
    try {
      const stored = localStorage.getItem(this.cookieName);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }

  saveConsent(consent) {
    const data = {
      ...consent,
      timestamp: new Date().toISOString(),
      version: '1.0',
    };
    this.consent = data;
    try {
      localStorage.setItem(this.cookieName, JSON.stringify(data));
    } catch {
      console.warn('[CookieConsent] Preferences apply to this visit; persistent storage is unavailable.');
    }
  }

  applyConsent(consent) {
    // Load analytics if accepted
    if (consent.categories?.analytics) {
      this.loadAnalytics();
    }

    // Load marketing if accepted
    if (consent.categories?.marketing) {
      this.loadMarketing();
    }

    // Dispatch event for other components
    document.dispatchEvent(new CustomEvent('cookieconsent:change', { detail: consent }));
  }

  loadAnalytics() {
    // Google Analytics / Matomo / etc.
    if (window.gtag) return; // Already loaded
    if (!this.gaMeasurementId) return; // Not configured

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', this.gaMeasurementId, { anonymize_ip: true });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${this.gaMeasurementId}`;
    document.head.appendChild(script);
  }

  loadMarketing() {
    // Facebook Pixel, Google Ads, etc.
    if (window.fbq) return;
    if (!this.fbPixelId) return; // Not configured

    window.fbq = function fbq() {
      window.fbq.callMethod
        ? window.fbq.callMethod.apply(window.fbq, arguments)
        : window.fbq.queue.push(arguments);
    };
    window.fbq.queue = [];

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
    window.fbq('init', this.fbPixelId);
    window.fbq('track', 'PageView');
  }

  render() {
    const t = this.translations[this.currentLang]?.cookieConsent || {};

    const banner = document.createElement('div');
    banner.id = 'cookie-consent';
    banner.className = 'cookie-consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-labelledby', 'cookie-title');
    banner.setAttribute('aria-describedby', 'cookie-desc');
    banner.innerHTML = `
      <div class="cookie-consent__content">
        <div class="cookie-consent__main">
          <h3 id="cookie-title" class="cookie-consent__title">${t.title || 'We value your privacy'}</h3>
          <p id="cookie-desc" class="cookie-consent__description">${t.description || 'We use cookies to enhance your experience, analyze traffic, and personalize content.'}</p>
        </div>

        <details class="cookie-consent__categories" open>
          <summary class="cookie-consent__summary">${t.managePreferences || 'Manage preferences'}</summary>
          <div class="cookie-consent__categories-list">
            ${this.categories.map(cat => `
              <label class="cookie-consent__category">
                <input type="checkbox"
                  name="cookie-${cat.id}"
                  value="${cat.id}"
                  ${cat.required ? 'checked disabled' : ''}
                  aria-describedby="cookie-desc-${cat.id}">
                <div class="cookie-consent__category-info">
                  <span class="cookie-consent__category-name">${cat.name}</span>
                  <span class="cookie-consent__category-desc" id="cookie-desc-${cat.id}">${cat.description}</span>
                </div>
                ${cat.required ? '<span class="cookie-consent__required" aria-hidden="true">' + (t.required || 'Required') + '</span>' : ''}
              </label>
            `).join('')}
          </div>
        </div>

        <div class="cookie-consent__actions">
          <button type="button" class="btn btn-secondary cookie-consent__reject" data-action="reject">
            ${t.rejectAll || 'Reject all'}
          </button>
          <button type="button" class="btn btn-primary cookie-consent__accept" data-action="accept">
            ${t.acceptAll || 'Accept all'}
          </button>
          <button type="button" class="btn btn-outline cookie-consent__save" data-action="save">
            ${t.savePreferences || 'Save preferences'}
          </button>
        </div>

        <p class="cookie-consent__policy">
          <a href="/privacy" target="_blank" rel="noopener noreferrer">${t.privacyPolicy || 'Privacy Policy'}</a>
          ${t.cookiePolicy ? ` · <a href="/cookies" target="_blank" rel="noopener noreferrer">${t.cookiePolicy}</a>` : ''}
        </p>
      </div>
    `;

    document.body.appendChild(banner);

    // Animate in
    requestAnimationFrame(() => {
      banner.classList.add('cookie-consent--visible');
    });
  }

  bindEvents() {
    const banner = document.getElementById('cookie-consent');
    if (!banner) return;

    banner.addEventListener('click', (e) => {
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (!action) return;

      switch (action) {
      case 'accept':
        this.acceptAll();
        break;
      case 'reject':
        this.rejectAll();
        break;
      case 'save':
        this.savePreferences();
        break;
      }
    });

    // Keyboard: Escape to close (save preferences)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && banner.classList.contains('cookie-consent--visible')) {
        this.savePreferences();
      }
    });
  }

  getPreferences() {
    const banner = document.getElementById('cookie-consent');
    if (!banner) return {};

    const prefs = { necessary: true };
    this.categories.forEach(cat => {
      if (!cat.required) {
        const checkbox = banner.querySelector(`input[name="cookie-${cat.id}"]`);
        prefs[cat.id] = checkbox?.checked || false;
      }
    });
    return prefs;
  }

  acceptAll() {
    const consent = { categories: {} };
    this.categories.forEach(cat => { consent.categories[cat.id] = true; });
    this.saveConsent(consent);
    this.applyConsent(consent);
    this.hide();
  }

  rejectAll() {
    const consent = { categories: { necessary: true } };
    this.categories.forEach(cat => { if (!cat.required) consent.categories[cat.id] = false; });
    this.saveConsent(consent);
    this.applyConsent(consent);
    this.hide();
  }

  savePreferences() {
    const categories = this.getPreferences();
    const consent = { categories };
    this.saveConsent(consent);
    this.applyConsent(consent);
    this.hide();
  }

  hide() {
    const banner = document.getElementById('cookie-consent');
    if (!banner) return;

    banner.classList.remove('cookie-consent--visible');
    banner.addEventListener('transitionend', () => banner.remove(), { once: true });
  }

  updateLanguage(lang) {
    this.currentLang = lang;
    // Re-render would be needed for full language change
  }

  // Public API
  static getConsent() {
    return new CookieConsent().getConsent();
  }

  static hasConsent(category) {
    const consent = this.getConsent();
    return consent?.categories?.[category] === true;
  }
}

// Auto-initialize (fallback if not initialized via main.js)
document.addEventListener('DOMContentLoaded', () => {
  if (window.Catamaran) return; // The application owns initialization, including pending translations.
  if (!window.CookieConsentInstance) {
    window.CookieConsentInstance = new CookieConsent({
      translations: {},
      currentLang: document.documentElement.lang || 'es',
    });
  }
});

export { CookieConsent };