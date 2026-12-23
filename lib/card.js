// Draws a business name onto the lit shop and returns it as a PNG, small and fast enough to run on Cloudflare's free plan.
// The picture is split when it is built (tools/town/card.mjs): everything above and below the sign is stored already compressed,
// only the rows with the sign are worked out here and stored as they are. No libraries.
const T = 50, GLOW = .26; // texels per metre on the sign, reach of the glow in metres
let crcTable = null;

function crc(bytes) {
  if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const M = 65521;
export function adler(bytes, a = 1, b = 0) { for (let i = 0; i < bytes.length;) { const e = Math.min(i + 3800, bytes.length); for (; i < e; i++) { a += bytes[i]; b += a; } a %= M; b %= M; } return [a, b]; }
/* checksum of x followed by y, from the two checksums and the length of y */
const join = ([a1, b1], [a2, b2], len2) => { const r = len2 % M, a = (a1 + M - 1) % M; return [(a + a2) % M, (((r * a) % M) + b1 + b2) % M]; };
export function chunk(type, data) {
  const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer);
  v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8); v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
  return out;
}

export function readCard(buffer) {
  const v = new DataView(buffer), n = v.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), card = { meta };
  let at = 4 + n;
  for (const [name, size] of meta.parts) { card[name] = new Uint8Array(buffer, at, size); at += size; }
  return card;
}

/* Normal letters if the name fits at full height, narrow ones if not, and two lines only when one would get too small.
   Returns null when a letter is not in the set. */
function layout(card, text) {
  const { order, track, w, h, sets } = card.meta, at = (c) => order.indexOf(c), n = order.length;
  for (const c of text) if (at(c) < 0) return null;
  const step = (k, s, i) => sets[k].glyphs[at(s[i])][2] + (i < s.length - 1 ? track + (card['kern' + k][at(s[i]) * n + at(s[i + 1])] - 128) / 400 : 0);
  const width = (k, s) => { let x = 0; for (let i = 0; i < s.length; i++) x += step(k, s, i); return x; };
  let best = null;
  const attempt = (lines) => sets.forEach((set, k) => { const size = Math.min(w * .97 / Math.max(...lines.map((s) => width(k, s))), h * (lines.length === 1 ? .93 : .43) / set.cap), tall = size * set.cap; if (!best || tall > best.tall * 1.03) best = { lines, size, tall, k }; });
  attempt([text]);
  const words = text.split(' ');
  if (best.tall < h * .4 && words.length > 1) { // broken where the two lines come out most even
    const long = (l) => Math.max(...l.map((s) => width(sets.length - 1, s)));
    attempt(words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).reduce((a, b) => long(b) < long(a) ? b : a));
  }
  const { lines, size, tall, k } = best, wide = Math.min(1.2, Math.max(1, w * .97 / (Math.max(...lines.map((s) => width(k, s))) * size))), gap = h * .13, all = lines.length * tall + (lines.length - 1) * gap, put = [];
  lines.forEach((line, j) => {
    let x = (w - width(k, line) * size * wide) / 2; const base = (h - all) / 2 + tall + j * (tall + gap); // from the top of the sign
    for (let i = 0; i < line.length; i++) { put.push([at(line[i]), x, base]); x += step(k, line, i) * size * wide; }
  });
  return { put, size, wide, set: sets[k], sdf: card['sdf' + k] };
}

