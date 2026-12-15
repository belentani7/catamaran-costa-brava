# Catamaran Costa Brava

> **BlueSails Fleet OS:** [https://bluesails-phone.vercel.app](https://bluesails-phone.vercel.app) — menú de todas las webs de la flota · **Web:** https://catamaran-costa-brava.vercel.app · **Repositorio:** belentani7/catamaran-costa-brava · © 2026 Todos los derechos reservados (UNLICENSED, sin licencia libre)


> **Multi-language static site for sailing experiences on the Costa Brava**  
> Built with Eleventy (11ty) · Accessible by default · Production-ready

## 🌊 Overview

A complete rebuild of the original minified HTML project, now featuring:

- **8 languages**: ES, CA, EN, FR, DE, IT, PT, NL
- **WCAG 2.2 AA** accessible out of the box
- **Progressive enhancement** — works without JavaScript
- **Performance optimized** — <50KB HTML gzipped, <10KB CSS gzipped
- **SEO ready** — hreflang, sitemap, robots.txt, Open Graph, JSON-LD
- **PWA capable** — manifest, offline-ready service worker (optional)
- **Deploy anywhere** — Netlify, Vercel, Cloudflare Pages, GitHub Pages

## 🚀 Quick Start

```bash
# Install dependencies
npm ci

# Development server with live reload
npm run dev

# Production build
npm run build

# Preview production build
npm run preview
```

## 📁 Project Structure

```
catamaran-costa-brava/
├── src/
│   ├── _includes/          # Nunjucks partials (header, footer)
│   ├── _layouts/           # Base layout template
│   ├── assets/
│   │   ├── css/
│   │   │   ├── tokens.css  # Design tokens (colors, spacing, typography)
│   │   │   └── base.css    # Components, utilities, layout
│   │   └── js/
│   │       └── main.js     # Progressive enhancement JS
│   ├── locales/            # Translation files (JSON)
│   │   ├── es.json
│   │   ├── ca.json
│   │   ├── en.json
│   │   ├── fr.json
│   │   ├── de.json
│   │   ├── it.json
│   │   ├── pt.json
│   │   └── nl.json
│   └── pages/
│       ├── index.njk       # Main page
│       ├── gracias.njk     # Thank you page
│       └── sitemap.njk     # XML sitemap generator
├── plugins/
│   └── multi-language.js   # Eleventy plugin for i18n
├── .eleventy.js            # Eleventy configuration
├── netlify.toml            # Netlify deploy config
├── vercel.json             # Vercel deploy config
├── package.json
└── README.md
```

## 🎨 Design Tokens

All visual design decisions live in `src/assets/css/tokens.css`:

- **Colors**: Brand, neutral, semantic (success/warning/error/focus)
- **Typography**: Fluid type scale with `clamp()`, system font stack
- **Spacing**: Consistent 4px base scale (--space-1 through --space-24)
- **Border Radius**: --radius-sm through --radius-full
- **Shadows**: --shadow-sm through --shadow-xl
- **Transitions**: --transition-fast/base/slow
- **Z-Index**: Semantic layers (dropdown, sticky, modal, toast)

## ♿ Accessibility

Built-in WCAG 2.2 AA compliance:

- Semantic HTML5 structure with proper heading hierarchy
- Skip link for keyboard users
- Focus-visible outlines on all interactive elements
- ARIA labels and roles where native HTML isn't sufficient
- Form validation with `aria-live` announcements
- `prefers-reduced-motion` support (disables all animations)
- `prefers-color-scheme` dark mode tokens (ready to enable)
- Color contrast ratios ≥ 4.5:1 for text, ≥ 3:1 for UI components
- Touch targets ≥ 44×44px (24×24px minimum per WCAG 2.5.8)

### Test Accessibility

```bash
# Start dev server first
npm run dev

# In another terminal, run pa11y
npm run test:a11y
```

## 🌍 Internationalization

Each language has its own JSON file in `src/locales/`:

```json
{
  "site": { "name": "...", "description": "...", "url": "..." },
  "nav": { "experiences": "...", "boarding": "..." },
  "hero": { "title": "...", "subtitle": "...", "cta": "..." },
  "experiences": { "title": "...", "items": [...] },
  "boarding": { "title": "...", "ports": [...] },
  "faq": { "title": "...", "items": [{ "q": "...", "a": "..." }] },
  "contact": { "title": "...", "form": {...}, "direct": {...} },
  "footer": { "legal": "...", "privacy": "...", "copyright": "..." },
  "languages": { "es": "Español", "en": "English", ... }
}
```

### Adding a New Language

1. Copy `src/locales/en.json` → `src/locales/xx.json`
2. Translate all values
3. Add `xx` to `languages` array in `.eleventy.js`
3. Add hreflang link in base layout
4. Rebuild

## 📦 Deployment

### Netlify (Recommended)

```bash
# Connect repo to Netlify
# Build command: npm run build
# Publish directory: _site
# Netlify auto-detects netlify.toml
```

Features enabled via `netlify.toml`:
- Language-based redirects (Accept-Language header)
- Security headers (CSP, HSTS, etc.)
- Asset caching with immutable fingerprints
- Form handling (Netlify Forms ready)

### Vercel

```bash
# Connect repo to Vercel
# Framework: Eleventy
# vercel.json provides config
```

### Cloudflare Pages

```bash
# Build command: npm run build
# Output directory: _site
# Add _headers file for security headers
```

### GitHub Pages

```yaml
# .github/workflows/deploy.yml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run build
      - uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./_site
```

## 🧪 Quality Assurance

```bash
# Lint HTML
npm run lint:html

# Lint CSS
npm run lint:css

# Lint JS
npm run lint:js

# Accessibility audit
npm run test:a11y

# Lighthouse CI (requires server running)
npm run test:lighthouse
```

## 🔧 Customization

### Colors

Edit `src/assets/css/tokens.css`:

```css
:root {
  --color-brand-deep: #062b3c;
  --color-brand-accent: #107f79;
  --color-brand-accent-hover: #0d6b66;
  /* ... */
}
```

### Typography

Change font stack in tokens:

```css
:root {
  --font-sans: "Your Font", system-ui, sans-serif;
  --font-serif: "Your Serif", Georgia, serif;
}
```

### Content

Edit locale JSON files in `src/locales/`.

### Components

Extend `src/assets/css/base.css` with new component classes following BEM naming.

## 📊 Performance Targets

| Metric | Target |
|--------|--------|
| LCP | < 2.0s |
| CLS | < 0.05 |
| TBT | < 150ms |
| HTML (gz) | < 15 KB |
| CSS (gz) | < 8 KB |
| JS (gz) | < 5 KB |
| Lighthouse Perf | > 90 |
| Lighthouse A11y | 100 |

## 🛡 Security

- Content Security Policy (CSP) configured
- No inline scripts/styles in production (hashes/nonces)
- Form submissions via WhatsApp/Email (no backend)
- No cookies, no tracking, no analytics by default
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` restricts camera/mic/geolocation

## 📄 License

All rights reserved — see [LICENSE](LICENSE) for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `npm run lint:*` and `npm run test:a11y`
5. Submit a PR

---

**Made with ⛵ on the Costa Brava**  
Built by [BELENTANI](https://belentani.es) using Eleventy, modern CSS, and vanilla JS.
## Verificación y límites operativos (2026-12-12)

- `npm run build:prod` funciona también en Windows y activa la minificación de producción.
- `npm run test:runtime` comprueba el arranque modular, los datos de idioma, las animaciones de entrada, el almacenamiento bloqueado y los estados de la newsletter.
- La newsletter conserva el correo y muestra un error claro mientras no exista un servicio configurado. Para conectarla, el formulario necesita un `data-endpoint` del servicio autorizado que acepte JSON `{ "email": "..." }`; solo una respuesta HTTP correcta se muestra como envío completado. No hay un servicio de suscripción activo incluido en este sitio estático.
- Las reservas del formulario de contacto preparan un mensaje para WhatsApp o correo. No confirman disponibilidad ni cobran pagos.
- Las páginas de privacidad y cookies siguen pendientes de contenido y URL aprobados; no se ha publicado el sitio.


## 🌌 Módulo Integrado BELENTANI MAX+ (Tutor IA, Voz Humana y Terminal Win)
- **Tutor IA Adaptativo**: Asistencia pedagógica y técnica integrada.
- **Voz Humana de Artista**: Síntesis de voz con perfil Belentani (andrógino sutil, close-mic, -14 LUFS).
- **Terminal Windows 11 Simulada**: Interfaz de comandos interactiva integrada.
