/* ==========================================================================
   Catamaran Costa Brava — Crew/Team Component
   Interactive team cards with modal bios, social links, certifications
   ========================================================================== */

class Crew {
  constructor(container, translations, currentLang) {
    this.container = container;
    this.translations = translations;
    this.currentLang = currentLang;
    this.modal = null;

    this.init();
  }

  init() {
    if (!this.container) return;

    this.render();
    this.bindEvents();
    this.updateLanguage(this.currentLang);
  }

  render() {
    const t = this.translations[this.currentLang]?.crew;
    if (!t?.members?.length) return;

    this.container.innerHTML = `
      <section class="section crew-section" aria-labelledby="crew-title">
        <div class="container">
          <header class="section-header">
            <span class="section-label">${t.title}</span>
            <h2 id="crew-title" class="section-title">${t.subtitle}</h2>
          </header>

          <div class="crew-grid" role="list">
            ${t.members.map((member, i) => `
              <article class="crew-card reveal" role="listitem" data-member-index="${i}">
                <div class="crew-card__image" aria-hidden="true">
                  <div class="crew-avatar" style="background-image: url('${member.avatar || '/assets/img/crew/placeholder.svg'}')"></div>
                  <div class="crew-role-badge">${member.role}</div>
                </div>
                <div class="crew-card__content">
                  <h3 class="crew-name">${member.name}</h3>
                  <p class="crew-role">${member.role}</p>
                  <p class="crew-bio-short">${member.bioShort}</p>
                  <div class="crew-certifications" aria-label="${t.certifications}">
                    ${member.certifications?.map(cert => `<span class="cert-badge">${cert}</span>`).join('') || ''}
                  </div>
                  <button class="btn btn-outline btn-sm crew-card__expand" aria-expanded="false" aria-controls="crew-modal-${i}" data-action="expand" data-index="${i}">
                    ${t.readMore || 'Read more'}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M12 5v14M19 12l-7 7-7-7"/>
                    </svg>
                  </button>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- Modal for full bios -->
      <div class="crew-modal" id="crew-modal" role="dialog" aria-modal="true" aria-labelledby="crew-modal-title" hidden>
        <div class="crew-modal__backdrop" data-action="close"></div>
        <div class="crew-modal__content">
          <button class="crew-modal__close" aria-label="${t.close || 'Close'}" data-action="close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
          <div class="crew-modal__body" id="crew-modal-body"></div>
        </div>
      </div>
    `;

    this.modal = this.container.querySelector('#crew-modal');
    this.modalBody = this.container.querySelector('#crew-modal-body');
  }

  bindEvents() {
    if (!this.container) return;

    // Expand buttons
    this.container.querySelectorAll('[data-action="expand"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index, 10);
        this.openModal(index);
      });
    });

    // Modal close
    this.modal?.querySelectorAll('[data-action="close"]').forEach(el => {
      el.addEventListener('click', () => this.closeModal());
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && !this.modal.hidden) {
        this.closeModal();
      }
    });

    // Focus trap
    this.modal?.addEventListener('focusin', (e) => {
      if (!this.modal.contains(e.target)) {
        e.stopPropagation();
        this.modal.querySelector('[autofocus], button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus();
      }
    });
  }

  openModal(index) {
    const t = this.translations[this.currentLang]?.crew;
    const member = t?.members?.[index];
    if (!member) return;

    this.modalBody.innerHTML = `
      <div class="crew-modal__header">
        <div class="crew-modal__avatar" style="background-image: url('${member.avatar || '/assets/img/crew/placeholder.svg'}')" aria-hidden="true"></div>
        <div class="crew-modal__info">
          <h3 id="crew-modal-title" class="crew-modal__name">${member.name}</h3>
          <p class="crew-modal__role">${member.role}</p>
          <div class="crew-modal__certifications" aria-label="${t.certifications}">
            ${member.certifications?.map(cert => `<span class="cert-badge">${cert}</span>`).join('') || ''}
          </div>
        </div>
      </div>

      <div class="crew-modal__bio">
        <p>${member.bioFull}</p>
      </div>

      ${member.experience ? `
        <div class="crew-modal__experience">
          <h4>${t.experience || 'Experience'}</h4>
          <ul>
            ${member.experience.map(exp => `<li>${exp}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${member.languages ? `
        <div class="crew-modal__languages">
          <h4>${t.languages || 'Languages'}</h4>
          <div class="language-tags">
            ${member.languages.map(lang => `<span class="lang-tag">${lang}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      <div class="crew-modal__social">
        ${member.social?.linkedin ? `<a href="${member.social.linkedin}" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>` : ''}
        ${member.social?.instagram ? `<a href="${member.social.instagram}" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>` : ''}
      </div>
    `;

    this.modal.hidden = false;
    document.body.style.overflow = 'hidden';

    // Focus management
    const focusable = this.modal.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    focusable?.focus();

    // Announce for screen readers
    this.announce(`${t.memberProfile || 'Crew member profile'} ${member.name}`);
  }

  closeModal() {
    if (!this.modal) return;

    this.modal.hidden = true;
    document.body.style.overflow = '';
    this.modalBody.innerHTML = '';

    // Return focus to trigger button
    const trigger = this.container.querySelector(`[data-index="${this.getLastOpenedIndex()}"]`);
    trigger?.focus();
  }

  getLastOpenedIndex() {
    return this.modalBody.dataset.lastIndex || 0;
  }

  announce(message) {
    const liveRegion = document.getElementById('crew-live-region') || this.createLiveRegion();
    liveRegion.textContent = message;
  }

  createLiveRegion() {
    const region = document.createElement('div');
    region.id = 'crew-live-region';
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    region.className = 'sr-only';
    document.body.appendChild(region);
    return region;
  }

  updateLanguage(lang) {
    this.currentLang = lang;
    this.render();
    this.bindEvents();
  }

  destroy() {
    this.closeModal();
    this.container.innerHTML = '';
  }
}

// Auto-initialize (fallback if not initialized via main.js)
document.addEventListener('DOMContentLoaded', () => {
  if (window.Catamaran) return; // The application owns initialization, including pending translations.

  const containers = document.querySelectorAll('[data-crew]');
  containers.forEach(container => {
    const lang = document.documentElement.lang || 'es';
    window.CrewInstances = window.CrewInstances || [];
    window.CrewInstances.push(new Crew(container, {}, lang));
  });
});

export { Crew };