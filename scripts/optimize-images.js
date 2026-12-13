/* ==========================================================================
   Catamaran Costa Brava — Image Optimization Script
   Uses sharp to optimize images for production
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const exec = promisify(require('child_process').exec);

const SOURCE_DIR = path.join(__dirname, '..', 'src', 'assets', 'img');
const OUTPUT_DIR = path.join(__dirname, '..', '_site', 'assets', 'img');

// Optimization settings
const CONFIG = {
  widths: [400, 800, 1200, 1600],
  formats: ['webp', 'avif'],
  quality: {
    webp: 80,
    avif: 60,
  },
  threshold: 50 * 1024, // Only optimize images > 50KB
};

async function optimizeImages() {
  console.log('🖼️  Image Optimization Started\n');

  if (!fs.existsSync(SOURCE_DIR)) {
    console.log('📁 No source images directory found. Creating placeholder...');
    return;
  }

  const files = fs.readdirSync(SOURCE_DIR).filter(f =>
    /\.(jpg|jpeg|png|webp|avif)$/i.test(f)
  );

  if (files.length === 0) {
    console.log('✅ No images to optimize.');
    return;
  }

  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  let totalOriginal = 0;
  let totalOptimized = 0;

  for (const file of files) {
    const inputPath = path.join(SOURCE_DIR, file);
    const stats = fs.statSync(inputPath);
    const originalSize = stats.size;
    totalOriginal += originalSize;

    if (originalSize < CONFIG.threshold) {
      // Copy small files as-is
      fs.copyFileSync(inputPath, path.join(OUTPUT_DIR, file));
      console.log(`  ⏭️  ${file} (${(originalSize / 1024).toFixed(1)} KB) - copied as-is`);
      totalOptimized += originalSize;
      continue;
    }

    const parsed = path.parse(file);
    let fileOptimized = 0;

    // Generate WebP versions
    for (const width of CONFIG.widths) {
      const webpName = `${parsed.name}-${width}w.webp`;
      const avifName = `${parsed.name}-${width}w.avif`;

      try {
        // WebP
        await exec(`npx sharp-cli -i "${inputPath}" -o "${path.join(OUTPUT_DIR, webpName)}" --width ${width} --format webp --quality ${CONFIG.quality.webp}`);
        const webpSize = fs.statSync(path.join(OUTPUT_DIR, webpName)).size;
        fileOptimized += webpSize;

        // AVIF
        await exec(`npx sharp-cli -i "${inputPath}" -o "${path.join(OUTPUT_DIR, avifName)}" --width ${width} --format avif --quality ${CONFIG.quality.avif}`);
        const avifSize = fs.statSync(path.join(OUTPUT_DIR, avifName)).size;
        fileOptimized += avifSize;
      } catch (error) {
        console.warn(`  ⚠️  Failed to optimize ${file} at ${width}w:`, error.message);
      }
    }

    // Also copy original for fallback
    fs.copyFileSync(inputPath, path.join(OUTPUT_DIR, file));
    fileOptimized += originalSize;

    const savings = ((originalSize - (fileOptimized / (CONFIG.widths.length * 2 + 1))) / originalSize * 100).toFixed(1);
    console.log(`  ✅ ${file} (${(originalSize / 1024).toFixed(1)} KB) → ${CONFIG.widths.length * 2} variants + original (${savings}% avg savings)`);
    totalOptimized += fileOptimized;
  }

  console.log(`\n📊 Summary:`);
  console.log(`  Original total: ${(totalOriginal / 1024).toFixed(1)} KB`);
  console.log(`  Optimized total: ${(totalOptimized / 1024).toFixed(1)} KB`);
  console.log(`  Savings: ${((totalOriginal - totalOptimized) / totalOriginal * 100).toFixed(1)}%`);
}

optimizeImages().catch(console.error);