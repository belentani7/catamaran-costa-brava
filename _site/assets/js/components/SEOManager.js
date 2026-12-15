/* ==========================================================================
   Catamaran Costa Brava — SEO Manager
   Dynamic meta tags, JSON-LD, sitemap generation, structured data, performance monitoring
   ========================================================================== */

class SEOManager {
  constructor(options = {}) {
    this.siteConfig = options.siteConfig || {};
    this.defaultLocale = options.defaultLocale || 'es';
    this.locales = options.locales || ['es', 'ca', 'en', 'fr', 'de', 'it', 'pt', 'nl'];
    this.jsonLdCache = new Map();
    this.performanceObserver = null;
    this.init();
  }

  init() {
    // Set up dynamic meta tag updates
    this.setupMetaTagObservers();

    // Monitor Core Web Vitals
    this.monitorWebVitals();

    // Generate and inject JSON-LD
    this.injectStructuredData();

    // Set up hreflang management
    this.manageHreflang();

    // Performance monitoring
    this.monitorPerformance();
  }

  setupMetaTagObservers() {
    // Watch for SPA route changes and update meta tags
    if (window.navigation && window.navigation.addEventListener) {
      window.navigation.addEventListener('navigate', (e) => {
        this.updateMetaForRoute(e.destination.url);
      });
    }

    // Fallback for hash-based routing
    window.addEventListener('hashchange', () => {
      this.updateMetaForRoute(window.location.href);
    });

    window.addEventListener('popstate', () => {
      this.updateMetaForRoute(window.location.href);
    });
  }

  updateMetaForRoute(url) {
    try {
      const urlObj = new URL(url);
      const path = urlObj.pathname;
      const lang = this.extractLocale(path) || this.defaultLocale;
      const pageType = this.detectPageType(path);

      // Update document language
      document.documentElement.lang = lang;

      // Update meta tags
      this.updateMetaTags(pageType, lang, path);

      // Update JSON-LD
      this.updateJsonLd(pageType, lang, path);

      // Update hreflang
      this.updateHreflang(lang, path);

      // Update canonical
      this.updateCanonical(lang, path);

      // Dispatch event for analytics
      window.dispatchEvent(new CustomEvent('seo:route-change', {
        detail: { url, lang, pageType, path }
      }));
    } catch (error) {
      console.warn('[SEOManager] Failed to update meta for route:', error);
    }
  }

