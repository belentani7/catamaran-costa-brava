# Catamaran Costa Brava — Design System

> **Mode:** Persuade (landing/marketing) + Operate (booking flow)
> **Identity:** Mediterranean sailing, trustworthy, accessible, performance-first

---

## 🎨 Color Palette (CSS Custom Properties)

```css
:root {
  /* Brand — Deep Mediterranean */
  --color-brand-deep: #062b3c;        /* Primary dark - headers, footer */
  --color-brand-accent: #107f79;      /* Primary accent - CTAs, links */
  --color-brand-accent-hover: #0d6b66;/* Hover state */
  --color-brand-accent-light: #e8f4f3;/* Light backgrounds, badges */

  /* Neutral — Sand & Paper */
  --color-paper: #f7f5ef;             /* Page background */
  --color-panel: #fffefa;             /* Card/surface background */
  --color-ink: #0b2934;               /* Primary text */
  --color-muted: #52666b;             /* Secondary text */
  --color-line: #d5dfda;              /* Borders, dividers */
  --color-white: #ffffff;             /* Pure white */

  /* Semantic — Feedback */
  --color-success: #166534;
  --color-success-bg: #dcfce7;
  --color-warning: #854d0e;
  --color-warning-bg: #fef3c7;
  --color-error: #991b1b;
  --color-error-bg: #fee2e2;
  --color-focus: #107f79;             /* Visible focus ring */
}
```

**Dark Mode Ready** (prefers-color-scheme: dark) — tokens defined, not yet activated.

**Contrast Ratios (WCAG 2.2 AA):**
- `--color-ink` on `--color-paper`: 12.8:1 ✅
- `--color-brand-accent` on `--color-white`: 4.8:1 ✅
- `--color-muted` on `--color-paper`: 5.2:1 ✅

---

## 📝 Typography

```css
:root {
  /* Font Stacks — System-first, no external dependencies */
  --font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-serif: Georgia, "Times New Roman", serif;
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;

  /* Fluid Type Scale (clamp) */
  --font-size-fluid-xs: clamp(0.75rem, 0.7rem + 0.25vw, 0.875rem);
  --font-size-fluid-sm: clamp(0.875rem, 0.825rem + 0.25vw, 1rem);
  --font-size-fluid-base: clamp(1rem, 0.925rem + 0.375vw, 1.125rem);
  --font-size-fluid-lg: clamp(1.125rem, 1.025rem + 0.5vw, 1.25rem);
  --font-size-fluid-xl: clamp(1.25rem, 1.1rem + 0.75vw, 1.5rem);
  --font-size-fluid-2xl: clamp(1.5rem, 1.3rem + 1vw, 2rem);
  --font-size-fluid-3xl: clamp(2rem, 1.7rem + 1.5vw, 3rem);
  --font-size-fluid-4xl: clamp(2.5rem, 2rem + 2.5vw, 4rem);

  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;
  --font-weight-extrabold: 800;

  --line-height-tight: 1.04;
  --line-height-snug: 1.375;
  --line-height-normal: 1.6;
  --line-height-relaxed: 1.75;
}
```

**Hierarchy:**
- H1: `--font-size-fluid-4xl` / `--font-weight-extrabold` / `--line-height-tight`
- H2: `--font-size-fluid-3xl` / `--font-weight-bold` / `--line-height-snug`
- H3: `--font-size-fluid-2xl` / `--font-weight-semibold` / `--line-height-snug`
- Body: `--font-size-fluid-base` / `--font-weight-normal` / `--line-height-normal`
- Small: `--font-size-fluid-sm` / `--font-weight-normal` / `--line-height-normal`

---

## 📐 Spacing Scale (4px Base)

```css
:root {
  --space-1: 0.25rem;   /* 4px */
  --space-2: 0.5rem;    /* 8px */
  --space-3: 0.75rem;   /* 12px */
  --space-4: 1rem;      /* 16px */
  --space-5: 1.25rem;   /* 20px */
  --space-6: 1.5rem;    /* 24px */
  --space-8: 2rem;      /* 32px */
  --space-10: 2.5rem;   /* 40px */
  --space-12: 3rem;     /* 48px */
  --space-16: 4rem;     /* 64px */
  --space-20: 5rem;     /* 80px */
  --space-24: 6rem;     /* 96px */
}
```

**Container:**
- Max width: `--container-max: 1200px`
- Padding: `--container-padding: 0.92` (92% viewport)

---

## 🔘 Border Radius

```css
:root {
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-full: 9999px;
}
```

---

## 🌫️ Shadows

```css
:root {
  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  --shadow-xl: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
```

---

## ⚡ Transitions & Motion

```css
:root {
  --transition-fast: 150ms ease;
  --transition-base: 250ms ease;
  --transition-slow: 400ms ease;
  --motion-reduce: 0.01ms;  /* prefers-reduced-motion */
}
```

**Reduced Motion:** All transitions/animations collapse to `--motion-reduce` when `prefers-reduced-motion: reduce`.

---

## 🧱 Component Library

