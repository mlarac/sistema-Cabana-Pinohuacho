const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const IMG_DIR = path.resolve(__dirname, '../public/img');

const IMAGE_TARGETS = [
  { file: 'portada.jpg', widths: [640, 1024, 1600], avifQuality: 52, webpQuality: 78 },
  { file: 'balcon.jpg', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 },
  { file: 'comedor.png', widths: [480, 800, 1200], avifQuality: 55, webpQuality: 80 },
  { file: 'paisaje.png', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 },
  { file: 'mapa.png', widths: [480, 900, 1200], avifQuality: 62, webpQuality: 85 },
  { file: 'IMG_20200211_194220.jpg', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 },
  { file: 'IMG_20200211_194317.jpg', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 },
  { file: 'IMG_20200222_175202.jpg', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 },
  { file: 'IMG_20200719_134623.jpg', widths: [480, 800, 1200], avifQuality: 52, webpQuality: 78 }
];

async function optimizeImages() {
  let totalOriginal = 0;
  let totalMobileAvif = 0;
  let totalDesktopAvif = 0;
  let totalDesktopWebp = 0;

  for (const target of IMAGE_TARGETS) {
    const srcPath = path.join(IMG_DIR, target.file);
    if (!fs.existsSync(srcPath)) {
      console.warn(`Saltando ${target.file}: no encontrado.`);
      continue;
    }

    const baseName = path.parse(target.file).name;
    const origSize = fs.statSync(srcPath).size;
    totalOriginal += origSize;

    const maxWidth = Math.max(...target.widths);
    const minWidth = Math.min(...target.widths);
    let mobileAvifKB = 0;
    let maxAvifKB = 0;
    let maxWebpKB = 0;

    for (const width of target.widths) {
      const avifOut = path.join(IMG_DIR, `${baseName}-${width}w.avif`);
      const webpOut = path.join(IMG_DIR, `${baseName}-${width}w.webp`);

      await sharp(srcPath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .avif({ quality: target.avifQuality, effort: 5 })
        .toFile(avifOut);

      await sharp(srcPath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: target.webpQuality, effort: 5 })
        .toFile(webpOut);

      const avifSize = fs.statSync(avifOut).size;
      const webpSize = fs.statSync(webpOut).size;

      if (width === minWidth) {
        totalMobileAvif += avifSize;
        mobileAvifKB = avifSize / 1024;
      }
      if (width === maxWidth) {
        totalDesktopAvif += avifSize;
        totalDesktopWebp += webpSize;
        maxAvifKB = avifSize / 1024;
        maxWebpKB = webpSize / 1024;
        // Mantener <baseName>.webp (tamaño máximo) para og:image y compatibilidad
        fs.copyFileSync(webpOut, path.join(IMG_DIR, `${baseName}.webp`));
      }
    }

    console.log(
      `${target.file} (${(origSize / 1024).toFixed(1)} KB) -> móvil ${minWidth}w AVIF: ${mobileAvifKB.toFixed(1)} KB | desktop ${maxWidth}w AVIF: ${maxAvifKB.toFixed(1)} KB / WebP: ${maxWebpKB.toFixed(1)} KB`
    );
  }

  console.log('---');
  console.log(`Originales:   ${(totalOriginal / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Móvil AVIF:   ${(totalMobileAvif / 1024).toFixed(1)} KB (${(totalMobileAvif / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Desktop AVIF: ${(totalDesktopAvif / 1024).toFixed(1)} KB (${(totalDesktopAvif / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Desktop WebP: ${(totalDesktopWebp / 1024).toFixed(1)} KB (${(totalDesktopWebp / 1024 / 1024).toFixed(2)} MB)`);
}

optimizeImages().catch((err) => {
  console.error('Error optimizando imágenes:', err);
  process.exit(1);
});
