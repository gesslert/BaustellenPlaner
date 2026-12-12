// Erzeugt die App-Icons (Leitkegel auf orangem Grund) als PNG ohne externe Abhängigkeiten.
// Aufruf: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const ORANGE = [234, 88, 12];
const WHITE = [255, 255, 255];
const DARK = [30, 41, 59];

function pixel(x, y) {
  // x, y in 0..1
  const coneTop = 0.2, coneBottom = 0.74, cx = 0.5;
  if (y >= 0.74 && y <= 0.8 && x >= 0.22 && x <= 0.78) return DARK; // Fuß
  if (y >= coneTop && y < coneBottom) {
    const t = (y - coneTop) / (coneBottom - coneTop);
    const half = 0.05 + t * 0.2;
    if (Math.abs(x - cx) <= half) {
      const stripe = (t > 0.3 && t < 0.45) || (t > 0.65 && t < 0.8);
      return stripe ? ORANGE : WHITE;
    }
  }
  return ORANGE;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const ss = 3; // Supersampling für glatte Kanten
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const p = pixel((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size);
        r += p[0]; g += p[1]; b += p[2];
      }
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r / (ss * ss); raw[o + 1] = g / (ss * ss); raw[o + 2] = b / (ss * ss);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/icon-192.png', png(192));
writeFileSync('public/icon-512.png', png(512));
writeFileSync('public/apple-touch-icon.png', png(180));
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="18" fill="#ea580c"/>
<polygon points="45,20 55,20 75,74 25,74" fill="#fff"/>
<polygon points="37.4,42.4 62.6,42.4 66,51 34,51" fill="#ea580c"/>
<polygon points="32.6,55.2 67.4,55.2 70.8,63.6 29.2,63.6" fill="#ea580c"/>
<rect x="22" y="74" width="56" height="6" fill="#1e293b"/>
</svg>
`);
console.log('Icons geschrieben: public/icon-192.png, icon-512.png, apple-touch-icon.png, favicon.svg');
