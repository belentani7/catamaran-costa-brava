/* ==========================================================================
   Catamaran Costa Brava — Advanced Booking Engine
   Real-time availability, dynamic pricing, calendar integration, payment processing
   ========================================================================== */

class BookingEngine {
  constructor(container, translations, currentLang) {
    this.container = container;
    this.translations = translations;
    this.currentLang = currentLang;
    this.state = {
      step: 'experience',
      experience: null,
      date: null,
      guests: { adults: 2, children: 0, infants: 0 },
      extras: [],
      pricing: null,
      availability: null,
      user: null,
      payment: null,
      confirmation: null,
    };
    this.cache = new Map();
    this.eventListeners = new Map();
    this.init();
  }

  async init() {
    if (!this.container) return;

    this.loadState();
    this.bindGlobalEvents();
    await this.preloadData();
    this.render();
    this.bindEvents();
  }

  loadState() {
    try {
      const stored = sessionStorage.getItem('catamaran_booking_state');
      if (stored) {
        this.state = { ...this.state, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('[BookingEngine] Failed to load state:', e);
    }
  }

  saveState() {
    try {
      sessionStorage.setItem('catamaran_booking_state', JSON.stringify(this.state));
    } catch (e) {
      console.warn('[BookingEngine] Failed to save state:', e);
    }
  }

  async preloadData() {
    // Preload experiences, pricing rules, availability for next 90 days
    const experiences = this.translations[this.currentLang]?.experiences?.items || [];
    const promises = experiences.map(exp => this.fetchAvailability(exp.id));
    await Promise.allSettled(promises);
  }

  async fetchAvailability(experienceId, date = null) {
    const cacheKey = `${experienceId}_${date || 'all'}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);

    try {
      // In production: fetch from API
      // const response = await fetch(`/api/availability/${experienceId}?date=${date || ''}`);
      // const data = await response.json();

      // Mock data for demo
      const data = this.generateMockAvailability(experienceId, date);
      this.cache.set(cacheKey, data);
      return data;
    } catch (error) {
      console.warn('[BookingEngine] Availability fetch failed:', error);
      return this.generateMockAvailability(experienceId, date);
    }
  }

  generateMockAvailability(experienceId, date) {
    const experience = this.translations[this.currentLang]?.experiences?.items?.find(e => e.id === experienceId);
    if (!experience) return null;

    const basePrice = parseFloat(experience.price.replace(/[^0-9.]/g, '')) || 0;
    const capacity = this.parseCapacity(experience.capacity);

    const days = date ? [date] : this.getNextDays(90);
    const availability = {};

    days.forEach(day => {
      const dayOfWeek = new Date(day).getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHighSeason = this.isHighSeason(new Date(day));

      let available = capacity;
      let price = basePrice;

      // Dynamic pricing
      if (isWeekend) price *= 1.15;
      if (isHighSeason) price *= 1.25;

      // Simulate existing bookings
      const booked = Math.floor(Math.random() * (capacity * 0.6));
      available = Math.max(0, capacity - booked);

      availability[day] = {
        available,
        capacity,
        price: Math.round(price * 100) / 100,
        originalPrice: basePrice,
        isWeekend,
        isHighSeason,
        booked,
        departureTimes: this.getDepartureTimes(experienceId),
      };
    });

    return { experienceId, availability };
  }

  parseCapacity(capacityStr) {
    const match = capacityStr.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 20;
  }

  getNextDays(count) {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < count; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      days.push(date.toISOString().split('T')[0]);
    }
    return days;
  }

  isHighSeason(date) {
    const month = date.getMonth() + 1;
    return month >= 6 && month <= 9; // June-September
  }

  getDepartureTimes(experienceId) {
    const times = {
      shared: ['10:30', '14:30', '18:30'],
      private: ['10:00', '12:00', '14:00', '16:00', '18:00'],
      sunset: ['18:30', '19:00', '19:30'],
    };
    return times[experienceId] || times.shared;
  }

  bindGlobalEvents() {
    // Listen for language changes
    document.addEventListener('catamaran:languagechange', (e) => {
      this.currentLang = e.detail.lang;
      this.render();
      this.bindEvents();
    });

    // Listen for form submissions from other components
    document.addEventListener('booking:quick-select', (e) => {
      this.selectExperience(e.detail.experienceId);
      this.scrollToStep('date');
    });
  }

  selectExperience(experienceId) {
    this.state.step = 'date';
    this.state.experience = experienceId;
    this.saveState();
    this.renderStep('date');
  }

  selectDate(date) {
    this.state.date = date;
    this.state.step = 'guests';
    this.saveState();
    this.renderStep('guests');
  }

  updateGuests(guests) {
    this.state.guests = { ...this.state.guests, ...guests };
    this.saveState();
    this.updatePricing();
  }

  toggleExtra(extraId) {
    const index = this.state.extras.indexOf(extraId);
    if (index >= 0) {
      this.state.extras.splice(index, 1);
    } else {
      this.state.extras.push(extraId);
    }
    this.saveState();
    this.updatePricing();
  }

  async updatePricing() {
    if (!this.state.experience || !this.state.date) return;

    const availability = await this.fetchAvailability(this.state.experience, this.state.date);
    if (!availability) return;

    const dayData = availability.availability[this.state.date];
    if (!dayData) return;

    const basePrice = dayData.price;

    let subtotal = basePrice * this.state.guests.adults;
    const childrenDiscount = 0.5;
    subtotal += basePrice * childrenDiscount * this.state.guests.children;

    // Extras pricing
    const extrasPricing = {
      bbq: 15,
      snorkel: 10,
      photo: 25,
      vip: 50,
      drone: 35,
    };

    let extrasTotal = 0;
    this.state.extras.forEach(extra => {
      extrasTotal += (extrasPricing[extra] || 0) * (this.state.guests.adults + this.state.guests.children);
    });

    const total = subtotal + extrasTotal;

    // Partner discount
    const urlParams = new URLSearchParams(window.location.search);
    const partnerRef = urlParams.get('ref');
    let discount = 0;
    let discountLabel = '';

    if (partnerRef === 'raco-patricia') {
      discount = total * 0.1;
      discountLabel = 'El Racó de la Patricia (10%)';
    }

    const finalTotal = Math.round((total - discount) * 100) / 100;

    this.state.pricing = {
      basePrice: dayData.price,
      originalPrice: dayData.originalPrice,
      subtotal: Math.round(subtotal * 100) / 100,
      extrasTotal: Math.round(extrasTotal * 100) / 100,
      discount: Math.round(discount * 100) / 100,
      discountLabel,
      total: finalTotal,
      currency: 'EUR',
      breakdown: {
        adults: { count: this.state.guests.adults, price: basePrice },
        children: { count: this.state.guests.children, price: basePrice * childrenDiscount },
        infants: { count: this.state.guests.infants, price: 0 },
        extras: this.state.extras.map(e => ({ id: e, price: extrasPricing[e] || 0 })),
      },
    };

    this.renderPricing();
    this.dispatchEvent('booking:pricing-update', this.state.pricing);
  }

  async proceedToPayment() {
    this.state.step = 'payment';
    this.saveState();
    this.renderStep('payment');
  }

  async processPayment(paymentData) {
    this.state.payment = {
      ...paymentData,
      status: 'processing',
      timestamp: new Date().toISOString(),
    };

    try {
      // In production: integrate with payment provider (Stripe, Redsys, etc.)
      // const result = await this.submitToPaymentGateway(this.state.payment);

      // Mock successful payment
      await this.delay(2000);

      this.state.payment.status = 'completed';
      this.state.payment.transactionId = 'TXN_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8).toUpperCase();
      this.state.payment.paidAt = new Date().toISOString();

      await this.confirmBooking();
    } catch (error) {
      this.state.payment.status = 'failed';
      this.state.payment.error = error.message;
      throw error;
    }
  }

  async confirmBooking() {
    this.state.step = 'confirmation';

    const booking = {
      id: 'BK_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6).toUpperCase(),
      experience: this.state.experience,
      date: this.state.date,
      departureTime: this.state.departureTime,
      guests: this.state.guests,
      extras: this.state.extras,
      pricing: this.state.pricing,
      payment: this.state.payment,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };

    this.state.confirmation = booking;

    // Save to localStorage for history
    this.saveToHistory(booking);

    // Clear session state
    sessionStorage.removeItem('catamaran_booking_state');

    // Send confirmation email/WhatsApp
    await this.sendConfirmation(booking);

    this.renderStep('confirmation');
    this.dispatchEvent('booking:confirmed', booking);
  }

  saveToHistory(booking) {
    try {
      const history = JSON.parse(localStorage.getItem('catamaran_booking_history') || '[]');
      history.unshift(booking);
      localStorage.setItem('catamaran_booking_history', JSON.stringify(history.slice(0, 50)));
    } catch (e) {
      console.warn('[BookingEngine] Failed to save history:', e);
    }
  }

  async sendConfirmation(booking) {
    const t = this.translations[this.currentLang]?.booking || {};

    // WhatsApp
    const whatsappText = this.generateConfirmationMessage(booking, 'whatsapp');
    const whatsappUrl = `https://wa.me/34657852904?text=${encodeURIComponent(whatsappText)}`;

    // Email
    const emailSubject = encodeURIComponent(`${t.confirmationSubject || 'Booking Confirmation'} - ${booking.id}`);
    const emailBody = encodeURIComponent(this.generateConfirmationMessage(booking, 'email'));
    const emailUrl = `mailto:info@bluesailcostabrava.com?subject=${emailSubject}&body=${emailBody}`;

    // Store for confirmation page
    this.state.confirmationUrls = { whatsapp: whatsappUrl, email: emailUrl };

    // In production: send via backend API
    // await fetch('/api/booking/confirm', { method: 'POST', body: JSON.stringify(booking) });
  }

  generateConfirmationMessage(booking, format) {
    const t = this.translations[this.currentLang]?.booking || {};
    const exp = this.translations[this.currentLang]?.experiences?.items?.find(e => e.id === booking.experience);
    const dateStr = new Date(booking.date).toLocaleDateString(this.currentLang, {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    const lines = [
      t.confirmationHeader || '🎉 BOOKING CONFIRMED',
      '',
      `${t.bookingRef || 'Reference'}: ${booking.id}`,
      `${t.experience || 'Experience'}: ${exp?.title || booking.experience}`,
      `${t.date || 'Date'}: ${dateStr}`,
      `${t.time || 'Time'}: ${booking.departureTime}`,
      `${t.guests || 'Guests'}: ${booking.guests.adults} ${t.adults || 'adults'}${booking.guests.children > 0 ? `, ${booking.guests.children} ${t.children || 'children'}` : ''}`,
      `${t.total || 'Total'}: ${booking.pricing.total} ${booking.pricing.currency}`,
      '',
      `${t.paymentStatus || 'Payment'}: ${t.paid || 'Completed'} (${booking.payment.transactionId})`,
      '',
      t.instructions || 'Please arrive 30 minutes before departure. Bring ID and this confirmation.',
      '',
      t.thankYou || 'Thank you for choosing Catamaran Costa Brava!',
    ];

    return format === 'whatsapp' ? lines.join('\n') : lines.join('\n\n');
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  dispatchEvent(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
  }

  // ========== RENDERING ==========

  render() {
    if (!this.container) return;

    const t = this.translations[this.currentLang]?.booking || {};

    this.container.innerHTML = `
      <section class="booking-engine" data-booking-engine>
        <div class="booking-engine__progress" role="navigation" aria-label="${t.steps || 'Booking steps'}">
          <ol class="progress-steps">
            <li class="${this.getStepClass('experience')}" data-step="experience">
              <span class="step-number">1</span>
              <span class="step-label">${t.stepExperience || 'Experience'}</span>
            </li>
            <li class="${this.getStepClass('date')}" data-step="date">
              <span class="step-number">2</span>
              <span class="step-label">${t.stepDate || 'Date'}</span>
            </li>
            <li class="${this.getStepClass('guests')}" data-step="guests">
              <span class="step-number">3</span>
              <span class="step-label">${t.stepGuests || 'Guests'}</span>
            </li>
            <li class="${this.getStepClass('extras')}" data-step="extras">
              <span class="step-number">4</span>
              <span class="step-label">${t.stepExtras || 'Extras'}</span>
            </li>
            <li class="${this.getStepClass('payment')}" data-step="payment">
              <span class="step-number">5</span>
              <span class="step-label">${t.stepPayment || 'Payment'}</span>
            </li>
            <li class="${this.getStepClass('confirmation')}" data-step="confirmation">
              <span class="step-number">6</span>
              <span class="step-label">${t.stepConfirmation || 'Confirmation'}</span>
            </li>
          </ol>
        </div>

        <div class="booking-engine__content">
          <div class="booking-engine__main">
            <div id="booking-step-experience" class="booking-step ${this.state.step === 'experience' ? 'active' : ''}" role="tabpanel">
              ${this.renderExperienceStep()}
            </div>
            <div id="booking-step-date" class="booking-step ${this.state.step === 'date' ? 'active' : ''}" role="tabpanel">
              ${this.renderDateStep()}
            </div>
            <div id="booking-step-guests" class="booking-step ${this.state.step === 'guests' ? 'active' : ''}" role="tabpanel">
              ${this.renderGuestsStep()}
            </div>
            <div id="booking-step-extras" class="booking-step ${this.state.step === 'extras' ? 'active' : ''}" role="tabpanel">
              ${this.renderExtrasStep()}
            </div>
            <div id="booking-step-payment" class="booking-step ${this.state.step === 'payment' ? 'active' : ''}" role="tabpanel">
              ${this.renderPaymentStep()}
            </div>
            <div id="booking-step-confirmation" class="booking-step ${this.state.step === 'confirmation' ? 'active' : ''}" role="tabpanel">
              ${this.renderConfirmationStep()}
            </div>
          </div>

          <aside class="booking-engine__summary" aria-label="${t.summary || 'Booking summary'}">
            <div class="summary-header">
              <h3>${t.yourBooking || 'Your Booking'}</h3>
              <span class="summary-total" id="summary-total">${this.formatPrice(this.state.pricing?.total || 0)}</span>
            </div>
            <div class="summary-details" id="summary-details">
              ${this.renderSummaryDetails()}
            </div>
            <div class="summary-actions">
              <button class="btn btn-primary btn-full" id="btn-next" data-action="next" ${this.isNextDisabled() ? 'disabled' : ''}>
                ${this.getNextButtonText()}
              </button>
              <button class="btn btn-outline btn-full" id="btn-prev" data-action="prev" ${this.state.step === 'experience' ? 'hidden' : ''}>
                ${t.back || 'Back'}
              </button>
            </div>
            <div class="summary-trust">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span>${t.secureBooking || 'Secure booking • Free cancellation 48h'}</span>
            </div>
          </aside>
        </div>

        <div class="booking-engine__modal" id="booking-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" hidden>
          <div class="modal-backdrop" data-modal-close></div>
          <div class="modal-content">
            <header class="modal-header">
              <h3 id="modal-title"></h3>
              <button class="modal-close" aria-label="${t.close || 'Close'}" data-modal-close>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </header>
            <div class="modal-body" id="modal-body"></div>
          </div>
        </div>
      </section>
    `;

    this.bindStepNavigation();
  }

  getStepClass(step) {
    const steps = ['experience', 'date', 'guests', 'extras', 'payment', 'confirmation'];
    const currentIndex = steps.indexOf(this.state.step);
    const stepIndex = steps.indexOf(step);

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'active';
    return '';
  }

  getNextButtonText() {
    const t = this.translations[this.currentLang]?.booking || {};
    const texts = {
      experience: t.selectExperience || 'Select Experience',
      date: t.selectDate || 'Select Date',
      guests: t.setGuests || 'Set Guests',
      extras: t.addExtras || 'Add Extras',
      payment: t.payNow || `Pay ${this.formatPrice(this.state.pricing?.total || 0)}`,
      confirmation: t.done || 'Done',
    };
    return texts[this.state.step] || t.next || 'Next';
  }

  isNextDisabled() {
    switch (this.state.step) {
    case 'experience': return !this.state.experience;
    case 'date': return !this.state.date;
    case 'guests': return this.state.guests.adults < 1;
    case 'extras': return false;
    case 'payment': return !this.state.payment;
    case 'confirmation': return true;
    default: return true;
    }
  }

  bindStepNavigation() {
    const nextBtn = this.container.querySelector('#btn-next');
    const prevBtn = this.container.querySelector('#btn-prev');

    nextBtn?.addEventListener('click', () => this.nextStep());
    prevBtn?.addEventListener('click', () => this.prevStep());

    // Keyboard navigation
    this.container.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === nextBtn) this.nextStep();
      if (e.key === 'Enter' && e.target === prevBtn) this.prevStep();
    });
  }

  nextStep() {
    const steps = ['experience', 'date', 'guests', 'extras', 'payment', 'confirmation'];
    const currentIndex = steps.indexOf(this.state.step);

    if (currentIndex < steps.length - 1) {
      // Validate current step
      if (!this.validateStep(this.state.step)) return;

      this.state.step = steps[currentIndex + 1];
      this.saveState();
      this.renderStep(this.state.step);
      this.scrollToStep(this.state.step);
    }
  }

  prevStep() {
    const steps = ['experience', 'date', 'guests', 'extras', 'payment', 'confirmation'];
    const currentIndex = steps.indexOf(this.state.step);

    if (currentIndex > 0) {
      this.state.step = steps[currentIndex - 1];
      this.saveState();
      this.renderStep(this.state.step);
      this.scrollToStep(this.state.step);
    }
  }

  validateStep(step) {
    switch (step) {
    case 'experience': return !!this.state.experience;
    case 'date': return !!this.state.date;
    case 'guests': return this.state.guests.adults >= 1;
    case 'payment': return !!this.state.payment;
    default: return true;
    }
  }

  scrollToStep(step) {
    const element = this.container.querySelector(`#booking-step-${step}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  renderStep(step) {
    // Hide all steps
    this.container.querySelectorAll('.booking-step').forEach(el => {
      el.classList.remove('active');
      el.hidden = true;
    });

    // Show current step
    const currentStep = this.container.querySelector(`#booking-step-${step}`);
    if (currentStep) {
      currentStep.classList.add('active');
      currentStep.hidden = false;
    }

    // Update progress
    this.container.querySelectorAll('.progress-steps li').forEach(li => {
      li.className = this.getStepClass(li.dataset.step);
    });

    // Update summary
    this.renderSummary();
    this.updateNavigationButtons();

    // Re-bind events for the new step
    this.bindEvents();
  }

  updateNavigationButtons() {
    const nextBtn = this.container.querySelector('#btn-next');
    const prevBtn = this.container.querySelector('#btn-prev');

    if (nextBtn) {
      nextBtn.disabled = this.isNextDisabled();
      nextBtn.textContent = this.getNextButtonText();
    }
    if (prevBtn) {
      prevBtn.hidden = this.state.step === 'experience';
    }
  }

  renderSummary() {
    const detailsEl = this.container.querySelector('#summary-details');
    const totalEl = this.container.querySelector('#summary-total');

    if (detailsEl) detailsEl.innerHTML = this.renderSummaryDetails();
    if (totalEl) totalEl.textContent = this.formatPrice(this.state.pricing?.total || 0);
  }

  renderSummaryDetails() {
    if (!this.state.experience) {
      return '<p class="summary-empty">Select an experience to start</p>';
    }

    const exp = this.translations[this.currentLang]?.experiences?.items?.find(e => e.id === this.state.experience);
    const t = this.translations[this.currentLang]?.booking || {};

    let html = `
      <div class="summary-item">
        <span class="summary-label">${t.experience || 'Experience'}</span>
        <span class="summary-value">${exp?.title || this.state.experience}</span>
      </div>
    `;

    if (this.state.date) {
      const dateStr = new Date(this.state.date).toLocaleDateString(this.currentLang, {
        weekday: 'short', month: 'short', day: 'numeric'
      });
      html += `
        <div class="summary-item">
          <span class="summary-label">${t.date || 'Date'}</span>
          <span class="summary-value">${dateStr}</span>
        </div>
      `;
    }

    if (this.state.guests.adults > 0 || this.state.guests.children > 0) {
      html += `
        <div class="summary-item">
          <span class="summary-label">${t.guests || 'Guests'}</span>
          <span class="summary-value">
            ${this.state.guests.adults} ${t.adults || 'adults'}
            ${this.state.guests.children > 0 ? `, ${this.state.guests.children} ${t.children || 'children'}` : ''}
          </span>
        </div>
      `;
    }

    if (this.state.extras.length > 0) {
      const extrasLabels = {
        bbq: t.extraBbq || 'BBQ',
        snorkel: t.extraSnorkel || 'Snorkel gear',
        photo: t.extraPhoto || 'Photo package',
        vip: t.extraVip || 'VIP upgrade',
        drone: t.extraDrone || 'Drone video',
      };
      html += `
        <div class="summary-item">
          <span class="summary-label">${t.extras || 'Extras'}</span>
          <span class="summary-value">${this.state.extras.map(e => extrasLabels[e] || e).join(', ')}</span>
        </div>
      `;
    }

    if (this.state.pricing) {
      html += `
        <div class="summary-divider"></div>
        <div class="summary-breakdown">
          <div class="summary-row">
            <span>${t.subtotal || 'Subtotal'}</span>
            <span>${this.formatPrice(this.state.pricing.subtotal)}</span>
          </div>
          ${this.state.pricing.extrasTotal > 0 ? `
            <div class="summary-row">
              <span>${t.extras || 'Extras'}</span>
              <span>${this.formatPrice(this.state.pricing.extrasTotal)}</span>
            </div>
          ` : ''}
          ${this.state.pricing.discount > 0 ? `
            <div class="summary-row discount">
              <span>${this.state.pricing.discountLabel}</span>
              <span>-${this.formatPrice(this.state.pricing.discount)}</span>
            </div>
          ` : ''}
          <div class="summary-row total">
            <span>${t.total || 'Total'}</span>
            <span>${this.formatPrice(this.state.pricing.total)}</span>
          </div>
        </div>
      `;
    }

    return html;
  }

  // ========== STEP RENDERERS ==========

  renderExperienceStep() {
    const experiences = this.translations[this.currentLang]?.experiences?.items || [];
    const t = this.translations[this.currentLang]?.booking || {};

    return `
      <h2 class="step-title">${t.chooseExperience || 'Choose your experience'}</h2>
      <p class="step-subtitle">${t.chooseExperienceDesc || 'Select the sailing adventure that suits you best'}</p>

      <div class="experience-grid" role="list">
        ${experiences.map(exp => `
          <article class="experience-card ${this.state.experience === exp.id ? 'selected' : ''}" role="listitem" data-experience="${exp.id}" tabindex="0">
            <div class="experience-card__image" aria-hidden="true">
              <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="400" height="300" fill="url(#seaGradient)"/>
                <defs>
                  <linearGradient id="seaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop stop-color="${exp.id === 'sunset' ? '#F59E0B' : '#0E7490'}"/>
                    <stop offset="1" stop-color="${exp.id === 'sunset' ? '#E11D48' : '#062b3c'}"/>
                  </linearGradient>
                </defs>
                <path d="M100 200 L100 120 180 100 280 160 380 140 450 200H50Z" fill="#062b3c" opacity="0.9"/>
                <path d="M350 210 V100 L250 140 190 190 120 180 80 210Z" fill="#062b3c" opacity="0.9"/>
                <rect x="100" y="100" width="250" height="20" fill="#B8935A" rx="2"/>
                <line x1="200" y1="100" x2="200" y2="40" stroke="#B8935A" stroke-width="3"/>
                <polygon points="200,40 220,70 180,70" fill="#FFFFFF" opacity="0.9"/>
              </svg>
            </div>
            <div class="experience-card__content">
              <span class="experience-badge">${exp.duration}</span>
              <h3 class="experience-title">${exp.title}</h3>
              <p class="experience-description">${exp.description}</p>

              <ul class="experience-highlights">
                ${exp.highlights.map(h => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg> ${h}</li>`).join('')}
              </ul>

              <div class="experience-footer">
                <span class="experience-price">${exp.price}</span>
                <button class="btn btn-primary experience-select" data-action="select-experience" data-experience="${exp.id}" ${this.state.experience === exp.id ? 'disabled' : ''}>
                  ${this.state.experience === exp.id ? (t.selected || 'Selected') : (t.select || 'Select')}
                </button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  renderDateStep() {
    const t = this.translations[this.currentLang]?.booking || {};
    const availability = this.cache.get(`${this.state.experience}_all`);

    if (!availability) {
      return `
        <div class="loading-state">
          <div class="spinner" aria-hidden="true"></div>
          <p>${t.loadingAvailability || 'Loading availability...'}</p>
        </div>
      `;
    }

    const days = availability.availability;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Group by month
    const months = {};
    Object.entries(days).forEach(([dateStr, data]) => {
      if (data.available > 0) {
        const date = new Date(dateStr);
        const monthKey = date.toLocaleDateString(this.currentLang, { year: 'numeric', month: 'long' });
        if (!months[monthKey]) months[monthKey] = [];
        months[monthKey].push({ date: dateStr, ...data });
      }
    });

    return `
      <h2 class="step-title">${t.selectDate || 'Select your date'}</h2>
      <p class="step-subtitle">${t.selectDateDesc || 'Choose a departure date. Green = available, Red = full'}</p>

      <div class="calendar-container">
        ${Object.entries(months).map(([monthName, days]) => `
          <div class="calendar-month">
            <h3 class="calendar-month-title">${monthName}</h3>
            <div class="calendar-grid" role="grid" aria-label="${monthName}">
              <div class="calendar-weekdays">
                ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<span>${d.substring(0, 3)}</span>`).join('')}
              </div>
              <div class="calendar-days">
                ${this.renderCalendarDays(days, today)}
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="calendar-legend">
        <span class="legend-item available"><span class="legend-color"></span>${t.available || 'Available'}</span>
        <span class="legend-item limited"><span class="legend-color limited"></span>${t.limited || 'Limited'}</span>
        <span class="legend-item full"><span class="legend-color full"></span>${t.full || 'Full'}</span>
        <span class="legend-item selected"><span class="legend-color selected"></span>${t.selected || 'Selected'}</span>
      </div>
    `;
  }

  renderCalendarDays(availableDays, today) {
    // Simplified: just render available days as a list for now
    // Full calendar grid would be more complex
    return availableDays.slice(0, 30).map(({ date, available, capacity, price, _isWeekend, _isHighSeason, _departureTimes }) => {
      const dateObj = new Date(date);
      const isToday = dateObj.getTime() === today.getTime();
      const isSelected = this.state.date === date;
      const isPast = dateObj < today;

      let statusClass = 'available';
      let statusText = `${available}/${capacity}`;

      if (isPast || available === 0) {
        statusClass = 'full';
        statusText = this.t('full') || 'Full';
      } else if (available < capacity * 0.3) {
        statusClass = 'limited';
      }

      return `
        <button
          class="calendar-day ${statusClass} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}"
          data-date="${date}"
          ${isPast || available === 0 ? 'disabled' : ''}
          aria-label="${dateObj.toLocaleDateString(this.currentLang, { weekday: 'long', month: 'long', day: 'numeric' })} - ${statusText}"
        >
          <span class="day-number">${dateObj.getDate()}</span>
          <span class="day-status">${statusText}</span>
          <span class="day-price">${this.formatPrice(price)}</span>
        </button>
      `;
    }).join('');
  }

  renderGuestsStep() {
    const t = this.translations[this.currentLang]?.booking || {};

    return `
      <h2 class="step-title">${t.setGuests || 'How many people?'}</h2>
      <p class="step-subtitle">${t.setGuestsDesc || 'Select the number of adults, children, and infants'}</p>

      <div class="guests-selector">
        <div class="guest-counter">
          <label for="guests-adults">${t.adults || 'Adults'} <span class="required" aria-hidden="true">*</span></label>
          <div class="counter">
            <button class="counter-btn" data-action="decrement" data-field="adults" aria-label="${t.decrease || 'Decrease'}">−</button>
            <input type="number" id="guests-adults" value="${this.state.guests.adults}" min="1" max="20" readonly aria-label="${t.adults || 'Adults'}">
            <button class="counter-btn" data-action="increment" data-field="adults" aria-label="${t.increase || 'Increase'}">+</button>
          </div>
        </div>

        <div class="guest-counter">
          <label for="guests-children">${t.children || 'Children (4-12)'}</label>
          <div class="counter">
            <button class="counter-btn" data-action="decrement" data-field="children" aria-label="${t.decrease || 'Decrease'}">−</button>
            <input type="number" id="guests-children" value="${this.state.guests.children}" min="0" max="10" readonly aria-label="${t.children || 'Children'}">
            <button class="counter-btn" data-action="increment" data-field="children" aria-label="${t.increase || 'Increase'}">+</button>
          </div>
          <p class="guest-note">${t.childrenNote || '50% discount for children 4-12'}</p>
        </div>

        <div class="guest-counter">
          <label for="guests-infants">${t.infants || 'Infants (0-3)'}</label>
          <div class="counter">
            <button class="counter-btn" data-action="decrement" data-field="infants" aria-label="${t.decrease || 'Decrease'}">−</button>
            <input type="number" id="guests-infants" value="${this.state.guests.infants}" min="0" max="5" readonly aria-label="${t.infants || 'Infants'}">
            <button class="counter-btn" data-action="increment" data-field="infants" aria-label="${t.increase || 'Increase'}">+</button>
          </div>
          <p class="guest-note">${t.infantsNote || 'Free for infants 0-3'}</p>
        </div>
      </div>

      <div class="guests-summary">
        <h4>${t.summary || 'Summary'}</h4>
        <p>${this.state.guests.adults} ${t.adults || 'adults'}${this.state.guests.children > 0 ? `, ${this.state.guests.children} ${t.children || 'children'}` : ''}${this.state.guests.infants > 0 ? `, ${this.state.guests.infants} ${t.infants || 'infants'}` : ''}</p>
      </div>
    `;
  }

  renderExtrasStep() {
    const t = this.translations[this.currentLang]?.booking || {};

    const extras = [
      { id: 'bbq', title: t.extraBbq || 'BBQ Lunch', desc: t.extraBbqDesc || 'Grilled seafood & meat with sides', price: 15, icon: '🍖' },
      { id: 'snorkel', title: t.extraSnorkel || 'Snorkel Gear', desc: t.extraSnorkelDesc || 'Mask, snorkel, and fins', price: 10, icon: '🤿' },
      { id: 'photo', title: t.extraPhoto || 'Photo Package', desc: t.extraPhotoDesc || 'Professional photos & video', price: 25, icon: '📸' },
      { id: 'vip', title: t.extraVip || 'VIP Upgrade', desc: t.extraVipDesc || 'Premium seats, welcome drink, priority', price: 50, icon: '👑' },
      { id: 'drone', title: t.extraDrone || 'Drone Video', desc: t.extraDroneDesc || 'Aerial footage of your experience', price: 35, icon: '🚁' },
    ];

    return `
      <h2 class="step-title">${t.addExtras || 'Add extras to your experience'}</h2>
      <p class="step-subtitle">${t.addExtrasDesc || 'Enhance your sailing adventure with these options'}</p>

      <div class="extras-grid">
        ${extras.map(extra => `
          <label class="extra-card ${this.state.extras.includes(extra.id) ? 'selected' : ''}" data-extra="${extra.id}">
            <input type="checkbox" value="${extra.id}" ${this.state.extras.includes(extra.id) ? 'checked' : ''} aria-label="${extra.title}">
            <div class="extra-icon" aria-hidden="true">${extra.icon}</div>
            <div class="extra-content">
              <h4 class="extra-title">${extra.title}</h4>
              <p class="extra-desc">${extra.desc}</p>
            </div>
            <div class="extra-price">
              <span class="price-per">${this.formatPrice(extra.price)}</span>
              <span class="price-unit">/person</span>
            </div>
          </label>
        `).join('')}
      </div>

      <div class="extras-summary">
        <h4>${t.selectedExtras || 'Selected extras'}</h4>
        ${this.state.extras.length > 0 ? `
          <ul>
            ${this.state.extras.map(extra => {
    const e = extras.find(x => x.id === extra);
    return `<li>${e?.title || extra} - ${this.formatPrice(e?.price || 0)} ${t.perPerson || '/person'}</li>`;
  }).join('')}
          </ul>
        ` : `<p class="empty">${t.noExtrasSelected || 'No extras selected'}</p>`}
      </div>
    `;
  }

  renderPaymentStep() {
    const t = this.translations[this.currentLang]?.booking || {};

    if (!this.state.pricing) {
      return `<div class="loading-state"><p>${t.calculating || 'Calculating total...'}</p></div>`;
    }

    const pricing = this.state.pricing;

    return `
      <h2 class="step-title">${t.payment || 'Payment'}</h2>
      <p class="step-subtitle">${t.paymentDesc || 'Complete your booking securely'}</p>

      <div class="payment-methods" role="radiogroup" aria-label="${t.paymentMethod || 'Payment method'}">
        <label class="payment-method ${this.state.payment?.method === 'whatsapp' ? 'selected' : ''}" data-method="whatsapp">
          <input type="radio" name="payment-method" value="whatsapp" ${this.state.payment?.method === 'whatsapp' ? 'checked' : ''} aria-label="${t.payWhatsApp || 'Pay via WhatsApp'}">
          <div class="method-content">
            <svg viewBox="0 0 24 24" fill="#25D366" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378 9.86 9.86 0 0 1-1.626-5.281 9.876 9.876 0 0 1 4.65-5.955 9.874 9.874 0 0 1 5.276-1.342 9.868 9.868 0 0 1 3.527.87c1.713.6 3.213 1.873 4.38 3.736a9.87 9.87 0 0 1 .944 5.347 9.87 9.87 0 0 1-2.167 4.803 9.867 9.867 0 0 1-5.083 1.697 9.867 9.867 0 0 1-3.466-.947c-.661-.247-1.26-.447-1.787-.588-.461-.125-.912-.226-1.33-.272-.657-.067-1.083-.104-1.437-.104-.38 0-.789.04-1.172.117"/></svg>
            <span>${t.payWhatsApp || 'WhatsApp Payment'}</span>
            <span class="method-desc">${t.payWhatsAppDesc || 'Secure link sent to your WhatsApp'}</span>
          </div>
        </label>

        <label class="payment-method ${this.state.payment?.method === 'card' ? 'selected' : ''}" data-method="card">
          <input type="radio" name="payment-method" value="card" ${this.state.payment?.method === 'card' ? 'checked' : ''} aria-label="${t.payCard || 'Credit/Debit Card'}">
          <div class="method-content">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            <span>${t.payCard || 'Credit/Debit Card'}</span>
            <span class="method-desc">${t.payCardDesc || 'Visa, Mastercard, Amex via secure gateway'}</span>
          </div>
        </label>

        <label class="payment-method ${this.state.payment?.method === 'bank' ? 'selected' : ''}" data-method="bank">
          <input type="radio" name="payment-method" value="bank" ${this.state.payment?.method === 'bank' ? 'checked' : ''} aria-label="${t.payBank || 'Bank Transfer'}">
          <div class="method-content">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"/><path d="M8 12h8"/></svg>
            <span>${t.payBank || 'Bank Transfer'}</span>
            <span class="method-desc">${t.payBankDesc || 'Manual transfer, booking held 24h'}</span>
          </div>
        </label>
      </div>

      ${this.state.payment?.method === 'card' ? this.renderCardForm() : ''}

      <div class="payment-total">
        <div class="total-row">
          <span>${t.total || 'Total'}</span>
          <span class="total-amount">${this.formatPrice(pricing.total)} ${pricing.currency}</span>
        </div>
        <button class="btn btn-primary btn-full btn-pay" id="btn-pay" data-action="pay" ${!this.state.payment?.method ? 'disabled' : ''}>
          ${t.payNow || 'Pay Now'} ${this.formatPrice(pricing.total)}
        </button>
        <p class="payment-security">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          ${t.securePayment || 'Secure payment • PCI DSS compliant • 3D Secure'}
        </p>
      </div>
    `;
  }

  renderCardForm() {
    const t = this.translations[this.currentLang]?.booking || {};

    return `
      <div class="card-form" id="card-form">
        <h4>${t.cardDetails || 'Card Details'}</h4>

        <div class="form-row">
          <div class="form-group">
            <label for="card-name">${t.cardName || 'Name on Card'}</label>
            <input type="text" id="card-name" name="cardName" required autocomplete="cc-name" placeholder="${t.cardNamePlaceholder || 'John Doe'}">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="card-number">${t.cardNumber || 'Card Number'}</label>
            <input type="text" id="card-number" name="cardNumber" required autocomplete="cc-number" placeholder="4242 4242 4242 4242" maxlength="19" data-format="card">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="card-expiry">${t.cardExpiry || 'Expiry'}</label>
            <input type="text" id="card-expiry" name="cardExpiry" required autocomplete="cc-exp" placeholder="MM/YY" maxlength="5" data-format="expiry">
          </div>
          <div class="form-group">
            <label for="card-cvc">${t.cardCVC || 'CVC'}</label>
            <input type="text" id="card-cvc" name="cardCvc" required autocomplete="cc-csc" placeholder="123" maxlength="4" data-format="cvc">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="card-email">${t.email || 'Email for receipt'}</label>
            <input type="email" id="card-email" name="cardEmail" required autocomplete="email" placeholder="${t.emailPlaceholder || 'you@example.com'}">
          </div>
        </div>
      </div>
    `;
  }

  renderConfirmationStep() {
    const t = this.translations[this.currentLang]?.booking || {};
    const booking = this.state.confirmation;

    if (!booking) {
      return `<div class="loading-state"><p>${t.preparingConfirmation || 'Preparing confirmation...'}</p></div>`;
    }

    const exp = this.translations[this.currentLang]?.experiences?.items?.find(e => e.id === booking.experience);
    const dateStr = new Date(booking.date).toLocaleDateString(this.currentLang, {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    return `
      <div class="confirmation-success">
        <div class="success-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <h2>${t.confirmed || 'Booking Confirmed!'}</h2>
        <p class="confirmation-ref">${t.bookingRef || 'Reference'}: <strong>${booking.id}</strong></p>
      </div>

      <div class="confirmation-details">
        <h3>${t.bookingDetails || 'Booking Details'}</h3>
        <dl class="details-list">
          <div><dt>${t.experience || 'Experience'}</dt><dd>${exp?.title || booking.experience}</dd></div>
          <div><dt>${t.date || 'Date'}</dt><dd>${dateStr}</dd></div>
          <div><dt>${t.time || 'Time'}</dt><dd>${booking.departureTime}</dd></div>
          <div><dt>${t.guests || 'Guests'}</dt><dd>${booking.guests.adults} ${t.adults || 'adults'}${booking.guests.children > 0 ? `, ${booking.guests.children} ${t.children || 'children'}` : ''}</dd></div>
          <div><dt>${t.total || 'Total Paid'}</dt><dd>${this.formatPrice(booking.pricing.total)} ${booking.pricing.currency}</dd></div>
          <div><dt>${t.paymentMethod || 'Payment Method'}</dt><dd>${this.getPaymentMethodLabel(booking.payment.method)}</dd></div>
          <div><dt>${t.transactionId || 'Transaction ID'}</dt><dd>${booking.payment.transactionId}</dd></div>
        </dl>
      </div>

      <div class="confirmation-actions">
        <a href="${this.state.confirmationUrls?.whatsapp || '#'}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-full">
          <svg viewBox="0 0 24 24" fill="#25D366" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378 9.86 9.86 0 0 1-1.626-5.281 9.876 9.876 0 0 1 4.65-5.955 9.874 9.874 0 0 1 5.276-1.342 9.868 9.868 0 0 1 3.527.87c1.713.6 3.213 1.873 4.38 3.736a9.87 9.87 0 0 1 .944 5.347 9.87 9.87 0 0 1-2.167 4.803 9.867 9.867 0 0 1-5.083 1.697 9.867 9.867 0 0 1-3.466-.947c-.661-.247-1.26-.447-1.787-.588-.461-.125-.912-.226-1.33-.272-.657-.067-1.083-.104-1.437-.104-.38 0-.789.04-1.172.117"/></svg>
          ${t.sendWhatsApp || 'Send to WhatsApp'}
        </a>
        <a href="${this.state.confirmationUrls?.email || '#'}" class="btn btn-outline btn-full">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
          ${t.sendEmail || 'Send to Email'}
        </a>
        <button class="btn btn-secondary btn-full" data-action="download-pdf">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          ${t.downloadPDF || 'Download PDF'}
        </button>
      </div>

      <div class="confirmation-next-steps">
        <h4>${t.nextSteps || 'What happens next?'}</h4>
        <ol>
          <li>${t.step1 || 'You\'ll receive a confirmation email and WhatsApp message within 5 minutes'}</li>
          <li>${t.step2 || 'Arrive 30 minutes before departure at your boarding point'}</li>
          <li>${t.step3 || 'Bring your ID and this confirmation (digital or printed)'}</li>
          <li>${t.step4 || 'Free cancellation up to 48 hours before departure'}</li>
        </ol>
      </div>
    `;
  }

  getPaymentMethodLabel(method) {
    const labels = {
      whatsapp: 'WhatsApp Payment',
      card: 'Credit/Debit Card',
      bank: 'Bank Transfer',
    };
    return labels[method] || method;
  }

  // ========== EVENT BINDING ==========

  bindEvents() {
    // Experience selection
    this.container.querySelectorAll('[data-action="select-experience"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectExperience(e.currentTarget.dataset.experience);
      });
    });

    // Date selection
    this.container.querySelectorAll('.calendar-day:not(.past):not(.full)').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectDate(e.currentTarget.dataset.date);
      });
    });

    // Guest counters
    this.container.querySelectorAll('.counter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        const field = e.currentTarget.dataset.field;
        const current = this.state.guests[field];
        const min = field === 'adults' ? 1 : 0;
        const max = field === 'adults' ? 20 : (field === 'children' ? 10 : 5);

        let newValue = current + (action === 'increment' ? 1 : -1);
        newValue = Math.max(min, Math.min(max, newValue));

        this.updateGuests({ [field]: newValue });
      });
    });

    // Extras
    this.container.querySelectorAll('.extra-card input[type="checkbox"]').forEach(input => {
      input.addEventListener('change', (e) => {
        this.toggleExtra(e.target.value);
      });
    });

    // Payment method
    this.container.querySelectorAll('[name="payment-method"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.state.payment = { ...this.state.payment, method: e.target.value };
        this.saveState();
        this.renderStep('payment');
      });
    });

    // Card form formatting
    this.bindCardFormatting();

    // Pay button
    const payBtn = this.container.querySelector('#btn-pay');
    payBtn?.addEventListener('click', () => this.handlePayment());

    // Confirmation actions
    this.container.querySelector('[data-action="download-pdf"]')?.addEventListener('click', () => this.downloadPDF());
  }

  bindCardFormatting() {
    const cardNumber = this.container.querySelector('#card-number');
    const cardExpiry = this.container.querySelector('#card-expiry');
    const cardCvc = this.container.querySelector('#card-cvc');

    cardNumber?.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      value = value.replace(/(.{4})/g, '$1 ').trim();
      e.target.value = value.substring(0, 19);
    });

    cardExpiry?.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      if (value.length >= 2) value = value.substring(0, 2) + '/' + value.substring(2, 4);
      e.target.value = value.substring(0, 5);
    });

    cardCvc?.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').substring(0, 4);
    });
  }

  async handlePayment() {
    if (!this.validatePaymentForm()) return;

    const payBtn = this.container.querySelector('#btn-pay');
    payBtn.disabled = true;
    payBtn.innerHTML = '<span class="spinner"></span> Processing...';

    try {
      const paymentData = {
        method: this.state.payment.method,
        amount: this.state.pricing.total,
        currency: this.state.pricing.currency,
        cardDetails: this.state.payment.method === 'card' ? this.getCardFormData() : null,
        email: this.getCardFormData()?.email,
      };

      await this.processPayment(paymentData);
    } catch (error) {
      payBtn.disabled = false;
      payBtn.textContent = this.getNextButtonText();
      this.showError(error.message);
    }
  }

  validatePaymentForm() {
    if (!this.state.payment?.method) {
      this.showError('Please select a payment method');
      return false;
    }

    if (this.state.payment.method === 'card') {
      const cardNumber = this.container.querySelector('#card-number')?.value;
      const cardExpiry = this.container.querySelector('#card-expiry')?.value;
      const cardCvc = this.container.querySelector('#card-cvc')?.value;
      const cardName = this.container.querySelector('#card-name')?.value;
      const cardEmail = this.container.querySelector('#card-email')?.value;

      if (!cardNumber || cardNumber.replace(/\s/g, '').length < 15) {
        this.showError('Invalid card number');
        return false;
      }
      if (!cardExpiry || !/^\d{2}\/\d{2}$/.test(cardExpiry)) {
        this.showError('Invalid expiry date');
        return false;
      }
      if (!cardCvc || cardCvc.length < 3) {
        this.showError('Invalid CVC');
        return false;
      }
      if (!cardName.trim()) {
        this.showError('Name on card is required');
        return false;
      }
      if (!cardEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cardEmail)) {
        this.showError('Valid email is required');
        return false;
      }
    }

    return true;
  }

  getCardFormData() {
    return {
      name: this.container.querySelector('#card-name')?.value,
      number: this.container.querySelector('#card-number')?.value.replace(/\s/g, ''),
      expiry: this.container.querySelector('#card-expiry')?.value,
      cvc: this.container.querySelector('#card-cvc')?.value,
      email: this.container.querySelector('#card-email')?.value,
    };
  }

  showError(message) {
    // Remove existing errors
    this.container.querySelectorAll('.error-toast').forEach(el => el.remove());

    const toast = document.createElement('div');
    toast.className = 'error-toast';
    toast.setAttribute('role', 'alert');
    toast.textContent = message;
    this.container.appendChild(toast);

    setTimeout(() => toast.remove(), 5000);
  }

  async downloadPDF() {
    // In production: use jsPDF or server-side PDF generation
    const t = this.translations[this.currentLang]?.booking || {};
    this.showError(t.pdfNotAvailable || 'PDF download coming soon');
  }

  // ========== UTILITIES ==========

  formatPrice(amount) {
    return new Intl.NumberFormat(this.currentLang === 'ES' ? 'es-ES' : 'en-US', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(amount).replace('€', '').trim();
  }

  t(key) {
    return this.translations[this.currentLang]?.booking?.[key] || key;
  }

  onLanguageChange(lang) {
    this.currentLang = lang;
    this.render();
    this.bindEvents();
  }

  destroy() {
    this.container.innerHTML = '';
    this.eventListeners.clear();
  }
}

// Auto-initialize
document.addEventListener('DOMContentLoaded', () => {
  const containers = document.querySelectorAll('[data-booking-engine]');
  containers.forEach(container => {
    window.BookingEngineInstance = new BookingEngine(container, window.TRANSLATIONS || {}, document.documentElement.lang || 'es');
  });
});

export { BookingEngine };