/* ==========================================================================
   Catamaran Costa Brava — Performance Budget Check
   Validates build output against performance budgets
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { gzipSync } = require('zlib');

const BUDGETS = {
  html: { maxKb: 15, gzip: true },      // <15KB gzipped per HTML
  css: { maxKb: 8, gzip: true },        // <8KB gzipped total CSS
  js: { maxKb: 5, gzip: true },         // <5KB gzipped por archivo de carga inicial
  jsLazy: { maxKb: 12, gzip: true },    // <12KB gzipped por componente bajo demanda
  total: { maxKb: 50, gzip: true },     // <50KB gzipped total page
  lcp: { maxMs: 2500 },                 // LCP < 2.5s
  cls: { max: 0.1 },                    // CLS < 0.1
  fid: { maxMs: 100 },                  // FID < 100ms
};

function getSize(filepath, gzip = false) {
  const content = fs.readFileSync(filepath);
  if (gzip) {
    return gzipSync(content).length / 1024;
  }
  return content.length / 1024;
}

function checkBudget(name, sizeKb, budget) {
  const passed = sizeKb <= budget.maxKb;
  const status = passed ? '✅' : '❌';
  console.log(`${status} ${name}: ${sizeKb.toFixed(2)} KB / ${budget.maxKb} KB ${passed ? '(PASS)' : '(FAIL)'}`);
  return passed;
}

function walk(dir, extensions) {
  const results = [];
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filepath = path.join(dir, file);
    const stat = fs.statSync(filepath);
    if (stat.isDirectory()) {
      results.push(...walk(filepath, extensions));
    } else if (extensions.some(ext => file.endsWith(ext))) {
      results.push(filepath);
    }
  }
  return results;
}

function main() {
  console.log('📊 Performance Budget Check\n');
  console.log('='.repeat(50));

  const siteDir = path.join(__dirname, '..', '_site');
  if (!fs.existsSync(siteDir)) {
    console.error('❌ _site directory not found. Run `npm run build` first.');
    process.exit(1);
  }

  let allPassed = true;

  // Check HTML files
  const htmlFiles = walk(siteDir, ['.html']);
  let totalHtmlKb = 0;
  for (const file of htmlFiles) {
    const size = getSize(file, BUDGETS.html.gzip);
    totalHtmlKb += size;
    if (!checkBudget(path.relative(siteDir, file), size, BUDGETS.html)) {
      allPassed = false;
    }
  }
  console.log(`\n📄 Total HTML: ${totalHtmlKb.toFixed(2)} KB`);

  // Check CSS files
  const cssFiles = walk(siteDir, ['.css']);
  let totalCssKb = 0;
  for (const file of cssFiles) {
    const size = getSize(file, BUDGETS.css.gzip);
    totalCssKb += size;
    if (!checkBudget(path.relative(siteDir, file), size, BUDGETS.css)) {
      allPassed = false;
    }
  }
  console.log(`\n🎨 Total CSS: ${totalCssKb.toFixed(2)} KB`);

  // Check JS files.
  // Los componentes se cargan con import() dinámico: sólo entran en la ruta de
  // red cuando su sección se acerca al viewport, así que se miden contra el
  // presupuesto de carga diferida, no contra el de la primera carga.
  const jsFiles = walk(siteDir, ['.js']);
  let totalJsKb = 0;
  for (const file of jsFiles) {
    const rel = path.relative(siteDir, file);
    const isLazy = rel.split(path.sep).includes('components');
    const budget = isLazy ? BUDGETS.jsLazy : BUDGETS.js;
    const size = getSize(file, BUDGETS.js.gzip);
    totalJsKb += size;
    if (!checkBudget(rel + (isLazy ? ' [lazy]' : ' [initial]'), size, budget)) {
      allPassed = false;
    }
  }
  console.log(`\n⚡ Total JS: ${totalJsKb.toFixed(2)} KB`);

  // Total page weight (sample: Spanish index)
  const sampleHtml = path.join(siteDir, 'es', 'index.html');
  if (fs.existsSync(sampleHtml)) {
    const sampleCss = path.join(siteDir, 'assets', 'css', 'tokens.css');
    const sampleJs = path.join(siteDir, 'assets', 'js', 'main.js');
    let pageWeight = getSize(sampleHtml, true);
    if (fs.existsSync(sampleCss)) pageWeight += getSize(sampleCss, true);
    if (fs.existsSync(sampleJs)) pageWeight += getSize(sampleJs, true);
    console.log(`\n📦 Sample page weight (es/index): ${pageWeight.toFixed(2)} KB`);
    if (!checkBudget('Page weight (sample)', pageWeight, BUDGETS.total)) {
      allPassed = false;
    }
  }

  console.log('\n' + '='.repeat(50));
  if (allPassed) {
    console.log('🎉 All performance budgets PASSED!');
    process.exit(0);
  } else {
    console.log('💥 Some budgets FAILED. Review and optimize.');
    process.exit(1);
  }
}

main();