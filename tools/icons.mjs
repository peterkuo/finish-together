// Original anti-aliased circular kitchen timer icon for Finish Together.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function mix(a, b, t) {
  const c = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * c),
    Math.round(a[1] + (b[1] - a[1]) * c),
    Math.round(a[2] + (b[2] - a[2]) * c)
  ];
}

function inArc(angle, start, end) {
  let a = angle;
  while (a < start) a += Math.PI * 2;
  return a <= end;
}

const BG = [0xf6, 0xf3, 0xec];        // Warm paper cream
const DIAL = [0xff, 0xfd, 0xf8];      // Ceramic white
const RING = [0x27, 0x30, 0x2a];      // Charcoal ink
const TICK = [0xb9, 0xb1, 0xa2];      // Warm stone ticks
const TERRACOTTA = [0xb8, 0x53, 0x2a]; // Dish arc 1 (accent)
const SAGE = [0x2f, 0x5d, 0x48];       // Dish arc 2
const OCHRE = [0xb5, 0x89, 0x3a];      // Dish arc 3

function sample(px, py, size) {
  const cx = size / 2;
  const cy = size / 2;
  const dx = px - cx;
  const dy = py - cy;
  const r = Math.hypot(dx, dy) / (size / 2);
  // Top = 0, clockwise
  const ang = Math.atan2(dx, -dy);
  const aNorm = ang < 0 ? ang + Math.PI * 2 : ang;

  let col = BG;

  // Ceramic dial face
  if (r <= 0.78) col = DIAL;

  // Subtle outer dial bezel
  if (r >= 0.745 && r <= 0.785) col = RING;

  // Subtle top crown mark (mechanical kitchen timer reference)
  if (Math.abs(dx / (size / 2)) < 0.08 && dy / (size / 2) > -0.89 && dy / (size / 2) < -0.785) {
    col = RING;
  }

  // 12 radial hour/5-minute ticks
  for (let i = 0; i < 12; i++) {
    const ta = (i * Math.PI * 2) / 12;
    const ux = Math.sin(ta);
    const uy = -Math.cos(ta);
    const proj = (dx * ux + dy * uy) / (size / 2);
    const perp = Math.abs(-dx * uy + dy * ux) / (size / 2);
    const len = i % 3 === 0 ? 0.625 : 0.66;
    const halfW = i % 3 === 0 ? 0.017 : 0.011;
    if (proj >= len && proj <= 0.72 && perp <= halfW) col = i === 0 ? TERRACOTTA : TICK;
  }

  // Three staggered dish arcs converging at 12 o'clock ("finish together")
  const tau = Math.PI * 2;
  if (r >= 0.49 && r <= 0.57 && inArc(aNorm, tau * 0.34, tau)) col = TERRACOTTA;
  if (r >= 0.37 && r <= 0.445 && inArc(aNorm, tau * 0.55, tau)) col = SAGE;
  if (r >= 0.255 && r <= 0.325 && inArc(aNorm, tau * 0.74, tau)) col = OCHRE;

  // Crisp end-cap dots at 12 o'clock finish line
  for (const [rc, c] of [[0.53, TERRACOTTA], [0.4075, SAGE], [0.29, OCHRE]]) {
    const capY = -rc;
    if (Math.hypot(dx / (size / 2), dy / (size / 2) - capY) <= 0.04) col = c;
  }

  // Vertical finish-together marker hairline from center to top bezel
  if (dy < 0 && Math.abs(dx / (size / 2)) <= 0.016 && r >= 0.08 && r <= 0.64) {
    col = RING;
  }

  // Center knob
  if (r <= 0.11) col = RING;
  if (r <= 0.048) col = DIAL;

  return col;
}

mkdirSync('icons', { recursive: true });
for (const size of [180, 192, 512]) {
  const rowBytes = size * 3 + 1;
  const raw = Buffer.alloc(rowBytes * size);
  const sub = size >= 512 ? 2 : 3; // Supersampling for crisp anti-aliasing
  for (let y = 0; y < size; y++) {
    raw[y * rowBytes] = 0;
    for (let x = 0; x < size; x++) {
      let rr = 0, gg = 0, bb = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const [r, g, b] = sample(x + (sx + 0.5) / sub, y + (sy + 0.5) / sub, size);
          rr += r; gg += g; bb += b;
        }
      }
      const n = sub * sub;
      const off = y * rowBytes + 1 + x * 3;
      raw[off] = Math.round(rr / n);
      raw[off + 1] = Math.round(gg / n);
      raw[off + 2] = Math.round(bb / n);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${size}.png`, png);
}
console.log('Generated kitchen timer icons: 180, 192, 512');
