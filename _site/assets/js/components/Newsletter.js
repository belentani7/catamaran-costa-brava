/* ==========================================================================
   Catamaran Costa Brava — Newsletter Signup Component
   Progressive enhancement with validation, honeypot, toast notifications
   ========================================================================== */

class Newsletter {
  constructor(form, translations, currentLang) {
    this.form = form;
    this.translations = translations;
    this.currentLang = currentLang;
    this.isSubmitting = false;

    this.init();
  }

  init() {
    if (!this.form) return;

    this.bindEvents();
    this.updateLanguage(this.currentLang);
  }

  bindEvents() {
    this.form.addEventListener('submit', (e) => this.handleSubmit(e));

    // Real-time validation
    const emailInput = this.form.querySelector('input[type="email"]');
    if (emailInput) {
      emailInput.addEventListener('blur', () => this.validateEmail(emailInput));
      emailInput.addEventListener('input', () => this.clearError(emailInput));
    }

    // Honeypot - hide with CSS, not display:none (bots check that)
    const honeypot = this.form.querySelector('[name="website"]');
    if (honeypot) {
      honeypot.style.position = 'absolute';
      honeypot.style.left = '-9999px';
      honeypot.style.opacity = '0';
      honeypot.setAttribute('tabindex', '-1');
      honeypot.setAttribute('autocomplete', 'off');
    }
  }

  validateEmail(input) {
    const email = input.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isValid = emailRegex.test(email);

    if (!isValid && email) {
      this.showError(input, this.translations[this.currentLang]?.newsletter?.invalidEmail || 'Please enter a valid email');
      return false;
    }
    this.clearError(input);
    return true;
  }

  showError(input, message) {
    this.clearError(input);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', `${input.id}-error`);

    const error = document.createElement('p');
    error.id = `${input.id}-error`;
    error.className = 'form-error';
    error.textContent = message;
    input.parentNode.appendChild(error);
  }

  clearError(input) {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    const error = document.getElementById(`${input.id}-error`);
    if (error) error.remove();
  }

  async handleSubmit(e) {
    e.preventDefault();

    if (this.isSubmitting) return;

    const emailInput = this.form.querySelector('input[type="email"]');
    const honeypot = this.form.querySelector('[name="website"]');

    // Honeypot check
    if (honeypot && honeypot.value) {
      // Bot detected - silently succeed but don't submit
      this.showToast('success', this.translations[this.currentLang]?.newsletter?.thanks || 'Thanks for subscribing!');
      this.form.reset();
      return;
    }

    // Validate
    if (!this.validateEmail(emailInput)) {
      emailInput.focus();
      return;
    }

    const t = this.translations[this.currentLang]?.newsletter || {};
    const endpoint = this.form.dataset.endpoint;
    if (!endpoint) {
      this.showToast('error', t.unavailable || 'Newsletter signup is not connected yet. Please contact us directly.');
      return;
    }

    this.isSubmitting = true;
    this.setLoadingState(true);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: emailInput.value.trim() }),
      });
      if (!response.ok) throw new Error('Newsletter service rejected the request');
      this.showToast('success', this.translations[this.currentLang]?.newsletter?.thanks || 'Thanks for subscribing!');
      this.form.reset();
    } catch (error) {
      console.warn('[Newsletter] Submission failed:', error);
      this.showToast('error', t.error || 'We could not submit your request. Please try again later.');
    } finally {
      this.isSubmitting = false;
      this.setLoadingState(false);
    }
  }

  setLoadingState(loading) {
    const submitBtn = this.form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = loading;
      submitBtn.textContent = loading
        ? this.translations[this.currentLang]?.newsletter?.subscribing || 'Subscribing...'
        : this.translations[this.currentLang]?.newsletter?.subscribe || 'Subscribe';
    }
  }

  showToast(type, message) {
    // Remove existing toasts
    const existing = document.querySelector('.newsletter-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `newsletter-toast toast-${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = `
      <span class="toast-icon" aria-hidden="true">
        ${type === 'success'
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
}
      </span>
      <span class="toast-message">${message}</span>
      <button class="toast-close" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;

    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
    document.body.appendChild(toast);

    // Auto-remove after 5 seconds
    setTimeout(() => toast.remove(), 5000);
  }

  updateLanguage(lang) {
    this.currentLang = lang;
    // Update form labels/placeholders
    const t = this.translations[lang]?.newsletter;
    if (!t) return;

    const emailInput = this.form.querySelector('input[type="email"]');
    if (emailInput) {
      emailInput.placeholder = t.placeholder || 'Enter your email';
    }

    const submitBtn = this.form.querySelector('button[type="submit"]');
    if (submitBtn && !this.isSubmitting) {
      submitBtn.textContent = t.subscribe || 'Subscribe';
    }
  }

  destroy() {
    this.form.removeEventListener('submit', this.handleSubmit);
  }
}

// Auto-initialize (fallback if not initialized via main.js)
document.addEventListener('DOMContentLoaded', () => {
  if (window.Catamaran) return; // The application owns initialization, including pending translations.

  const forms = document.querySelectorAll('[data-newsletter]');
  forms.forEach(form => {
    const lang = document.documentElement.lang || 'es';
    window.NewsletterInstances = window.NewsletterInstances || [];
    window.NewsletterInstances.push(new Newsletter(form, {}, lang));
  });
});

export { Newsletter };