#!/usr/bin/env node
/**
 * Reproducible generator for AMSTD ClassicGames icons, splash art, and WAV effects.
 * Run: node scripts/generate-assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const assetsDir = path.join(root, 'assets');
const soundsDir = path.join(assetsDir, 'sounds');

fs.mkdirSync(soundsDir, { recursive: true });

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

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writePng(filePath, width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function createCanvas(width, height, fill = [0, 0, 0, 0]) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return { width, height, data };
}

function setPixel(canvas, x, y, color) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= canvas.width || iy >= canvas.height) return;
  const i = (iy * canvas.width + ix) * 4;
  const srcA = color[3] / 255;
  const dstA = canvas.data[i + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  canvas.data[i] = Math.round((color[0] * srcA + canvas.data[i] * dstA * (1 - srcA)) / outA);
  canvas.data[i + 1] = Math.round((color[1] * srcA + canvas.data[i + 1] * dstA * (1 - srcA)) / outA);
  canvas.data[i + 2] = Math.round((color[2] * srcA + canvas.data[i + 2] * dstA * (1 - srcA)) / outA);
  canvas.data[i + 3] = Math.round(outA * 255);
}

function fillRect(canvas, x, y, w, h, color) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(canvas.width, Math.ceil(x + w));
  const y1 = Math.min(canvas.height, Math.ceil(y + h));
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      setPixel(canvas, px, py, color);
    }
  }
}

function fillCircle(canvas, cx, cy, r, color) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r2) setPixel(canvas, x, y, color);
    }
  }
}

function hex(color, alpha = 255) {
  const n = color.replace('#', '');
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16), alpha];
}

function glowCircle(canvas, cx, cy, r, color, glow = 18) {
  for (let i = glow; i >= 1; i -= 1) {
    fillCircle(canvas, cx, cy, r + i, [...color.slice(0, 3), Math.round(10 + (glow - i) * 2)]);
  }
  fillCircle(canvas, cx, cy, r, color);
}

function drawBlock(canvas, x, y, size, color, glow = true) {
  if (glow) {
    fillRect(canvas, x - 8, y - 8, size + 16, size + 16, [...color.slice(0, 3), 28]);
    fillRect(canvas, x - 4, y - 4, size + 8, size + 8, [...color.slice(0, 3), 48]);
  }
  fillRect(canvas, x, y, size, size, color);
  fillRect(canvas, x + 3, y + 3, size - 10, 4, [255, 255, 255, 70]);
}

function drawIcon(canvas, { transparent = false, mono = false } = {}) {
  const navy = hex('#0D0D1A');
  if (!transparent) {
    fillRect(canvas, 0, 0, canvas.width, canvas.height, navy);
    fillCircle(canvas, 512, 512, 470, hex('#12122A'));
  }

  const cyan = mono ? [255, 255, 255, 255] : hex('#00E5FF');
  const violet = mono ? [255, 255, 255, 255] : hex('#B24CFF');
  const yellow = mono ? [255, 255, 255, 255] : hex('#FFE600');
  const pink = mono ? [255, 255, 255, 255] : hex('#FF2D95');
  const blue = mono ? [220, 220, 220, 255] : hex('#3478FF');

  // Maze-inspired frame
  const wall = mono ? [255, 255, 255, 255] : hex('#3D7BFF');
  fillRect(canvas, 168, 168, 688, 28, wall);
  fillRect(canvas, 168, 828, 688, 28, wall);
  fillRect(canvas, 168, 168, 28, 688, wall);
  fillRect(canvas, 828, 168, 28, 688, wall);
  fillRect(canvas, 300, 300, 180, 22, wall);
  fillRect(canvas, 544, 300, 180, 22, wall);
  fillRect(canvas, 300, 702, 180, 22, wall);
  fillRect(canvas, 544, 702, 180, 22, wall);
  fillRect(canvas, 300, 300, 22, 140, wall);
  fillRect(canvas, 702, 300, 22, 140, wall);
  fillRect(canvas, 300, 584, 22, 140, wall);
  fillRect(canvas, 702, 584, 22, 140, wall);

  // Falling-block cluster
  const s = 78;
  drawBlock(canvas, 292, 430, s, cyan, !mono);
  drawBlock(canvas, 292 + s + 10, 430, s, cyan, !mono);
  drawBlock(canvas, 292 + (s + 10) * 2, 430, s, cyan, !mono);
  drawBlock(canvas, 292 + s + 10, 430 - s - 10, s, violet, !mono);
  drawBlock(canvas, 292 + (s + 10) * 2, 430 + s + 10, s, pink, !mono);
  drawBlock(canvas, 292, 430 + s + 10, s, yellow, !mono);

  // Arcade pellet / player mark
  glowCircle(canvas, 690, 512, 34, yellow, mono ? 0 : 16);
  fillCircle(canvas, 742, 512, 10, blue);
  fillCircle(canvas, 778, 512, 8, cyan);
}

function writeWav(filePath, samples, sampleRate = 22050) {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i += 1) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function tone({ freq, duration, volume = 0.28, type = 'square', slide = 0, sampleRate = 22050 }) {
  const n = Math.floor(duration * sampleRate);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / sampleRate;
    const f = freq + slide * (i / n);
    const env = Math.min(1, i / 80) * Math.min(1, (n - i) / 180);
    const phase = 2 * Math.PI * f * t;
    let s = Math.sin(phase);
    if (type === 'square') s = Math.sign(Math.sin(phase)) * 0.7;
    if (type === 'triangle') s = (2 / Math.PI) * Math.asin(Math.sin(phase));
    out[i] = s * volume * env;
  }
  return out;
}

function concat(parts) {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Float64Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function silence(duration, sampleRate = 22050) {
  return new Float64Array(Math.floor(duration * sampleRate));
}

const sounds = {
  'tetris-move.wav': tone({ freq: 420, duration: 0.04, volume: 0.16, type: 'square' }),
  'tetris-rotate.wav': tone({ freq: 620, duration: 0.05, volume: 0.18, type: 'triangle', slide: 80 }),
  'tetris-lock.wav': tone({ freq: 180, duration: 0.07, volume: 0.22, type: 'square', slide: -40 }),
  'tetris-clear.wav': concat([
    tone({ freq: 520, duration: 0.07, volume: 0.22 }),
    tone({ freq: 680, duration: 0.08, volume: 0.22 }),
  ]),
  'tetris-tetris.wav': concat([
    tone({ freq: 523, duration: 0.08, volume: 0.24 }),
    tone({ freq: 659, duration: 0.08, volume: 0.24 }),
    tone({ freq: 784, duration: 0.08, volume: 0.24 }),
    tone({ freq: 1046, duration: 0.16, volume: 0.26 }),
  ]),
  'tetris-levelup.wav': concat([
    tone({ freq: 440, duration: 0.07, volume: 0.22, type: 'triangle' }),
    tone({ freq: 660, duration: 0.1, volume: 0.24, type: 'triangle' }),
  ]),
  'tetris-gameover.wav': concat([
    tone({ freq: 320, duration: 0.12, volume: 0.22, slide: -80 }),
    tone({ freq: 180, duration: 0.2, volume: 0.22, slide: -40 }),
  ]),
  'pacman-pellet.wav': tone({ freq: 880, duration: 0.035, volume: 0.14, type: 'square' }),
  'pacman-power.wav': concat([
    tone({ freq: 240, duration: 0.08, volume: 0.22, type: 'triangle' }),
    tone({ freq: 360, duration: 0.1, volume: 0.22, type: 'triangle' }),
  ]),
  'pacman-ghost.wav': concat([
    tone({ freq: 700, duration: 0.06, volume: 0.22 }),
    tone({ freq: 980, duration: 0.08, volume: 0.22 }),
  ]),
  'pacman-fruit.wav': concat([
    tone({ freq: 600, duration: 0.06, volume: 0.2, type: 'triangle' }),
    tone({ freq: 900, duration: 0.08, volume: 0.22, type: 'triangle' }),
  ]),
  'pacman-death.wav': concat([
    tone({ freq: 500, duration: 0.08, volume: 0.22, slide: -120 }),
    tone({ freq: 280, duration: 0.1, volume: 0.22, slide: -80 }),
    tone({ freq: 140, duration: 0.16, volume: 0.2, slide: -40 }),
  ]),
  'pacman-level.wav': concat([
    tone({ freq: 523, duration: 0.07, volume: 0.22 }),
    silence(0.03),
    tone({ freq: 659, duration: 0.07, volume: 0.22 }),
    silence(0.03),
    tone({ freq: 784, duration: 0.12, volume: 0.24 }),
  ]),
  'pacman-gameover.wav': concat([
    tone({ freq: 300, duration: 0.12, volume: 0.22, type: 'triangle', slide: -60 }),
    tone({ freq: 160, duration: 0.22, volume: 0.22, type: 'triangle', slide: -40 }),
  ]),
};

const icon = createCanvas(1024, 1024, hex('#0D0D1A'));
drawIcon(icon);
writePng(path.join(assetsDir, 'icon.png'), 1024, 1024, icon.data);

const fg = createCanvas(1024, 1024, [0, 0, 0, 0]);
drawIcon(fg, { transparent: true });
writePng(path.join(assetsDir, 'android-icon-foreground.png'), 1024, 1024, fg.data);

const bg = createCanvas(1024, 1024, hex('#0D0D1A'));
fillCircle(bg, 512, 512, 480, hex('#12122A'));
writePng(path.join(assetsDir, 'android-icon-background.png'), 1024, 1024, bg.data);

const mono = createCanvas(1024, 1024, [0, 0, 0, 0]);
drawIcon(mono, { transparent: true, mono: true });
writePng(path.join(assetsDir, 'android-icon-monochrome.png'), 1024, 1024, mono.data);

const splash = createCanvas(1024, 1024, [0, 0, 0, 0]);
drawIcon(splash, { transparent: true });
writePng(path.join(assetsDir, 'splash-icon.png'), 1024, 1024, splash.data);

const fav = createCanvas(48, 48, hex('#0D0D1A'));
fillRect(fav, 8, 8, 32, 32, hex('#00E5FF'));
fillRect(fav, 14, 14, 8, 8, hex('#FFE600'));
writePng(path.join(assetsDir, 'favicon.png'), 48, 48, fav.data);

for (const [name, samples] of Object.entries(sounds)) {
  writeWav(path.join(soundsDir, name), samples);
}

console.log('Generated icons, splash art, and WAV effects.');