export function drawCard(card, name) {
  const m = card.meta, plan = layout(card, name.toUpperCase()); if (!plan) return null;
  const { put, size, wide, set, sdf } = plan;
  // 1. the name as one distance field, flat, in sign space
  const bw = Math.ceil((m.w + 2 * GLOW) * T), bh = Math.ceil((m.h + 2 * GLOW) * T), field = new Uint8Array(bw * bh), P = m.pad, E = m.em;
  let lo = bw, hi = 0;
  for (const [g, x, base] of put) {
    const [ox, cw, , left, ch, top] = set.glyphs[g]; if (!cw) continue;
    const s = E / size, sx0 = s / wide, X = (x + GLOW) + (left - P) / sx0, Y = (base + GLOW) - (top + P) / s, step = sx0 / T;
    const x0 = Math.max(0, Math.ceil(X * T)), x1 = Math.min(bw - 1, Math.floor((X + cw / sx0) * T)), y0 = Math.max(0, Math.ceil(Y * T)), y1 = Math.min(bh - 1, Math.floor((Y + ch / s) * T)), stride = set.sdfWidth;
    lo = Math.min(lo, x0); hi = Math.max(hi, x1);
    for (let y = y0; y <= y1; y++) {
      const sy = Math.min(ch - 1.001, Math.max(0, (y / T - Y) * s)), iy = sy | 0, fy = sy - iy, row = iy * stride + ox, to = y * bw; let sx = Math.max(0, (x0 / T - X) * sx0);
      for (let q = x0; q <= x1; q++, sx += step) {
        const ix = sx < cw - 1.001 ? sx | 0 : cw - 2, fx = sx - ix, i = row + ix, a = sdf[i] + (sdf[i + 1] - sdf[i]) * fx, b = sdf[i + stride] + (sdf[i + stride + 1] - sdf[i + stride]) * fx, d = a + (b - a) * fy;
        if (d > field[to + q]) field[to + q] = d;
      }
    }

  }
  const perStep = (2 * P / 255) * (size / E); // metres per step of the field
  // 2. through the camera onto the picture
  const { W, y0: top, y1: bottom, H: hm } = m, rows = bottom - top, out = new Uint8Array(rows * (W + 1)), { bg, pal, lut } = card, L = m.look;
  const g1 = new Float32Array(256), g2 = new Float32Array(256); for (let i = 0; i < 256; i++) { const d = Math.max(0, (127.5 - i) * perStep); g1[i] = Math.exp(-d / L.near) * L.nearAmount * Math.max(0, 1 - d / GLOW); g2[i] = Math.exp(-d / L.far) * L.farAmount * Math.max(0, 1 - d / GLOW); }
  for (let y = 0; y < rows; y++) out.set(bg.subarray(y * W, y * W + W), y * (W + 1) + 1);
  const rowAt = (x, v) => (v * (hm[6] * x + hm[8]) - hm[3] * x - hm[5]) / (hm[4] - v * hm[7]) - top, last = Math.min(hi, bw - 1), foot = (bh - 1) / T - GLOW;
  for (let x = 0; x < W; x++) { // only the strip of each column that the sign and its glow can touch
    const ya = Math.max(0, Math.ceil(rowAt(x, -GLOW))), yb = Math.min(rows - 1, Math.floor(rowAt(x, foot)));
    for (let y = ya; y <= yb; y++) {
      const Y = y + top, z = hm[6] * x + hm[7] * Y + hm[8], u = ((hm[0] * x + hm[1] * Y + hm[2]) / z + GLOW) * T, v = ((hm[3] * x + hm[4] * Y + hm[5]) / z + GLOW) * T;
      if (u < lo || u >= last || v < 0 || v >= bh - 1) continue;
      const iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, i = iv * bw + iu, a = field[i] + (field[i + 1] - field[i]) * fu, b = field[i + bw] + (field[i + bw + 1] - field[i + bw]) * fu, d = a + (b - a) * fv;
      if (d < 1) continue;
      const p = bg[y * W + x] * 3, f = Math.min(1, Math.max(0, (d - 127.5) * perStep * m.px + .5)), n = g1[d | 0], r = g2[d | 0], k = ((x * 7 + Y * 13) & 15) - 7.5; // a little noise hides the steps between palette colours
      let R = pal[p] + n * L.nearColor[0] + r * L.farColor[0], G = pal[p + 1] + n * L.nearColor[1] + r * L.farColor[1], B = pal[p + 2] + n * L.nearColor[2] + r * L.farColor[2];
      if (f > 0) { const c = Math.min(1, (d - 127.5) * perStep / .016); R += (L.edge[0] + (L.face[0] - L.edge[0]) * c - R) * f; G += (L.edge[1] + (L.face[1] - L.edge[1]) * c - G) * f; B += (L.edge[2] + (L.face[2] - L.edge[2]) * c - B) * f; }
      R += k; G += k; B += k; R = R < 0 ? 0 : R > 255 ? 255 : R; G = G < 0 ? 0 : G > 255 ? 255 : G; B = B < 0 ? 0 : B > 255 ? 255 : B;
      out[y * (W + 1) + 1 + x] = lut[((R >> 3) << 10) | ((G >> 3) << 5) | (B >> 3)];
    }
  }
  // 3. one PNG: ready-made start, the sign rows as stored blocks, ready-made end, checksum
  const blocks = Math.ceil(out.length / 65535), mid = new Uint8Array(out.length + blocks * 5);
  for (let i = 0, q = 0; i < blocks; i++) { const part = out.subarray(i * 65535, (i + 1) * 65535), n = part.length; mid[q++] = 0; mid[q++] = n & 255; mid[q++] = n >> 8; mid[q++] = ~n & 255; mid[q++] = (~n >> 8) & 255; mid.set(part, q); q += n; }
  const sum = join(join(m.sumA, adler(out), out.length), m.sumC, m.lenC), tail = new Uint8Array([sum[1] >> 8, sum[1] & 255, sum[0] >> 8, sum[0] & 255]);
  const parts = [card.head, card.a, chunk('IDAT', mid), card.c, chunk('IDAT', tail), chunk('IEND', new Uint8Array(0))], png = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0; for (const p of parts) { png.set(p, at); at += p.length; }
  return png;
}
