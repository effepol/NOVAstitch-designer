// NOVAstitch Designer, modulo w: il peso delle immagini nel manuale PDF (B115).
//
// pdf.mjs mette ogni immagine della wiki alla sua misura in pagina; questo file decide
// soltanto con quali byte. La misura e il posto in pagina non cambiano, quindi testo e
// pagine restano quelli di prima.
//
//   - foto degli esempi («esempio-» nel nome del file): al massimo FOTO_DPI punti per
//     pollice alla misura in pagina, in JPEG di qualità FOTO_Q;
//   - schermate e figure con scritte: al massimo ALTRE_DPI, in JPEG di qualità ALTRE_Q
//     solo se pesa almeno un terzo meno del PNG; se no restano PNG, senza perdita.
//   - un'immagine non si ingrandisce mai.
//
// Niente dipendenze nuove: il PNG si legge e si scrive con @pdf-lib/upng, che arriva con
// pdf-lib; il JPEG (baseline, colori pieni 4:4:4) lo scrive l'encoder qui sotto.

export const FOTO_DPI = 170;
export const FOTO_Q = 85;
export const ALTRE_DPI = 250;
export const ALTRE_Q = 85;
export const JPEG_SE = 0.67; // JPEG solo se pesa meno di questa parte del PNG

const MM_PER_INCH = 25.4;

/** I byte da mettere nel PDF per un PNG largo wMm millimetri in pagina. */
export function lighter(UPNG, name, bytes, wMm) {
  const img = UPNG.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const foto = /esempio-/.test(name);
  const dpi = foto ? FOTO_DPI : ALTRE_DPI;
  const q = foto ? FOTO_Q : ALTRE_Q;
  const px = Math.max(1, Math.round((wMm / MM_PER_INCH) * dpi));
  const rgba = new Uint8Array(UPNG.toRGBA8(img)[0]);
  const rgb = onWhite(rgba, img.width, img.height);
  let w = img.width;
  let h = img.height;
  let pix = rgb;
  if (img.width > px) {
    w = px;
    h = Math.max(1, Math.round((img.height * px) / img.width));
    pix = resample(rgb, img.width, img.height, w, h);
  }
  const jpg = encodeJpeg(pix, w, h, q);
  if (foto) return { bytes: jpg, type: "jpg" };
  const smaller = w === img.width ? bytes : pngOf(UPNG, pix, w, h);
  const png = smaller.length <= bytes.length ? smaller : bytes;
  if (jpg.length < JPEG_SE * png.length) return { bytes: jpg, type: "jpg" };
  return { bytes: png, type: "png" };
}

function pngOf(UPNG, rgb, w, h) {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0, j = 0; i < w * h; i++, j += 3) {
    rgba[i * 4] = rgb[j];
    rgba[i * 4 + 1] = rgb[j + 1];
    rgba[i * 4 + 2] = rgb[j + 2];
    rgba[i * 4 + 3] = 255;
  }
  return new Uint8Array(UPNG.encode([rgba.buffer], w, h, 0));
}

/** RGBA su fondo bianco → RGB. */
function onWhite(rgba, w, h) {
  const out = new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < w * h; i++, j += 3) {
    const a = rgba[i * 4 + 3] / 255;
    out[j] = Math.round(rgba[i * 4] * a + 255 * (1 - a));
    out[j + 1] = Math.round(rgba[i * 4 + 1] * a + 255 * (1 - a));
    out[j + 2] = Math.round(rgba[i * 4 + 2] * a + 255 * (1 - a));
  }
  return out;
}