  extractLocale(path) {
    const match = path.match(/^\/(es|ca|en|fr|de|it|pt|nl)\//);
    return match ? match[1] : null;
  }

  detectPageType(path) {
    const cleanPath = path.replace(/^\/(es|ca|en|fr|de|it|pt|nl)/, '') || '/';

    if (cleanPath === '/' || cleanPath === '/index.html') return 'home';
    if (cleanPath.includes('/gracias')) return 'confirmation';
    if (cleanPath.includes('/404')) return '404';
    if (cleanPath.includes('/experiencias')) return 'experiences';
    if (cleanPath.includes('/embarque')) return 'boarding';
    if (cleanPath.includes('/faq')) return 'faq';
    if (cleanPath.includes('/contacto')) return 'contact';
    if (cleanPath.includes('/tripulacion')) return 'crew';
    if (cleanPath.includes('/testimonios')) return 'testimonials';
    if (cleanPath.includes('/newsletter')) return 'newsletter';
    return 'page';
  }

  updateMetaTags(pageType, lang, path) {
    const t = this.getTranslations(lang);
    const config = this.siteConfig[lang] || this.siteConfig[this.defaultLocale];

    const metaConfig = this.getMetaConfig(pageType, t, config, path);

    // Update or create meta tags
    Object.entries(metaConfig).forEach(([name, content]) => {
      if (name.startsWith('og:') || name.startsWith('twitter:')) {
        this.setMetaProperty(name, content);
      } else {
        this.setMetaName(name, content);
      }
    });

    // Update title
    document.title = metaConfig.title;
  }

  getMetaConfig(pageType, t, config, path) {
    const baseUrl = config.url || 'https://catamaran-costabrava.com';
    const fullUrl = `${baseUrl}${path}`;

    const configs = {
      home: {
        title: `${config.name} · ${config.tagline}`,
        description: config.description,
        'og:title': `${config.name} · ${config.tagline}`,
        'og:description': config.description,
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-image.jpg`,
        'twitter:card': 'summary_large_image',
        'twitter:title': `${config.name} · ${config.tagline}`,
        'twitter:description': config.description,
        'twitter:image': `${baseUrl}/og-image.jpg`,
      },
      experiences: {
        title: `${t.experiences?.title || 'Experiences'} · ${config.name}`,
        description: t.experiences?.subtitle || 'Choose your Mediterranean adventure',
        'og:title': `${t.experiences?.title || 'Experiences'} · ${config.name}`,
        'og:description': t.experiences?.subtitle || 'Choose your Mediterranean adventure',
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-experiences.jpg`,
      },
      boarding: {
        title: `${t.boarding?.title || 'Boarding Points'} · ${config.name}`,
        description: t.boarding?.subtitle || 'Depart from the best beaches in Lloret',
        'og:title': `${t.boarding?.title || 'Boarding Points'} · ${config.name}`,
        'og:description': t.boarding?.subtitle || 'Depart from the best beaches in Lloret',
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-boarding.jpg`,
      },
      contact: {
        title: `${t.contact?.title || 'Contact'} · ${config.name}`,
        description: t.contact?.subtitle || 'Get in touch to book your sailing experience',
        'og:title': `${t.contact?.title || 'Contact'} · ${config.name}`,
        'og:description': t.contact?.subtitle || 'Get in touch to book your sailing experience',
        'og:type': 'website',
        'og:url': fullUrl,
      },
      confirmation: {
        title: `${t.booking?.confirmed || 'Booking Confirmed'} · ${config.name}`,
        description: 'Your sailing experience has been booked successfully',
        'og:title': `${t.booking?.confirmed || 'Booking Confirmed'} · ${config.name}`,
        'og:description': 'Your sailing experience has been booked successfully',
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-confirmation.jpg`,
      },
      crew: {
        title: `${t.crew?.title || 'Our Crew'} · ${config.name}`,
        description: t.crew?.subtitle || 'Meet the professionals who make your experience unforgettable',
        'og:title': `${t.crew?.title || 'Our Crew'} · ${config.name}`,
        'og:description': t.crew?.subtitle || 'Meet the professionals who make your experience unforgettable',
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-crew.jpg`,
      },
      testimonials: {
        title: `${t.testimonials?.title || 'Testimonials'} · ${config.name}`,
        description: t.testimonials?.subtitle || 'What our customers say about their experience',
        'og:title': `${t.testimonials?.title || 'Testimonials'} · ${config.name}`,
        'og:description': t.testimonials?.subtitle || 'What our customers say about their experience',
        'og:type': 'website',
        'og:url': fullUrl,
      },
      newsletter: {
        title: `${t.newsletter?.title || 'Newsletter'} · ${config.name}`,
        description: t.newsletter?.subtitle || 'Stay updated with exclusive offers and news',
        'og:title': `${t.newsletter?.title || 'Newsletter'} · ${config.name}`,
        'og:description': t.newsletter?.subtitle || 'Stay updated with exclusive offers and news',
        'og:type': 'website',
        'og:url': fullUrl,
      },
      404: {
        title: 'Page Not Found · ' + config.name,
        description: 'The page you\'re looking for doesn\'t exist',
        'og:title': 'Page Not Found · ' + config.name,
        'og:description': 'The page you\'re looking for doesn\'t exist',
        'og:type': 'website',
        'og:url': fullUrl,
        'robots': 'noindex, nofollow',
      },
      page: {
        title: `${config.name} · ${config.tagline}`,
        description: config.description,
        'og:title': `${config.name} · ${config.tagline}`,
        'og:description': config.description,
        'og:type': 'website',
        'og:url': fullUrl,
        'og:image': `${baseUrl}/og-image.jpg`,
      },
    };

    // Determine page type config
    const pageConfig = configs[pageType] || configs.page;

    // Add common meta tags
    return {
      ...pageConfig,
      title: pageConfig.title,
      'theme-color': '#062b3c',
      'viewport': 'width=device-width, initial-scale=1',
      'format-detection': 'telephone=no',
      'mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-status-bar-style': 'default',
      'apple-mobile-web-app-title': 'Catamaran',
    };
  }

  getTranslations(lang) {
    // This would ideally come from a translations object
    // For now, return empty object - in real implementation, load from i18n system
    return window.TRANSLATIONS?.[lang] || {};
  }

  setMetaName(name, content) {
    if (!content) return;
    let meta = document.querySelector(`meta[name="${name}"]`);
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = name;
      document.head.appendChild(meta);
    }
    meta.content = content;
  }

  setMetaProperty(property, content) {
    if (!content) return;
    let meta = document.querySelector(`meta[property="${property}"]`);
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('property', property);
      document.head.appendChild(meta);
    }
    meta.content = content;
  }

  updateJsonLd(pageType, lang, path) {
    const jsonLd = this.generateJsonLd(pageType, lang, path);

    // Remove existing JSON-LD for this page type
    document.querySelectorAll(`script[type="application/ld+json"][data-page-type="${pageType}"]`).forEach(el => el.remove());

    // Inject new JSON-LD
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-page-type', pageType);
    script.textContent = JSON.stringify(jsonLd, null, 2);
    document.head.appendChild(script);
  }

  generateJsonLd(pageType, lang, path) {
    const config = this.siteConfig[lang] || this.siteConfig[this.defaultLocale];
    const baseUrl = config.url || 'https://catamaran-costabrava.com';
    const fullUrl = `${baseUrl}${path}`;

    const base = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: config.name,
      url: fullUrl,
      description: config.description,
      publisher: {
        '@type': 'Organization',
        name: config.name,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/logo.png`,
        },
        sameAs: [
          'https://www.facebook.com/catamarancostabrava',
          'https://www.instagram.com/catamarancostabrava',
          'https://twitter.com/catamarancosta',
        ],
      },
    };

    switch (pageType) {
    case 'home':
      return {
        ...base,
        '@type': 'TourOperator',
        name: config.name,
        description: config.description,
        url: baseUrl,
        telephone: config.phone,
        email: config.email,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Lloret de Mar',
          addressRegion: 'Catalunya',
          addressCountry: 'ES',
        },
        priceRange: '€€',
        currenciesAccepted: 'EUR',
        paymentAccepted: 'Cash, Credit Card, Bank Transfer',
        areaServed: 'Costa Brava',
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Sailing Experiences',
          offers: this.generateExperienceOffers(lang),
        },
      };