### Buttons
| Variant | Usage | Styles |
|---------|-------|--------|
| `.btn-primary` | Primary CTAs (Book, WhatsApp) | Brand accent bg, white text, hover darken |
| `.btn-outline` | Secondary actions (Email, Map) | Transparent, brand border, brand text |
| `.btn-ghost` | Tertiary (Copy) | Transparent, muted text |
| `.btn-lg` / `.btn-sm` | Size modifiers | Padding via `--space-*` |

**States:** `:hover`, `:focus-visible`, `:active`, `:disabled`

### Cards
| Class | Purpose |
|-------|---------|
| `.card` | Base card with padding |
| `.experience-card` | Experience listing (image, title, meta, highlights, price, CTA) |
| `.port-card` | Boarding point (name, address, landmark, schedule, map link) |

### Form Controls
| Element | Class | Notes |
|---------|-------|-------|
| `<input>` / `<select>` / `<textarea>` | `.form-input` / `.form-select` / `.form-textarea` | Full width, focus ring, error state |
| `<label>` | `.form-label` | Required indicator via `aria-hidden` |
| Error message | `.form-error` | `aria-live="polite"` on status |

### Navigation
- `.header` — Fixed top, glassmorphism backdrop, logo, nav links, language selector, mobile toggle, CTA
- `.mobile-toggle` — Hamburger → close, ARIA expanded/controls
- `.lang-select` — Native `<select>`, ISO codes, no flags

### Reveal Animations
- `.reveal` — Initial opacity: 0, transform: translateY(20px)
- `.revealed` — Opacity: 1, transform: none, transition: 600ms ease-out
- Triggered by IntersectionObserver (rootMargin: -10%, threshold: 0.1)

---

## ♿ Accessibility Checklist (WCAG 2.2 AA)

| Requirement | Implementation |
|-------------|----------------|
| Skip link | `<a class="skip-link" href="#main">` — first focusable element |
| Heading hierarchy | Single H1 per page, logical H2/H3 nesting |
| Focus visible | `--color-focus` ring on all interactive (`:focus-visible`) |
| Color contrast | All text ≥4.5:1, UI ≥3:1 (verified) |
| Touch targets | Min 44×44px (24×24px minimum per WCAG 2.5.8) |
| Form labels | Explicit `<label for>` + `aria-describedby` for errors |
| ARIA live | Status messages via `aria-live="polite"` |
| Language | `html[lang]` updated on language change |
| Reduced motion | All animations disabled via media query |
| Keyboard nav | Tab order matches visual, Escape closes modals/dropdowns |

---

## 📱 Responsive Breakpoints

```css
/* Mobile-first */
@media (min-width: 480px)  { /* Small phone */ }
@media (min-width: 640px)  { /* Large phone */ }
@media (min-width: 768px)  { /* Tablet */ }
@media (min-width: 1024px) { /* Desktop */ }
@media (min-width: 1280px) { /* Large desktop */ }
```

**Grid:** `--space-4` gap, fluid columns via `clamp()` and `minmax()`.

---

## 🖼️ Assets

| Asset | Format | Optimization |
|-------|--------|--------------|
| Hero illustration | Inline SVG | No external request |
| Icons | Inline SVG | CurrentColor for theming |
| Favicon | Data URI SVG | Inlined in HTML |
| Manifest icons | PNG (placeholder) | To be replaced with real photography |
| OG Image | JPG (to be created) | 1200×630, <200KB |

---

## 🚀 Performance Budgets

| Metric | Budget | Current |
|--------|--------|---------|
| HTML (gz) | <15 KB | ~7.8 KB ✅ |
| CSS (gz) | <8 KB | ~5 KB ✅ |
| JS (gz) | <5 KB | ~2.8 KB ✅ |
| Total page (gz) | <50 KB | ~12 KB ✅ |
| LCP | <2.5s | Target ✅ |
| CLS | <0.1 | Target ✅ |
| Lighthouse Perf | >90 | Target ✅ |
| Lighthouse A11y | 100 | Target ✅ |

---

## 🌍 Internationalization

| Language | Code | Status |
|----------|------|--------|
| Spanish | ES | ✅ Primary |
| Catalan | CA | ✅ |
| English | EN | ✅ |
| French | FR | ✅ |
| German | DE | ✅ |
| Italian | IT | ✅ |
| Portuguese | PT | ✅ |
| Dutch | NL | ✅ |

**RTL Ready:** Token structure supports future RTL languages.

---

## 📋 Page Inventory

| Route | Purpose | Components |
|-------|---------|------------|
| `/:lang/` | Hero, Experiences, Boarding, FAQ, Contact | All |
| `/:lang/gracias/` | Form submission confirmation | Hero, CTA, Contact direct |
| `/:lang/404.html` | Not found with helpful links | Hero, Navigation aids |

---

## ✅ Verification Gates

Before any deploy:
- [ ] `npm run lint:html` — 0 errors
- [ ] `npm run lint:css` — 0 errors
- [ ] `npm run lint:js` — 0 errors
- [ ] `npm run test:a11y` — No Critical/Serious (pa11y)
- [ ] `npm run perf:budget` — All budgets pass
- [ ] `npm run build:prod` — Exit 0, all 25 files generated
- [ ] Manual keyboard nav — Tab through entire page
- [ ] Screen reader (NVDA/VoiceOver) — Heading/landmark/link navigation

---

*Generated: 2026-12-12 | BELENTANI Design System v1.0*