/** Riduzione per media d'area (ogni pixel nuovo è la media dei pixel vecchi che copre). */
export function resample(src, sw, sh, dw, dh) {
  const sx = sw / dw;
  const sy = sh / dh;
  const out = new Uint8Array(dw * dh * 3);
  const acc = new Float64Array(dw * 3);
  for (let y = 0; y < dh; y++) {
    const y0 = y * sy;
    const y1 = y0 + sy;
    acc.fill(0);
    for (let yy = Math.floor(y0); yy < Math.min(sh, Math.ceil(y1)); yy++) {
      const wy = Math.min(y1, yy + 1) - Math.max(y0, yy);
      if (wy <= 0) continue;
      const row = yy * sw * 3;
      for (let x = 0; x < dw; x++) {
        const x0 = x * sx;
        const x1 = x0 + sx;
        let r = 0, g = 0, b = 0;
        for (let xx = Math.floor(x0); xx < Math.min(sw, Math.ceil(x1)); xx++) {
          const wx = Math.min(x1, xx + 1) - Math.max(x0, xx);
          if (wx <= 0) continue;
          const p = row + xx * 3;
          r += src[p] * wx;
          g += src[p + 1] * wx;
          b += src[p + 2] * wx;
        }
        acc[x * 3] += r * wy;
        acc[x * 3 + 1] += g * wy;
        acc[x * 3 + 2] += b * wy;
      }
    }
    const area = sx * sy;
    for (let x = 0; x < dw * 3; x++) out[y * dw * 3 + x] = Math.max(0, Math.min(255, Math.round(acc[x] / area)));
  }
  return out;
}

// ---------- encoder JPEG baseline (tabelle standard dell'Allegato K di ITU T.81) ----------

const ZIGZAG = [
  0, 1, 5, 6, 14, 15, 27, 28, 2, 4, 7, 13, 16, 26, 29, 42, 3, 8, 12, 17, 25, 30, 41, 43, 9, 11, 18, 24, 31, 40, 44, 53,
  10, 19, 23, 32, 39, 45, 52, 54, 20, 22, 33, 38, 46, 51, 55, 60, 21, 34, 37, 47, 50, 56, 59, 61, 35, 36, 48, 49, 57, 58, 62, 63,
];
const Y_Q = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const C_Q = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
];
const DC_L_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_L_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const DC_C_BITS = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const DC_C_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_L_BITS = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const AC_L_VALS = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
  0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
  0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
  0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
];
const AC_C_BITS = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const AC_C_VALS = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
  0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
  0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
  0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
  0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
];

function huffTable(bits, vals) {
  const codes = new Map();
  let code = 0;
  let k = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < bits[len - 1]; i++) codes.set(vals[k++], [code++, len]);
    code <<= 1;
  }
  return codes;
}
const DC_L = huffTable(DC_L_BITS, DC_L_VALS);
const DC_C = huffTable(DC_C_BITS, DC_C_VALS);
const AC_L = huffTable(AC_L_BITS, AC_L_VALS);
const AC_C = huffTable(AC_C_BITS, AC_C_VALS);

function scaledQ(base, quality) {
  const q = Math.max(1, Math.min(100, quality));
  const s = q < 50 ? 5000 / q : 200 - 2 * q;
  return base.map((v) => Math.max(1, Math.min(255, Math.floor((v * s + 50) / 100))));
}

// DCT separabile 8×8 con coseni precalcolati: lenta ma semplice e esatta.
const COS = new Float64Array(64);
for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = Math.cos(((2 * x + 1) * u * Math.PI) / 16);
const CU = (u) => (u === 0 ? Math.SQRT1_2 : 1);

function fdct(block, out) {
  const tmp = new Float64Array(64);
  for (let y = 0; y < 8; y++)
    for (let u = 0; u < 8; u++) {
      let s = 0;
      for (let x = 0; x < 8; x++) s += block[y * 8 + x] * COS[x * 8 + u];
      tmp[y * 8 + u] = s * CU(u) * 0.5;
    }
  for (let u = 0; u < 8; u++)
    for (let v = 0; v < 8; v++) {
      let s = 0;
      for (let y = 0; y < 8; y++) s += tmp[y * 8 + u] * COS[y * 8 + v];
      out[v * 8 + u] = s * CU(v) * 0.5;
    }
}

class Bits {
  constructor() { this.buf = []; this.acc = 0; this.n = 0; }
  byte(b) { this.buf.push(b & 255); }
  word(w) { this.byte(w >> 8); this.byte(w); }
  put(code, len) {
    for (let i = len - 1; i >= 0; i--) {
      this.acc = (this.acc << 1) | ((code >> i) & 1);
      if (++this.n === 8) {
        this.buf.push(this.acc);
        if (this.acc === 0xff) this.buf.push(0);
        this.acc = 0;
        this.n = 0;
      }
    }
  }
  flush() { while (this.n !== 0) this.put(1, 1); }
}

