/* ==========================================================================
   Catamaran Costa Brava — Main Application Entry Point
   Modular architecture with component registry, state management, i18n
   ========================================================================== */

// Dynamic imports for code-splitting (components loaded on demand)
const ComponentImports = {
  Testimonials: () => import('./components/Testimonials.js').then(m => m.Testimonials),
  Newsletter: () => import('./components/Newsletter.js').then(m => m.Newsletter),
  CookieConsent: () => import('./components/CookieConsent.js').then(m => m.CookieConsent),
  Crew: () => import('./components/Crew.js').then(m => m.Crew),
  Catamaran3D: () => import('./components/Catamaran3D.js').then(m => m.Catamaran3D),
  FareHarbor: () => import('./components/FareHarbor.js').then(m => m.FareHarbor),
};

(() => {
  'use strict';

  // ---------- Helpers ----------
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

  // ---------- Application State ----------
  const AppState = {
    currentLang: document.documentElement.lang || 'es',
    translations: {},
    components: new Map(),
    initialized: false,
  };

  // ---------- Load Translations ----------
  async function loadTranslations() {
    // Try production path first (Eleventy copies locales to assets/locales)
    // Fallback to development path
    const paths = [
      `/assets/locales/${AppState.currentLang}.json`,
      `/src/locales/${AppState.currentLang}.json`,
    ];

    for (const url of paths) {
      try {
        const response = await fetch(url);
        if (response.ok) {
          AppState.translations[AppState.currentLang] = await response.json();
          return;
        }
      } catch (error) {
        // Try next path
      }
    }
    console.warn('[Catamaran] Failed to load translations for:', AppState.currentLang);
  }

  // ---------- Component Registry ----------
  const ComponentRegistry = {
    register(name, instance) {
      AppState.components.set(name, instance);
    },

    get(name) {
      return AppState.components.get(name);
    },

    notifyLanguageChange(lang) {
      for (const [, component] of AppState.components) {
        if (typeof component.updateLanguage === 'function') {
          component.updateLanguage(lang);
        }
      }
    },

    notifyBrandChange(brand) {
      for (const [, component] of AppState.components) {
        if (typeof component.onBrandChange === 'function') {
          component.onBrandChange(brand);
        }
      }
    },

    destroyAll() {
      for (const [, component] of AppState.components) {
        if (typeof component.destroy === 'function') {
          component.destroy();
        }
      }
      AppState.components.clear();
    },
  };

  // ---------- Core Initializers ----------
  function initMobileNav() {
    const toggle = $('#menu');
    const nav = $('#navlinks');

    if (!toggle || !nav) return;

    const header = toggle.closest('.header');
    if (header && 'ResizeObserver' in window) {
      const resize = new ResizeObserver(() => {
        document.documentElement.style.setProperty(
          '--header-offset', Math.ceil(header.getBoundingClientRect().height) + 'px'
        );
      });
      resize.observe(header);
    }

    function setOpen(open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '\u2715' : '\u2630';
    }

    toggle.addEventListener('click', () => {
      const open = !nav.classList.contains('open');
      setOpen(open);
      if (open) nav.querySelector('a')?.focus({ preventScroll: true });
    });

    document.addEventListener('click', (event) => {
      if (!nav.classList.contains('open') || toggle.contains(event.target)) return;
      if (!nav.contains(event.target) || event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('focusin', (event) => {
      if (nav.classList.contains('open') && !nav.contains(event.target) &&
          !toggle.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  function initFAQ() {
    $$('.faq-question').forEach(button => {
      button.addEventListener('click', () => {
        const isExpanded = button.getAttribute('aria-expanded') === 'true';
        const answer = button.nextElementSibling;

        button.setAttribute('aria-expanded', String(!isExpanded));

        if (!isExpanded) {
          answer.classList.add('open');
          answer.style.maxHeight = answer.scrollHeight + 'px';
        } else {
          answer.style.maxHeight = '0';
          answer.addEventListener('transitionend', () => {
            answer.classList.remove('open');
          }, { once: true });
        }
      });

      button.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          button.click();
        }
      });
    });
  }

  function initLanguageSelector() {
    const select = $('#language');
    if (!select) return;

    select.addEventListener('change', (e) => {
      window.location.href = e.target.value;
    });
  }

  function initExperienceSelect() {
    const form = $('#enquiry');
    if (!form) return;

    $$('[data-experience]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const experience = link.dataset.experience;
        const select = form.elements.experience;
        if (select) {
          select.value = experience;
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const firstEmpty = [...form.elements].find(el =>
            (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') &&
            el.required && !el.value
          );
          if (firstEmpty) firstEmpty.focus();
        }
      });
    });
  }

  function initForm() {
    const form = $('#enquiry');
    if (!form) return;

    const statusEl = $('#status');
    const copyBtn = $('#copy');
    const manualEl = $('#manual');

    const dateInput = form.elements.date;
    if (dateInput) {
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
      dateInput.min = today;
    }

    const compose = () => {
      const elements = form.elements;
      const parts = [
        document.title,
        elements.experience?.value,
        elements.date?.value,
        elements.guests?.value,
        elements.message?.value
      ].filter(Boolean);
      return parts.join('\n');
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const phone = '34657852904';
      const text = encodeURIComponent(compose());
      window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
    });

    const emailBtn = $('#email');
    if (emailBtn) {
      emailBtn.addEventListener('click', () => {
        if (!form.reportValidity()) return;
        const subject = encodeURIComponent(document.title);
        const body = encodeURIComponent(compose());
        window.location.href = `mailto:info@bluesailcostabrava.com?subject=${subject}&body=${body}`;
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (!form.reportValidity()) return;

        const text = compose();

        try {
          await navigator.clipboard.writeText(text);
          showStatus(copyBtn.dataset.success || '¡Copiado! Pega en tu chat o email', 'success');
        } catch {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          document.body.appendChild(textarea);
          textarea.select();
          const success = document.execCommand('copy');
          textarea.remove();

          if (success) {
            showStatus(copyBtn.dataset.success || '¡Copiado! Pega en tu chat o email', 'success');
          } else if (manualEl) {
            manualEl.hidden = false;
            manualEl.value = text;
            manualEl.select();
            showStatus('Selecciona y copia manualmente (Ctrl+C)', 'error');
          }
        }
      });
    }

    function showStatus(message, type) {
      if (statusEl) {
        statusEl.textContent = message;
        statusEl.className = type === 'success' ? 'form-status success' : 'form-status error';
      }
    }

    form.addEventListener('input', () => {
      if (statusEl) {
        statusEl.textContent = '';
        statusEl.className = 'form-status';
      }
      if (manualEl) manualEl.hidden = true;
    });
  }

  function initSmoothScroll() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;

      const href = link.getAttribute('href');
      if (href === '#') return;

      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();
      const headerOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 95;
      const elementPosition = target.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });

      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      target.removeAttribute('tabindex');

      history.pushState(null, '', href);
    });
  }

  function initRevealAnimations() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      $$('.reveal').forEach(el => el.classList.add('revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      rootMargin: '0px 0px -10% 0px',
      threshold: 0.1
    });

    $$('.reveal').forEach(el => observer.observe(el));
  }

  function initLazyImages() {
    if (!('IntersectionObserver' in window)) {
      $$('img[data-src]').forEach(img => {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
      });
      return;
    }

    const imgObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
          }
          if (img.dataset.srcset) {
            img.srcset = img.dataset.srcset;
            img.removeAttribute('data-srcset');
          }
          imgObserver.unobserve(img);
        }
      });
    }, {
      rootMargin: '50px 0px',
      threshold: 0.01
    });

    $$('img[data-src]').forEach(img => imgObserver.observe(img));
  }

  // ---------- Advanced Components Initialization (Lazy Loaded) ----------
  async function initAdvancedComponents() {
    const lang = AppState.currentLang;
    const translations = AppState.translations;

    // Testimonials - Dynamic import
    const testimonialContainers = $$('[data-testimonials]');
    if (testimonialContainers.length > 0) {
      const Testimonials = await ComponentImports.Testimonials();
      testimonialContainers.forEach(container => {
        const instance = new Testimonials(container, translations, lang);
        ComponentRegistry.register(`testimonials-${container.dataset.testimonials || 'main'}`, instance);
      });
    }

    // Newsletter - Dynamic import
    const newsletterForms = $$('[data-newsletter]');
    if (newsletterForms.length > 0) {
      const Newsletter = await ComponentImports.Newsletter();
      newsletterForms.forEach(form => {
        const instance = new Newsletter(form, translations, lang);
        ComponentRegistry.register(`newsletter-${form.dataset.newsletter || 'main'}`, instance);
      });
    }

    // Crew - Dynamic import
    const crewContainers = $$('[data-crew]');
    if (crewContainers.length > 0) {
      const Crew = await ComponentImports.Crew();
      crewContainers.forEach(container => {
        const instance = new Crew(container, translations, lang);
        ComponentRegistry.register(`crew-${container.dataset.crew || 'main'}`, instance);
      });
    }

    // Catamaran 3D viewer - Dynamic import diferido hasta que la sección se acerca
    const viewer3d = $('[data-catamaran3d]');
    if (viewer3d && !ComponentRegistry.get('catamaran-3d')) {
      const mountViewer = async () => {
        if (ComponentRegistry.get('catamaran-3d')) return;
        const Catamaran3D = await ComponentImports.Catamaran3D();
        const instance = new Catamaran3D(viewer3d, translations, lang).init();
        ComponentRegistry.register('catamaran-3d', instance);
      };
      if (typeof IntersectionObserver === 'function') {
        const importObserver = new IntersectionObserver((entries, observer) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.disconnect();
            mountViewer();
          }
        }, { rootMargin: '400px 0px', threshold: 0.01 });
        importObserver.observe(viewer3d);
      } else {
        await mountViewer();
      }
    }

    // Motor de reservas - Dynamic import
    if ($$('[data-book-item]').length > 0 && !ComponentRegistry.get('fareharbor')) {
      const FareHarbor = await ComponentImports.FareHarbor();
      const instance = new FareHarbor({ lang }).init();
      ComponentRegistry.register('fareharbor', instance);
    }

    // Cookie Consent (singleton) - Dynamic import
    if (!ComponentRegistry.get('cookie-consent')) {      const CookieConsent = await ComponentImports.CookieConsent();
      const instance = new CookieConsent({
        translations,
        currentLang: lang,
        gaMeasurementId: window.CATAMARAN_GA_ID || null,
        fbPixelId: window.CATAMARAN_FB_PIXEL_ID || null,
      });
      ComponentRegistry.register('cookie-consent', instance);
    }
  }

  // ---------- Language Change Handler ----------
  async function handleLanguageChange(newLang) {
    if (newLang === AppState.currentLang) return;

    AppState.currentLang = newLang;
    document.documentElement.lang = newLang;

    // Reload translations
    await loadTranslations();

    // Notify all components
    ComponentRegistry.notifyLanguageChange(newLang);

    // Update URL if needed
    const currentPath = window.location.pathname;
    const newPath = currentPath.replace(`/${AppState.currentLang}/`, `/${newLang}/`);
    if (newPath !== currentPath) {
      history.pushState(null, '', newPath);
    }
  }

  // Bind the assistant independently of optional translation and booking services.
  function initAssistant() {
    const root = $('[data-assistant]');
    const launcher = root?.querySelector('[data-assistant-open]');
    if (!launcher || launcher.dataset.bound === 'true') return;
    launcher.dataset.bound = 'true';
    let loading = false;
    async function openAssistant(event) {
      event.preventDefault();
      if (loading) return;
      loading = true;
      launcher.setAttribute('aria-busy', 'true');
      try {
        const { AIAssistant } = await import('./components/AIAssistant.js');
        const instance = new AIAssistant(root).init();
        launcher.removeEventListener('click', openAssistant);
        await instance.open();
      } catch (error) {
        console.warn('[Catamaran] Assistant unavailable:', error);
      } finally {
        loading = false;
        launcher.removeAttribute('aria-busy');
      }
    }
    launcher.addEventListener('click', openAssistant);
  }

  // ---------- Initialize All ----------
  async function init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
      return;
    }

    initAssistant();

    // Load translations first
    await loadTranslations();

    // Initialize core features
    initMobileNav();
    initFAQ();
    initLanguageSelector();
    initExperienceSelect();
    initForm();
    initSmoothScroll();

    // Initialize advanced components
    await initAdvancedComponents();

    // Add reveal classes to sections
    $$('section[id]').forEach(section => {
      section.classList.add('reveal');
    });

    initRevealAnimations();
    initLazyImages();

    AppState.initialized = true;
  }

  // Expose ownership before asynchronous initialization so component fallbacks wait.
  window.Catamaran = {
    getState: () => ({ ...AppState }),
    setLanguage: handleLanguageChange,
    getComponent: (name) => ComponentRegistry.get(name),
    on: (event, handler) => document.addEventListener(`catamaran:${event}`, handler),
    off: (event, handler) => document.removeEventListener(`catamaran:${event}`, handler),
  };

  // ---------- Start ----------
  init();
})();
