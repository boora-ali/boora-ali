/**
 * Gera public/og-image.png (1200×630) com a identidade calm-rebrand:
 * fundo off-white, pin coral, "Boora Ali" em sentence case e o tagline.
 *
 * Uso: node scripts/generate-og-image.mjs
 * Fonte: DM Sans quando instalada no sistema (fontconfig); senão cai para sans-serif.
 */
import sharp from 'sharp';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const svgPath = join(__dirname, '../public/bora-ali-mark.svg');
const outPath = join(__dirname, '../public/og-image.png');

const W = 1200;
const H = 630;
const LOGO_SIZE = 260;
const BG = '#FBF8F5';
const TEXT = '#2B2622';
const MUTED = '#6B625B';
const BORDER = '#ECE5DE';
const FONT = "'DM Sans', 'Inter', 'Helvetica Neue', Arial, sans-serif";

const logoBuffer = await sharp(readFileSync(svgPath))
  .resize(LOGO_SIZE, LOGO_SIZE)
  .png()
  .toBuffer();

const textX = 140 + LOGO_SIZE + 56;
const baseSvg = `
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <rect x="40" y="40" width="${W - 80}" height="${H - 80}" rx="32" fill="#FFFFFF" stroke="${BORDER}" stroke-width="2"/>
  <text x="${textX}" y="${H / 2 - 10}" font-family="${FONT}" font-size="76" font-weight="600" fill="${TEXT}">Boora Ali</text>
  <text x="${textX}" y="${H / 2 + 56}" font-family="${FONT}" font-size="38" font-weight="400" fill="${MUTED}">Seu diário de lugares</text>
</svg>`;

await sharp(Buffer.from(baseSvg))
  .composite([{ input: logoBuffer, top: Math.round(H / 2 - LOGO_SIZE / 2), left: 140 }])
  .png({ compressionLevel: 9 })
  .toFile(outPath);

console.log(`og-image.png gerado em ${outPath}`);
