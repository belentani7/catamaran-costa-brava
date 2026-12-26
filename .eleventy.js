/* ==========================================================================
   Catamaran Costa Brava — Eleventy Configuration
   Static site generator for multi-language builds with PWA, SEO, Performance
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const Image = require('@11ty/eleventy-img');

// Simple HTML minification without external dependency
function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '') // Remove comments
    .replace(/\s+/g, ' ') // Collapse whitespace
    .replace(/>\s+</g, '><') // Remove whitespace between tags
    .trim();
}

module.exports = function(eleventyConfig) {
  // ---------- Copy Assets ----------
  eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets' });
  eleventyConfig.addPassthroughCopy({ 'src/locales': 'assets/locales' });
  eleventyConfig.addPassthroughCopy({ 'src/manifest.json': 'manifest.json' });
  eleventyConfig.addPassthroughCopy({ 'src/robots.txt': 'robots.txt' });
  eleventyConfig.addPassthroughCopy({ 'src/.htaccess': '.htaccess' });
  eleventyConfig.addPassthroughCopy({ 'src/sw.js': 'sw.js' }); // Service worker

  // ---------- Collections ----------
  eleventyConfig.addCollection('pages', collection => {
    return collection.getFilteredByGlob('src/pages/*.njk');
  });

  // ---------- Filters ----------
  eleventyConfig.addFilter('json', (obj) => JSON.stringify(obj, null, 2));

  eleventyConfig.addFilter('replace', (str, find, replace) => {
    return str.replace(find, replace);
  });

  // Date filter for sitemap
  eleventyConfig.addFilter('dateISO', (date) => {
    return new Date(date).toISOString();
  });

  // ---------- Shortcodes ----------
  eleventyConfig.addShortcode('year', () => new Date().getFullYear());

  // Responsive image shortcode
  eleventyConfig.addNunjucksAsyncShortcode('image', async (src, alt, sizes = '100vw', className = '') => {
    if (!src) return '';
    const inputPath = path.join(__dirname, 'src', src.replace(/^\//, ''));
    if (!fs.existsSync(inputPath)) {
      console.warn(`[eleventy-img] Image not found: ${inputPath}`);
      return `<img src="${src}" alt="${alt}" class="${className}" loading="lazy">`;
    }

    const metadata = await Image(inputPath, {
      widths: [400, 800, 1200, 1600],
      formats: ['webp', 'avif', 'jpeg'],
      outputDir: './_site/assets/img/',
      urlPath: '/assets/img/',
      filenameFormat: (id, src, width, format, options) => {
        const name = path.basename(src, path.extname(src));
        return `${name}-${width}w.${format}`;
      },
      sharpOptions: {
        animated: true,
      },
    });

    const lowsrc = metadata.jpeg[0];
    const highsrc = metadata.jpeg[metadata.jpeg.length - 1];

    const sourceWebp = Object.values(metadata.webp).map(entry => entry.url).join(', ');
    const sourceAvif = Object.values(metadata.avif).map(entry => entry.url).join(', ');

    return `<picture class="${className}">
      <source type="image/avif" srcset="${sourceAvif}" sizes="${sizes}">
      <source type="image/webp" srcset="${sourceWebp}" sizes="${sizes}">
      <img src="${lowsrc.url}" width="${lowsrc.width}" height="${lowsrc.height}"
           alt="${alt}" loading="lazy" decoding="async" class="${className}">
    </picture>`;
  });

  // JSON-LD structured data for sailing experiences
  eleventyConfig.addShortcode('jsonld', function(lang) {
    const t = this.ctx.locales?.[lang] || this.ctx.locales?.es;
    if (!t) return '';

    const experiences = t.experiences?.items || [];
    const offers = experiences.map(exp => ({
      '@type': 'Offer',
      'name': exp.title,
      'description': exp.description,
      'price': exp.price.replace(/[^0-9.]/g, ''),
      'priceCurrency': 'EUR',
      'availability': 'https://schema.org/InStock',
    }));

    const data = {
      '@context': 'https://schema.org',
      '@type': 'TourOperator',
      'name': t.site.name,
      'description': t.site.description,
      'url': t.site.url,
      'telephone': t.site.phone,
      'email': t.site.email,
      'address': {
        '@type': 'PostalAddress',
        'addressLocality': 'Lloret de Mar',
        'addressRegion': 'Catalunya',
        'addressCountry': 'ES',
      },
      'makesOffer': offers,
    };

    return `<script type="application/ld+json">${JSON.stringify(data, null, 2)}</script>`;
  });

  // Critical CSS inline (for base layout)
  eleventyConfig.addShortcode('criticalCSS', function() {
    const criticalPath = path.join(__dirname, 'src', 'assets', 'css', 'tokens.css');
    if (fs.existsSync(criticalPath)) {
      return `<style>${fs.readFileSync(criticalPath, 'utf8')}</style>`;
    }
    return '';
  });

  // ---------- Watch Targets ----------
  eleventyConfig.addWatchTarget('src/assets/css/');
  eleventyConfig.addWatchTarget('src/assets/js/');
  eleventyConfig.addWatchTarget('src/locales/');
  eleventyConfig.addWatchTarget('src/assets/img/');

  // ---------- Template Formats ----------
  eleventyConfig.setTemplateFormats(['njk', 'md', 'html', 'css', 'js']);

  // ---------- Markdown ----------
  const markdownIt = require('markdown-it')({ html: true });
  eleventyConfig.setLibrary('md', markdownIt);

  // ---------- Global Data ----------
  const localesDir = path.join(__dirname, 'src/locales');
  const localeFiles = fs.readdirSync(localesDir).filter(f => f.endsWith('.json'));

  const locales = {};
  for (const file of localeFiles) {
    const code = file.replace('.json', '');
    locales[code] = JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'));
  }

  eleventyConfig.addGlobalData('locales', locales);
  eleventyConfig.addGlobalData('languages', Object.keys(locales));
  // Las páginas con traducción parcial siguen disponibles fuera del índice.
  eleventyConfig.addGlobalData('searchLanguages', ['es', 'en', 'pl', 'ru', 'sv']);
  eleventyConfig.addGlobalData('buildTime', new Date().toISOString());

  // ---------- Build: Generate all language versions ----------
  eleventyConfig.addCollection('allPages', collection => {
    return collection.getAll().filter(item => item.inputPath.endsWith('.njk'));
  });

  // Multi-language plugin
  eleventyConfig.addPlugin(require('./plugins/multi-language.js'), {
    locales: Object.keys(locales),
    defaultLocale: 'es',
    inputDir: 'src/pages',
    outputDir: '_site'
  });

  // ---------- Transforms ----------
  // Minify HTML in production
  eleventyConfig.addTransform('htmlmin', function(content, outputPath) {
    if (process.env.NODE_ENV === 'production' && outputPath.endsWith('.html')) {
      try {
        return minifyHtml(content);
      } catch (err) {
        console.warn('[htmlmin] Failed to minify:', outputPath, err.message);
      }
    }
    return content;
  });

  // ---------- Config ----------
  return {
    dir: {
      input: 'src',
      output: '_site',
      includes: '_includes',
      layouts: '_layouts',
      data: '_data'
    },
    templateFormats: ['njk', 'md', 'html'],
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
    dataTemplateEngine: 'njk',
    passthroughFileCopy: true,
    // Performance
    quietMode: false,
  };
};