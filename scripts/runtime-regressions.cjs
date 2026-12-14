const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.join(__dirname, '..');

function loadComponent(name, overrides = {}) {
  const context = {
    console: { warn() {} },
    document: { addEventListener() {} },
    window: {},
    setTimeout,
    clearTimeout,
    ...overrides,
  };
  const source = fs.readFileSync(path.join(root, 'src/assets/js/components', `${name}.js`), 'utf8')
    .replace(`export { ${name} };`, `globalThis.Component = ${name};`);
  vm.runInNewContext(source, context, { filename: `${name}.js` });
  return context.Component;
}

test('page loads the application as an ES module', () => {
  const layout = fs.readFileSync(path.join(root, 'src/_layouts/base.njk'), 'utf8');
  assert.match(layout, /<script\b[^>]*type="module"[^>]*src="\/assets\/js\/main\.js"/);
});

test('component fallbacks defer to the application while translations load', () => {
  for (const name of ['Testimonials', 'Crew', 'Newsletter', 'CookieConsent']) {
    const callbacks = [];
    let queries = 0;
    loadComponent(name, {
      window: { Catamaran: { getComponent: () => undefined } },
      document: {
        documentElement: { lang: 'es' },
        addEventListener: (event, fn) => callbacks.push(fn),
        querySelectorAll: () => { queries += 1; return []; },
      },
    });
    assert.doesNotThrow(() => callbacks.forEach(fn => fn()), name);
    assert.equal(queries, 0, name);
  }
});

test('startup passes localized data and observes sections and rendered cards', async () => {
  const nodes = Array.from({ length: 3 }, () => {
    const classes = new Set();
    return { classList: { add: value => classes.add(value), contains: value => classes.has(value) } };
  });
  const observed = [];
  const received = [];
  let release;
  const response = new Promise(resolve => { release = resolve; });
  const components = Object.fromEntries(['Testimonials', 'Newsletter', 'Crew', 'Catamaran3D', 'FareHarbor', 'AIAssistant'].map(name => [name, class {
    constructor(container, translations) {
      received.push(translations);
      if (name === 'Crew') nodes[2].classList.add('reveal');
    }
  }]));
  components.CookieConsent = class {};
  const containers = {
    '[data-testimonials]': [{ dataset: { testimonials: 'main' } }],
    '[data-newsletter]': [{ dataset: { newsletter: 'footer' } }],
    '[data-crew]': [{ dataset: { crew: 'main' } }],
  };
  const context = {
    components,
    document: {
      readyState: 'interactive',
      documentElement: { lang: 'es' },
      querySelector: () => null,
      querySelectorAll(selector) {
        if (selector === 'section[id]') return nodes.slice(0, 2);
        if (selector === '.reveal') return nodes.filter(node => node.classList.contains('reveal'));
        return containers[selector] || [];
      },
      addEventListener() {},
    },
    window: { matchMedia: () => ({ matches: false }), IntersectionObserver: true },
    IntersectionObserver: class { observe(node) { observed.push(node); } },
    fetch: () => response,
    console,
  };
  const source = fs.readFileSync(path.join(root, 'src/assets/js/main.js'), 'utf8')
    .replace(/^import \{ (\w+) \} from .*;$/gm, 'const { $1 } = components;');
  // The browser's lazy imports are mocked at the module boundary in this VM fixture.
  // Keep the real startup implementation and its assertions unchanged.
  let importCount = 0;
  const fixtureSource = source.replace(/import\(['"]\.\/components\/(\w+)\.js['"]\)/g, (_, name) => {
    assert.ok(Object.hasOwn(components, name), 'unexpected component: ' + name);
    importCount += 1;
    return 'Promise.resolve({ ' + name + ': components.' + name + ' })';
  });
  assert.equal(importCount, 7, 'all seven lazy imports are represented in the fixture');
  vm.runInNewContext(fixtureSource, context, { filename: 'main.js' });
  assert.ok(context.window.Catamaran, 'application owns startup before fetch finishes');
  release({ ok: true, json: async () => ({ site: { name: 'Catamaran' } }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(received.length, 3);
  assert.ok(received.every(translations => translations.es.site.name === 'Catamaran'));
  assert.ok(nodes.every(node => observed.includes(node)), 'all reveal nodes are observed');
  assert.equal(context.window.Catamaran.getState().initialized, true);
});

test('cookie preference works when persistent storage is blocked', () => {
  const CookieConsent = loadComponent('CookieConsent', {
    localStorage: { setItem() { throw new Error('Storage disabled'); } },
  });
  const component = Object.create(CookieConsent.prototype);
  component.cookieName = 'test-consent';
  assert.doesNotThrow(() => component.saveConsent({ categories: { necessary: true, analytics: false } }));
  assert.equal(component.consent.categories.analytics, false);
});

function newsletterFixture(fetchImpl) {
  const Newsletter = loadComponent('Newsletter', { fetch: fetchImpl });
  const component = Object.create(Newsletter.prototype);
  const input = { value: 'sample@example.test', focus() {}, removeAttribute() {}, setAttribute() {} };
  let resets = 0;
  const toasts = [];
  component.form = {
    dataset: {},
    querySelector: selector => selector === 'input[type="email"]' ? input : null,
    reset() { resets += 1; },
  };
  component.translations = { es: { newsletter: { unavailable: 'Sin conexión', error: 'Error de envío' } } };
  component.currentLang = 'es';
  component.validateEmail = () => true;
  component.setLoadingState = () => {};
  component.showToast = (type, message) => toasts.push({ type, message });
  return { component, toasts, resets: () => resets };
}

test('newsletter never reports success without a configured service', async () => {
  let calls = 0;
  const fixture = newsletterFixture(async () => { calls += 1; });
  await fixture.component.handleSubmit({ preventDefault() {} });
  assert.equal(calls, 0);
  assert.equal(fixture.resets(), 0);
  assert.equal(fixture.toasts.at(-1).type, 'error');
});

test('newsletter preserves the address after a service error', async () => {
  const fixture = newsletterFixture(async () => ({ ok: false }));
  fixture.component.form.dataset.endpoint = '/newsletter-test';
  await fixture.component.handleSubmit({ preventDefault() {} });
  assert.equal(fixture.resets(), 0);
  assert.equal(fixture.toasts.at(-1).type, 'error');
  assert.equal(fixture.component.isSubmitting, false);
});

test('newsletter acknowledges a successful configured response', async () => {
  const fixture = newsletterFixture(async () => ({ ok: true }));
  fixture.component.form.dataset.endpoint = '/newsletter-test';
  await fixture.component.handleSubmit({ preventDefault() {} });
  assert.equal(fixture.resets(), 1);
  assert.equal(fixture.toasts.at(-1).type, 'success');
});


test('container width token is a percentage', () => {
  const css = fs.readFileSync(path.join(root, 'src/assets/css/tokens.css'), 'utf8');
  assert.match(css, /--container-padding:\s*92%;/);
});