    case 'experiences':
      return {
        ...base,
        '@type': 'ItemList',
        name: 'Sailing Experiences',
        itemListElement: this.generateExperienceOffers(lang).map((offer, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: offer,
        })),
      };

    case 'boarding':
      return {
        ...base,
        '@type': 'ItemList',
        name: 'Boarding Points',
        itemListElement: this.generateBoardingOffers(lang).map((offer, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: offer,
        })),
      };

    case 'crew':
      return {
        ...base,
        '@type': 'Organization',
        name: config.name,
        employee: this.generateCrewMembers(lang),
      };

    case 'faq':
      return {
        ...base,
        '@type': 'FAQPage',
        mainEntity: this.generateFAQ(lang),
      };

    case 'confirmation':
      return {
        ...base,
        '@type': 'Order',
        orderNumber: 'BOOKING_REF',
        orderStatus: 'https://schema.org/OrderConfirmed',
        orderedItem: {
          '@type': 'Service',
          name: 'Sailing Experience',
          provider: {
            '@type': 'TourOperator',
            name: config.name,
          },
        },
      };

    default:
      return base;
    }
  }

  generateExperienceOffers(lang) {
    // In real implementation, load from translations
    const experiences = [
      {
        id: 'shared',
        name: { es: 'Tour Compartido en Catamarán', en: 'Shared Catamaran Tour' },
        description: { es: 'Salida de 3 horas por las calas turquesa de Lloret', en: '3-hour trip through Lloret\'s turquoise coves' },
        price: 48,
        duration: 'PT3H',
      },
      {
        id: 'private',
        name: { es: 'Charter Privado', en: 'Private Charter' },
        description: { es: 'Catamarán en exclusiva para tu grupo', en: 'Exclusive catamaran for your group' },
        price: 1200,
        duration: 'PT4H/PT8H',
      },
      {
        id: 'sunset',
        name: { es: 'Sunset & Chill', en: 'Sunset & Chill' },
        description: { es: 'Navegación al atardecer con copa de cava', en: 'Sunset sailing with cava' },
        price: 65,
        duration: 'PT2H30M',
      },
    ];

    return experiences.map(exp => ({
      '@type': 'Offer',
      name: exp.name[lang] || exp.name.es,
      description: exp.description[lang] || exp.description.es,
      price: exp.price,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      validFrom: new Date().toISOString().split('T')[0],
      category: 'tour',
      duration: exp.duration,
    }));
  }

  generateBoardingOffers(lang) {
    const ports = [
      {
        id: 'lloret',
        name: { es: 'Playa Grande — Lloret de Mar', en: 'Playa Grande — Lloret de Mar' },
        address: 'Paseo Marítimo, 17310 Lloret de Mar',
        geo: { latitude: 41.6983, longitude: 2.8486 },
      },
      {
        id: 'fenals',
        name: { es: 'Platja de Fenals', en: 'Platja de Fenals' },
        address: 'Carrer de la Riera, 17310 Lloret de Mar',
        geo: { latitude: 41.6956, longitude: 2.8311 },
      },
      {
        id: 'blanes',
        name: { es: 'Playa de S\'Abanell — Blanes', en: 'Playa de S\'Abanell — Blanes' },
        address: 'Avinguda del Mar, 17300 Blanes',
        geo: { latitude: 41.6717, longitude: 2.7933 },
      },
    ];

    return ports.map(port => ({
      '@type': 'Offer',
      name: port.name[lang] || port.name.es,
      description: `Boarding at ${port.name[lang] || port.name.es}`,
      availableAtOrFrom: {
        '@type': 'Place',
        name: port.name[lang] || port.name.es,
        address: {
          '@type': 'PostalAddress',
          streetAddress: port.address,
          addressLocality: 'Lloret de Mar',
          addressRegion: 'Catalunya',
          addressCountry: 'ES',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: port.geo.latitude,
          longitude: port.geo.longitude,
        },
      },
    }));
  }

  generateCrewMembers(lang) {
    const crew = [
      {
        id: 'captain-antonio',
        name: { es: 'Capitán Antonio Martínez', en: 'Captain Antonio Martinez' },
        role: { es: 'Patrón Principal', en: 'Head Skipper' },
        certifications: ['Yachtmaster', 'Sailing Instructor', 'Maritime First Aid'],
      },
      {
        id: 'laura',
        name: { es: 'Laura Sánchez', en: 'Laura Sanchez' },
        role: { es: 'Jefa de Tripulación', en: 'Chief Crew' },
        certifications: ['Marine Biologist', 'Snorkel Guide', 'Water Rescue'],
      },
    ];

    return crew.map(member => ({
      '@type': 'Person',
      name: member.name[lang] || member.name.es,
      jobTitle: member.role[lang] || member.role.es,
      worksFor: {
        '@type': 'Organization',
        name: 'Catamaran Costa Brava',
      },
      knowsAbout: member.certifications,
    }));
  }

  generateFAQ(lang) {
    const faqs = [
      {
        q: { es: '¿Qué incluye el precio?', en: 'What\'s included in the price?' },
        a: { es: 'Incluye patrón, combustible, seguro, bebida y snorkel', en: 'Includes skipper, fuel, insurance, drink and snorkel' },
      },
      {
        q: { es: '¿Hay que saber nadar?', en: 'Do I need to know how to swim?' },
        a: { es: 'No es obligatorio. Disponemos de chalecos salvavidas', en: 'Not mandatory. Life jackets provided' },
      },
    ];

    return faqs.map(faq => ({
      '@type': 'Question',
      name: faq.q[lang] || faq.q.es,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a[lang] || faq.a.es,
      },
    }));
  }

  updateHreflang(currentLang, path) {
    // Remove existing hreflang
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(el => el.remove());

    const config = this.siteConfig[this.defaultLocale];
    const baseUrl = config?.url || 'https://catamaran-costabrava.com';
    const cleanPath = path.replace(/^\/(es|ca|en|fr|de|it|pt|nl)\//, '') || '/';

    this.locales.forEach(lang => {
      const url = `${baseUrl}/${lang}${cleanPath}`;
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = lang;
      link.href = url;
      document.head.appendChild(link);
    });

    // x-default
    const defaultLink = document.createElement('link');
    defaultLink.rel = 'alternate';
    defaultLink.hreflang = 'x-default';
    defaultLink.href = `${baseUrl}/${this.defaultLocale}${cleanPath}`;
    document.head.appendChild(defaultLink);
  }

  updateCanonical(lang, path) {
    const config = this.siteConfig[this.defaultLocale];
    const baseUrl = config?.url || 'https://catamaran-costabrava.com';
    const cleanPath = path.replace(/^\/(es|ca|en|fr|de|it|pt|nl)\//, '') || '/';
    const canonicalUrl = `${baseUrl}/${lang}${cleanPath}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }

  manageHreflang() {
    // Initial setup
    const path = window.location.pathname;
    const lang = this.extractLocale(path) || this.defaultLocale;
    this.updateHreflang(lang, path);
  }

  monitorWebVitals() {
    if (!('PerformanceObserver' in window)) return;

    // LCP
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        this.reportWebVital('LCP', lastEntry.startTime);
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // The browser may not support this observer type.
    }

    // FID
    try {
      const fidObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          this.reportWebVital('FID', entry.processingStart - entry.startTime);
        });
      });
      fidObserver.observe({ type: 'first-input', buffered: true });
    } catch {
      // The browser may not support this observer type.
    }

    // CLS
    try {
      let clsValue = 0;
      const clsObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          if (!entry.hadRecentInput) {
            clsValue += entry.value;
            this.reportWebVital('CLS', clsValue);
          }
        });
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // The browser may not support this observer type.
    }

    // TTFB
    try {
      const navObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          this.reportWebVital('TTFB', entry.responseStart - entry.requestStart);
        });
      });
      navObserver.observe({ type: 'navigation', buffered: true });
    } catch {
      // The browser may not support this observer type.
    }
  }

  reportWebVital(name, value) {
    // Intentional: web vitals logging for debugging
    // console.debug(`[Web Vitals] ${name}: ${typeof value === 'number' ? value.toFixed(2) : value}`);

    // Send to analytics
    if (window.gtag) {
      window.gtag('event', 'web_vital', {
        metric_name: name,
        metric_value: Math.round(value),
        metric_delta: Math.round(value),
      });
    }

    // Dispatch event
    window.dispatchEvent(new CustomEvent('web-vital', {
      detail: { name, value }
    }));
  }

  monitorPerformance() {
    // Monitor long tasks
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.duration > 50) {
              console.warn('[Performance] Long task:', entry.duration, 'ms', entry.name);
              window.dispatchEvent(new CustomEvent('performance:long-task', {
                detail: { duration: entry.duration, name: entry.name }
              }));
            }
          });
        });
        observer.observe({ type: 'longtask', buffered: true });
      } catch {
        // Long-task observers are optional browser diagnostics.
      }
    }

    // Monitor resource timing
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.duration > 1000) {
              console.warn('[Performance] Slow resource:', entry.name, entry.duration, 'ms');
            }
          });
        });
        observer.observe({ type: 'resource', buffered: true });
      } catch {
        // Resource observers are optional browser diagnostics.
      }
    }
  }

  // Sitemap generation
  generateSitemap() {
    const config = this.siteConfig[this.defaultLocale];
    const baseUrl = config?.url || 'https://catamaran-costabrava.com';
    const pages = [
      { url: baseUrl, changefreq: 'weekly', priority: 1.0 },
      { url: `${baseUrl}/experiencias`, changefreq: 'weekly', priority: 0.9 },
      { url: `${baseUrl}/embarque`, changefreq: 'monthly', priority: 0.8 },
      { url: `${baseUrl}/faq`, changefreq: 'monthly', priority: 0.7 },
      { url: `${baseUrl}/contacto`, changefreq: 'monthly', priority: 0.8 },
      { url: `${baseUrl}/tripulacion`, changefreq: 'monthly', priority: 0.6 },
      { url: `${baseUrl}/testimonios`, changefreq: 'weekly', priority: 0.7 },
    ];

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n';
    xml += '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

    this.locales.forEach(lang => {
      pages.forEach(page => {
        const url = page.url.replace(baseUrl, `${baseUrl}/${lang}`);
        xml += '  <url>\n';
        xml += `    <loc>${url}</loc>\n`;
        xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
        xml += `    <priority>${page.priority}</priority>\n`;

        // Add hreflang for each language
        this.locales.forEach(l => {
          const altUrl = page.url.replace(baseUrl, `${baseUrl}/${l}`);
          xml += `    <xhtml:link rel="alternate" hreflang="${l}" href="${altUrl}"/>\n`;
        });
        xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${page.url.replace(baseUrl, `${baseUrl}/${this.defaultLocale}`)}"/>\n`;
        xml += '  </url>\n';
      });
    });

    xml += '</urlset>';
    return xml;
  }

  // Robots.txt
  generateRobotsTxt() {
    const config = this.siteConfig[this.defaultLocale];
    const baseUrl = config?.url || 'https://catamaran-costabrava.com';

    return `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml

# Disallow private/admin areas
Disallow: /api/
Disallow: /admin/
Disallow: /private/
Disallow: /*.json$
Disallow: /*.xml$
`;
  }
}

// Auto-initialize
document.addEventListener('DOMContentLoaded', () => {
  const siteConfig = {
    es: {
      name: 'Catamaran Costa Brava',
      tagline: 'Lloret de Mar · Costa Brava',
      description: 'Descubre la Costa Brava a vela, desde las playas de Lloret hasta sus calas mediterráneas.',
      url: 'https://catamaran-costabrava.com',
      phone: '+34 657 852 904',
      email: 'info@bluesailcostabrava.com',
    },
    // Add other locales...
  };

  window.SEOManager = new SEOManager({ siteConfig });
  window.SEOManager.init();
});

export { SEOManager };
