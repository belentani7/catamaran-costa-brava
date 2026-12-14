/* ==========================================================================
   Catamaran Costa Brava — Testimonials Component
   Auto-rotating carousel with keyboard navigation, touch swipe, pause on hover
   ========================================================================== */

class Testimonials {
  constructor(container, translations, currentLang) {
    this.container = container;
    this.translations = translations;
    this.currentLang = currentLang;
    this.currentIndex = 0;
    this.autoRotateInterval = null;
    this.isPaused = false;
    this.touchStartX = 0;
    this.touchEndX = 0;

    this.init();
  }

  init() {
    if (!this.container) return;

    this.render();
    this.bindEvents();
    this.startAutoRotate();
    this.updateLanguage(this.currentLang);
  }

  render() {
    const t = this.translations[this.currentLang]?.testimonials;
    if (!t?.items?.length) return;

    this.container.innerHTML = `
      <section class="section testimonials-section" aria-labelledby="testimonials-title">
        <div class="container">
          <header class="section-header">
            <span class="section-label">${t.title}</span>
            <h2 id="testimonials-title" class="section-title">${t.subtitle}</h2>
          </header>

          <div class="testimonials-carousel" role="region" aria-label="${t.title}" aria-roledescription="carousel">
            <div class="testimonials-track" data-track>
              ${t.items.map((item, i) => `
                <article class="testimonial-card ${i === 0 ? 'active' : ''}" role="group" aria-roledescription="slide" aria-label="${t.slideLabel} ${i + 1} ${t.of} ${t.items.length}">
                  <blockquote class="testimonial-quote">
                    <p>"${item.text}"</p>
                  </blockquote>
                  <footer class="testimonial-author">
                    <div class="author-avatar" aria-hidden="true">
                      <svg viewBox="0 0 40 40" fill="currentColor">
                        <circle cx="20" cy="20" r="20"/>
                        <path d="M20 35c-8.284 0-15-6.716-15-15S11.716 5 20 5s15 6.716 15 15-6.716 15-15 15zm0-2c7.18 0 13-5.82 13-13S27.18 7 20 7 7 12.82 7 20s5.82 13 13 13z"/>
                      </svg>
                    </div>
                    <div class="author-info">
                      <cite class="author-name">${item.name}</cite>
                      <p class="author-location">${item.location}</p>
                    </div>
                    <div class="author-rating" aria-label="${item.rating} ${t.outOf5}">
                      ${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}
                    </div>
                  </footer>
                </article>
              `).join('')}
            </div>

            <div class="testimonials-controls" aria-label="${t.navigation}">
              <button class="carousel-btn carousel-btn--prev" aria-label="${t.previous}" data-action="prev">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6"/>
                </svg>
              </button>
              <div class="carousel-dots" role="tablist" aria-label="${t.slides}">
                ${t.items.map((_, i) => `
                  <button class="carousel-dot ${i === 0 ? 'active' : ''}" role="tab" aria-selected="${i === 0}" aria-label="${t.slideLabel} ${i + 1}" data-index="${i}"></button>
                `).join('')}
              </div>
              <button class="carousel-btn carousel-btn--next" aria-label="${t.next}" data-action="next">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M9 18l6-6-6-6"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>
    `;

    this.track = this.container.querySelector('[data-track]');
    this.cards = this.container.querySelectorAll('.testimonial-card');
    this.prevBtn = this.container.querySelector('[data-action="prev"]');
    this.nextBtn = this.container.querySelector('[data-action="next"]');
    this.dots = this.container.querySelectorAll('.carousel-dot');
  }

  bindEvents() {
    if (!this.prevBtn || !this.nextBtn) return;

    this.prevBtn.addEventListener('click', () => this.goToSlide(this.currentIndex - 1));
    this.nextBtn.addEventListener('click', () => this.goToSlide(this.currentIndex + 1));

    this.dots.forEach((dot, i) => {
      dot.addEventListener('click', () => this.goToSlide(i));
    });

    // Keyboard navigation
    this.container.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.goToSlide(this.currentIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.goToSlide(this.currentIndex + 1);
      }
    });

    // Touch swipe
    this.track?.addEventListener('touchstart', (e) => {
      this.touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    this.track?.addEventListener('touchend', (e) => {
      this.touchEndX = e.changedTouches[0].screenX;
      this.handleSwipe();
    }, { passive: true });

    // Pause on hover
    this.container.addEventListener('mouseenter', () => this.pauseAutoRotate());
    this.container.addEventListener('mouseleave', () => this.resumeAutoRotate());

    // Pause on focus (accessibility)
    this.container.addEventListener('focusin', () => this.pauseAutoRotate());
    this.container.addEventListener('focusout', () => this.resumeAutoRotate());
  }

  handleSwipe() {
    const diff = this.touchStartX - this.touchEndX;
    const threshold = 50;

    if (Math.abs(diff) > threshold) {
      if (diff > 0) {
        this.goToSlide(this.currentIndex + 1);
      } else {
        this.goToSlide(this.currentIndex - 1);
      }
    }
  }

  goToSlide(index) {
    const total = this.cards.length;
    if (total === 0) return;

    this.currentIndex = (index + total) % total;
    this.updateCarousel();
    this.resetAutoRotate();
  }

  updateCarousel() {
    if (!this.track) return;

    const cardWidth = this.cards[0]?.offsetWidth || 0;
    const gap = 24; // CSS gap
    const offset = this.currentIndex * (cardWidth + gap);

    this.track.style.transform = `translateX(-${offset}px)`;

    this.cards.forEach((card, i) => {
      card.classList.toggle('active', i === this.currentIndex);
    });

    this.dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === this.currentIndex);
      dot.setAttribute('aria-selected', i === this.currentIndex);
    });

    // Announce for screen readers
    const liveRegion = this.container.querySelector('[aria-live="polite"]') || this.createLiveRegion();
    const t = this.translations[this.currentLang]?.testimonials;
    liveRegion.textContent = `${t.slideLabel} ${this.currentIndex + 1} ${t.of} ${this.cards.length}`;
  }

  createLiveRegion() {
    const region = document.createElement('div');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    region.className = 'sr-only';
    this.container.appendChild(region);
    return region;
  }

  startAutoRotate() {
    this.autoRotateInterval = setInterval(() => {
      if (!this.isPaused) {
        this.goToSlide(this.currentIndex + 1);
      }
    }, 5000);
  }

  pauseAutoRotate() {
    this.isPaused = true;
  }

  resumeAutoRotate() {
    this.isPaused = false;
  }

  resetAutoRotate() {
    clearInterval(this.autoRotateInterval);
    this.startAutoRotate();
  }

  updateLanguage(lang) {
    this.currentLang = lang;
    this.render();
    this.bindEvents();
  }

  destroy() {
    clearInterval(this.autoRotateInterval);
    this.container.innerHTML = '';
  }
}

// Auto-initialize when DOM ready (fallback if not initialized via main.js)
document.addEventListener('DOMContentLoaded', () => {
  if (window.Catamaran) return; // The application owns initialization, including pending translations.

  const containers = document.querySelectorAll('[data-testimonials]');
  containers.forEach(container => {
    const lang = document.documentElement.lang || 'es';
    window.TestimonialsInstances = window.TestimonialsInstances || [];
    window.TestimonialsInstances.push(new Testimonials(container, {}, lang));
  });
});

export { Testimonials };