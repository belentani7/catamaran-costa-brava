/* ==========================================================================
   Catamaran Costa Brava — Main JavaScript
   Progressive enhancement: navigation, FAQ accordion, form handling
   ========================================================================== */

(() => {
  'use strict';

  // ---------- Helpers ----------
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

  const createElement = (html) => {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstElementChild;
  };

  // ---------- Mobile Navigation ----------
  function initMobileNav() {
    const toggle = $('#menu');
    const nav = $('#navlinks');

    if (!toggle || !nav) return;

    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.textContent = isOpen ? '✕' : '☰';
    });

    $$('#navlinks a').forEach(link => {
      link.addEventListener('click', () => {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = '☰';
      });
    });

    // Close on escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = '☰';
        toggle.focus();
      }
    });
  }

  // ---------- FAQ Accordion ----------
  function initFAQ() {
    $$('.faq-question').forEach(button => {
      button.addEventListener('click', () => {
        const isExpanded = button.getAttribute('aria-expanded') === 'true';
        const answer = button.nextElementSibling;

        button.setAttribute('aria-expanded', String(!isExpanded));

        if (!isExpanded) {
          answer.classList.add('open');
          // Calculate max-height for smooth animation
          answer.style.maxHeight = answer.scrollHeight + 'px';
        } else {
          answer.style.maxHeight = '0';
          answer.addEventListener('transitionend', () => {
            answer.classList.remove('open');
          }, { once: true });
        }
      });

      // Keyboard support
      button.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          button.click();
        }
      });
    });
  }

  // ---------- Language Selector ----------
  function initLanguageSelector() {
    const select = $('#language');
    if (!select) return;

    select.addEventListener('change', (e) => {
      window.location.href = e.target.value;
    });
  }

  // ---------- Experience Quick Select ----------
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
          // Scroll to form
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Focus first empty field
          const firstEmpty = [...form.elements].find(el =>
            (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') &&
            el.required && !el.value
          );
          if (firstEmpty) firstEmpty.focus();
        }
      });
    });
  }

  // ---------- Form Handling ----------
  function initForm() {
    const form = $('#enquiry');
    if (!form) return;

    const statusEl = $('#status');
    const copyBtn = $('#copy');
    const manualEl = $('#manual');

    // Set minimum date to today
    const dateInput = form.elements.date;
    if (dateInput) {
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
      dateInput.min = today;
    }

    // Compose message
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

    // WhatsApp submit
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const phone = '34657852904'; // Configurable
      const text = encodeURIComponent(compose());
      window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
    });

    // Email button
    const emailBtn = $('#email');
    if (emailBtn) {
      emailBtn.addEventListener('click', () => {
        if (!form.reportValidity()) return;
        const subject = encodeURIComponent(document.title);
        const body = encodeURIComponent(compose());
        window.location.href = `mailto:info@bluesailcostabrava.com?subject=${subject}&body=${body}`;
      });
    }

    // Copy to clipboard
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (!form.reportValidity()) return;

        const text = compose();

        try {
          await navigator.clipboard.writeText(text);
          showStatus(copyBtn.dataset.success || '¡Copiado! Pega en tu chat o email', 'success');
        } catch {
          // Fallback for older browsers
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

    // Auto-hide status on input change
    form.addEventListener('input', () => {
      if (statusEl) {
        statusEl.textContent = '';
        statusEl.className = 'form-status';
      }
      if (manualEl) manualEl.hidden = true;
    });
  }

  // ---------- Smooth Scroll Enhancement ----------
  function initSmoothScroll() {
    // Handle hash links with offset for sticky header
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;

      const href = link.getAttribute('href');
      if (href === '#') return;

      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();
      const headerOffset = 95; // Header height
      const elementPosition = target.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });

      // Focus target for accessibility
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      target.removeAttribute('tabindex');

      // Update URL without scroll
      history.pushState(null, '', href);
    });
  }

  // ---------- Intersection Observer for Reveal Animations ----------
  function initRevealAnimations() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Show all immediately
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

  // ---------- Performance: Lazy Load Images ----------
  function initLazyImages() {
    if (!('IntersectionObserver' in window)) {
      // Fallback: load all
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

  // ---------- Initialize All ----------
  function init() {
    // Run immediately (DOM ready)
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
      return;
    }

    initMobileNav();
    initFAQ();
    initLanguageSelector();
    initExperienceSelect();
    initForm();
    initSmoothScroll();
    initRevealAnimations();
    initLazyImages();

    // Add reveal classes to sections
    $$('section[id]').forEach(section => {
      section.classList.add('reveal');
    });
  }

  init();
})();