function category(v) {
  let a = Math.abs(v);
  let n = 0;
  while (a) { n++; a >>= 1; }
  return n;
}
function bitsOf(v, n) { return v >= 0 ? v : v + (1 << n) - 1; }

/** RGB (3 byte per pixel) → JPEG baseline, 4:4:4. */
export function encodeJpeg(rgb, w, h, quality) {
  const qy = scaledQ(Y_Q, quality);
  const qc = scaledQ(C_Q, quality);
  const o = new Bits();
  o.word(0xffd8);
  // APP0 JFIF
  o.word(0xffe0); o.word(16); [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0].forEach((b) => o.byte(b));
  // DQT
  o.word(0xffdb); o.word(2 + 65 * 2);
  o.byte(0); for (let i = 0; i < 64; i++) o.byte(qy[ZIGZAG.indexOf(i)]);
  o.byte(1); for (let i = 0; i < 64; i++) o.byte(qc[ZIGZAG.indexOf(i)]);
  // SOF0
  o.word(0xffc0); o.word(17); o.byte(8); o.word(h); o.word(w); o.byte(3);
  [[1, 0], [2, 1], [3, 1]].forEach(([id, t]) => { o.byte(id); o.byte(0x11); o.byte(t); });
  // DHT
  const dht = (cls, bits, vals) => { o.byte(cls); bits.forEach((b) => o.byte(b)); vals.forEach((v) => o.byte(v)); };
  o.word(0xffc4);
  o.word(2 + 4 * 17 + DC_L_VALS.length + DC_C_VALS.length + AC_L_VALS.length + AC_C_VALS.length);
  dht(0x00, DC_L_BITS, DC_L_VALS); dht(0x10, AC_L_BITS, AC_L_VALS);
  dht(0x01, DC_C_BITS, DC_C_VALS); dht(0x11, AC_C_BITS, AC_C_VALS);
  // SOS
  o.word(0xffda); o.word(12); o.byte(3);
  o.byte(1); o.byte(0x00); o.byte(2); o.byte(0x11); o.byte(3); o.byte(0x11);
  o.byte(0); o.byte(63); o.byte(0);

  const prev = [0, 0, 0];
  const blk = new Float64Array(64);
  const coef = new Float64Array(64);
  const comps = [new Float64Array(64), new Float64Array(64), new Float64Array(64)];
  for (let by = 0; by < h; by += 8)
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const px = Math.min(w - 1, bx + x);
          const py = Math.min(h - 1, by + y);
          const p = (py * w + px) * 3;
          const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2];
          comps[0][y * 8 + x] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          comps[1][y * 8 + x] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          comps[2][y * 8 + x] = 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
      for (let c = 0; c < 3; c++) {
        blk.set(comps[c]);
        fdct(blk, coef);
        const q = c === 0 ? qy : qc;
        const zz = new Int32Array(64);
        for (let i = 0; i < 64; i++) zz[ZIGZAG[i]] = Math.round(coef[i] / q[i]);
        const dc = c === 0 ? DC_L : DC_C;
        const ac = c === 0 ? AC_L : AC_C;
        const d = zz[0] - prev[c];
        prev[c] = zz[0];
        const n = category(d);
        const [code, len] = dc.get(n);
        o.put(code, len);
        if (n) o.put(bitsOf(d, n), n);
        let run = 0;
        for (let i = 1; i < 64; i++) {
          const v = zz[i];
          if (v === 0) { run++; continue; }
          while (run > 15) { const z = ac.get(0xf0); o.put(z[0], z[1]); run -= 16; }
          const m = category(v);
          const e = ac.get((run << 4) | m);
          o.put(e[0], e[1]);
          o.put(bitsOf(v, m), m);
          run = 0;
        }
        if (run > 0) { const e = ac.get(0x00); o.put(e[0], e[1]); }
      }
    }
  o.flush();
  o.word(0xffd9);
  return new Uint8Array(o.buf);
}
