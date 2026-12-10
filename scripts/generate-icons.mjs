import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size, maskable = false) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const pad = maskable ? size * 0.2 : size * 0.14;
  const bodyW = size - pad * 2;
  const bodyH = bodyW * 0.62;
  const bodyX0 = cx - bodyW * 0.52;
  const bodyX1 = cx + bodyW * 0.22;
  const bodyY0 = cy - bodyH / 2;
  const bodyY1 = cy + bodyH / 2;
  const cornerR = bodyH * 0.22;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x += 1) {
      const idx = rowStart + 1 + x * 4;
      // Dark zinc gradient background (#09090b -> #111827)
      let r = 10 + Math.round((y / size) * 8);
      let g = 12 + Math.round((y / size) * 14);
      let b = 15 + Math.round((y / size) * 16);

      // Subtle emerald radial glow
      const dist = Math.hypot(x - cx, y - cy) / (size * 0.5);
      if (dist < 0.85) {
        const glow = Math.pow(1 - dist / 0.85, 2) * 0.35;
        g = Math.min(255, Math.round(g + 160 * glow));
        b = Math.min(255, Math.round(b + 100 * glow));
      }

      // Rounded camera body
      const rx = Math.max(bodyX0 + cornerR - x, 0, x - (bodyX1 - cornerR));
      const ry = Math.max(bodyY0 + cornerR - y, 0, y - (bodyY1 - cornerR));
      const inBody = Math.hypot(rx, ry) <= cornerR && x >= bodyX0 && x <= bodyX1 && y >= bodyY0 && y <= bodyY1;

      // Camera lens triangle on right side
      const triX0 = bodyX1 + size * 0.02;
      const triX1 = cx + bodyW * 0.52;
      let inTri = false;
      if (x >= triX0 && x <= triX1) {
        const t = (x - triX0) / Math.max(1, triX1 - triX0);
        const halfH = bodyH * (0.18 + t * 0.26);
        if (Math.abs(y - cy) <= halfH) {
          inTri = true;
        }
      }

      if (inBody || inTri) {
        r = 52;
        g = 211;
        b = 153; // emerald-400
      }

      // Inner lens circle cutout
      const lensDist = Math.hypot(x - (bodyX0 + (bodyX1 - bodyX0) * 0.5), y - cy);
      if (lensDist < bodyH * 0.2) {
        r = 9;
        g = 9;
        b = 11;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIconPng(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIconPng(512, false));
fs.writeFileSync(path.join(outDir, 'icon-512-maskable.png'), renderIconPng(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIconPng(180, false));
console.log('PWA icons generated in public/icons/');
