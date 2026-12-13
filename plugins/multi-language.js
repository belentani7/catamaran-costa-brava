/* ==========================================================================
   Catamaran Costa Brava — Multi-Language Plugin for Eleventy
   Provides global locale data and helper shortcodes
   ========================================================================== */

const fs = require('fs');
const path = require('path');

module.exports = function(eleventyConfig, options = {}) {
  const {
    locales = ['es'],
    defaultLocale = 'es'
  } = options;

  // Load all locale files
  const localesDir = path.join(__dirname, '..', 'src', 'locales');
  const localeFiles = fs.readdirSync(localesDir).filter(f => f.endsWith('.json'));

  const localeData = {};
  for (const file of localeFiles) {
    const code = file.replace('.json', '');
    localeData[code] = JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'));
  }

  // Add global data for all locales
  eleventyConfig.addGlobalData('allLocales', locales);
  eleventyConfig.addGlobalData('defaultLocale', defaultLocale);
  eleventyConfig.addGlobalData('locales', localeData);
  eleventyConfig.addGlobalData('languages', locales);

  // Filter to add language to page data
  eleventyConfig.addFilter('localizePath', function(url, lang) {
    if (lang === defaultLocale) return url;
    return url.replace(/^\//, `/${lang}/`);
  });

  // Post-process: copy default locale to root
  eleventyConfig.on('eleventy.after', async ({ dir, results }) => {
    const defaultOutput = path.join(dir.output, defaultLocale);
    const rootOutput = dir.output;
    
    if (fs.existsSync(defaultOutput)) {
      const defaultIndex = path.join(defaultOutput, 'index.html');
      const rootIndex = path.join(rootOutput, 'index.html');
      if (fs.existsSync(defaultIndex)) {
        fs.copyFileSync(defaultIndex, rootIndex);
      }
    }
  });

  // Helper shortcode for hreflang links
  eleventyConfig.addShortcode('hreflangs', function(currentLang) {
    const t = localeData[currentLang] || localeData[defaultLocale];
    const baseUrl = t?.site?.url || '/';
    
    let tags = '';
    for (const [code, name] of Object.entries(t?.languages || {})) {
      const url = baseUrl.replace(`/${currentLang}/`, `/${code}/`);
      tags += `<link rel="alternate" hreflang="${code}" href="${url}">\n`;
    }
    tags += `<link rel="alternate" hreflang="x-default" href="${baseUrl.replace(`/${currentLang}/`, `/${defaultLocale}/`)}">`;
    return tags;
  });

  // Helper for canonical URL
  eleventyConfig.addShortcode('canonical', function(currentLang) {
    const t = localeData[currentLang] || localeData[defaultLocale];
    return t?.site?.url || '/';
  });

  // Language switcher markup
  eleventyConfig.addShortcode('languageSwitcher', function(currentLang) {
    const t = localeData[currentLang] || localeData[defaultLocale];
    const currentPath = this.page?.url || '/';

    let html = '<select id="language" class="lang-select" aria-label="' + (currentLang === 'es' ? 'Idioma' : 'Language') + '">';
    for (const [code, name] of Object.entries(t?.languages || {})) {
      const url = currentPath.replace(`/${currentLang}/`, `/${code}/`);
      html += `<option value="${url}" ${code === currentLang ? 'selected' : ''}>${name}</option>`;
    }
    html += '</select>';
    return html;
  });
};