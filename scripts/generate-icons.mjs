import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = resolve(ROOT, 'public');

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const BLOCKS = [
  // [col, row, color] on a 5x5 virtual grid centred on the icon
  [2, 0, '#22E5FF'],
  [1, 1, '#C35BFF'],
  [2, 1, '#3DFF8B'],
  [3, 1, '#FFE14D'],
  [2, 2, '#FF4D6D'],
];

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const bgTop = hexToRgb('#182342');
  const bgBottom = hexToRgb('#0B0F1A');
  const cell = size * 0.152;
  const gap = size * 0.022;
  const gridSize = cell * 5 + gap * 4;
  const originX = (size - gridSize) / 2;
  const originY = (size - gridSize) / 2;
  const radius = size * 0.16;
  const blockRadius = cell * 0.2;

  const insideRounded = (x, y, rx, ry, rw, rh, r) => {
    if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
    const cx = Math.min(Math.max(x, rx + r), rx + rw - r);
    const cy = Math.min(Math.max(y, ry + r), ry + rh - r);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const t = y / (size - 1);
      let r = Math.round(bgTop[0] + (bgBottom[0] - bgTop[0]) * t);
      let g = Math.round(bgTop[1] + (bgBottom[1] - bgTop[1]) * t);
      let b = Math.round(bgTop[2] + (bgBottom[2] - bgTop[2]) * t);
      let a = 255;

      if (!insideRounded(x + 0.5, y + 0.5, 0, 0, size, size, radius)) {
        a = 0;
      } else {
        for (const [col, row, hex] of BLOCKS) {
          const bx = originX + col * (cell + gap);
          const by = originY + row * (cell + gap);
          if (insideRounded(x + 0.5, y + 0.5, bx, by, cell, cell, blockRadius)) {
            const [br, bg, bb] = hexToRgb(hex);
            r = br;
            g = bg;
            b = bb;
            const edge = insideRounded(
              x + 0.5,
              y + 0.5,
              bx + cell * 0.09,
              by + cell * 0.09,
              cell * 0.82,
              cell * 0.82,
              blockRadius * 0.75,
            );
            if (!edge) {
              r = Math.round(br * 0.72 + 255 * 0.28);
              g = Math.round(bg * 0.72 + 255 * 0.28);
              b = Math.round(bb * 0.72 + 255 * 0.28);
            }
            break;
          }
        }
      }
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    }
  }
  return encodePng(size, size, rgba);
}

const targets = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
];

for (const [name, size] of targets) {
  const png = renderIcon(size);
  writeFileSync(resolve(PUBLIC_DIR, name), png);
  console.log(`generated public/${name} (${png.length} bytes)`);
}
