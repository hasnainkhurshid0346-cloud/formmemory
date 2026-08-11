/**
 * Generates simple placeholder PNG icons for the extension.
 * Real icons will replace these before Chrome Web Store submission.
 *
 * Run with: node scripts/generate-icons.mjs
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(__dirname, '..', 'public', 'icons');

mkdirSync(iconsDir, { recursive: true });

/**
 * Generate a minimal valid PNG file with a solid color.
 *
 * A PNG file has:
 * 1. PNG signature (8 bytes)
 * 2. IHDR chunk (image header)
 * 3. IDAT chunk (image data — compressed pixels)
 * 4. IEND chunk (end marker)
 *
 * We create the simplest possible valid PNG: 1x1 pixel images
 * scaled up. For real icons we would use a proper image.
 */
function createSimplePNG(size) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk: width, height, bit depth, color type, etc.
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);   // width
  ihdrData.writeUInt32BE(size, 4);   // height
  ihdrData[8] = 8;                    // bit depth
  ihdrData[9] = 2;                    // color type: RGB
  ihdrData[10] = 0;                   // compression
  ihdrData[11] = 0;                   // filter
  ihdrData[12] = 0;                   // interlace

  const ihdrCrc = crc32(Buffer.concat([Buffer.from('IHDR'), ihdrData]));
  const ihdr = Buffer.concat([
    Buffer.from([0, 0, 0, 13]),
    Buffer.from('IHDR'),
    ihdrData,
    ihdrCrc,
  ]);

  // Simple IDAT: solid indigo color (#6366f1 = 99, 102, 241)
  // Each row starts with filter byte 0, then RGB pixels
  const rowSize = 1 + size * 3;
  const rawData = Buffer.alloc(rowSize * size);

  for (let y = 0; y < size; y++) {
    const rowStart = y * rowSize;
    rawData[rowStart] = 0; // filter type: None
    for (let x = 0; x < size; x++) {
      const pixelStart = rowStart + 1 + x * 3;
      rawData[pixelStart] = 99;   // R
      rawData[pixelStart + 1] = 102; // G
      rawData[pixelStart + 2] = 241; // B (#6366f1)
    }
  }

  // Compress with zlib (deflate)
  // For simplicity we use a stored (uncompressed) deflate block
  const compressed = deflateStore(rawData);

  const idatCrc = crc32(Buffer.concat([Buffer.from('IDAT'), compressed]));
  const idat = Buffer.concat([
    Buffer.alloc(4),
    Buffer.from('IDAT'),
    compressed,
    idatCrc,
  ]);
  idat.writeUInt32BE(compressed.length, 0);

  // IEND chunk
  const iend = Buffer.concat([
    Buffer.from([0, 0, 0, 0]),
    Buffer.from('IEND'),
    Buffer.from([174, 66, 96, 130]), // CRC of IEND
  ]);

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function deflateStore(data) {
  // Stored deflate block (no compression, method 0)
  const len = data.length;
  const nlen = (~len) & 0xffff;

  const result = Buffer.alloc(2 + 5 + len);
  result[0] = 0x78; // zlib header
  result[1] = 0x01; // compression level

  result[2] = 0x01; // final block, stored
  result.writeUInt16LE(len & 0xffff, 3);
  result.writeUInt16LE(nlen & 0xffff, 5);
  data.copy(result, 7);

  return result.slice(0, 7 + len);
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  crc = (crc ^ 0xffffffff) >>> 0;
  const result = Buffer.alloc(4);
  result.writeUInt32BE(crc, 0);
  return result;
}

// Generate icons for all required sizes
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  const png = createSimplePNG(size);
  const filepath = join(iconsDir, `icon${size}.png`);
  writeFileSync(filepath, png);
  console.log(`Created icon${size}.png (${png.length} bytes)`);
}

console.log('\nPlaceholder icons created in public/icons/');
console.log('Replace with real icons before Chrome Web Store submission.');