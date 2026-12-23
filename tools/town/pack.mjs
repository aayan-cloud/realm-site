// Pack a bake into assets/town/. usage: node tools/town/pack.mjs <module> [outDir=assets/town]   Format: tools/town/FORMAT.md
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { sharp } from '../../work/local.mjs'; // where sharp lives on this computer, not published
const mod = process.argv[2], out = process.argv[3] || 'assets/town', src = path.join('work/bake', mod); fs.mkdirSync(out, { recursive: true });
const LAYERS = ['moon', 'lamps', 'shop', 'sign', 'street', 'dawn'];
// The engine's exposure expects each layer to peak (p99 over the lit texels near the shop) about here. Tune the balance of the picture with these.
const TARGET = { moon: .5, lamps: 1.3, shop: 3.6, sign: 1.7, street: 1, dawn: 1.9 };
const SETS = { d: { albedo: [4096, 68], light: [2048, 74], road: [1024, 76] }, m: { albedo: [2048, 30], light: [1024, 36], road: [1024, 32] } };
const BOOST = { shop: 18, sign: 18, lamps: 4 };  // phone set: bytes go to the layers that carry the lit shop
const f32 = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const meta = JSON.parse(fs.readFileSync(path.join(src, 'meta.json'), 'utf8')), V = f32(path.join(src, 'verts.f32')), W = 11, n = meta.verts;
const ib = fs.readFileSync(path.join(src, 'index.u32')), X = new Uint32Array(ib.buffer, ib.byteOffset, ib.length / 4);

// ---- geometry: near group on a fine grid, everything else on a coarse one
const R = meta.ranges, group = new Uint8Array(n).fill(1); for (let i = R.near[0]; i < R.near[0] + R.near[1]; i++) group[X[i]] = 0;
const quant = [0, 1].map(g => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) if (group[i] === g) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i * W + k]); hi[k] = Math.max(hi[k], V[i * W + k]); } return { o: lo, s: hi.map((h, k) => Math.max(1e-4, h - lo[k])) }; });
const oct = v => Math.max(-127, Math.min(127, Math.round(v * 127 / 8) * 8)), st = Array.from({ length: 8 }, () => new Uint16Array(n)), u = v => Math.max(0, Math.min(65535, Math.round(v * 65535)));
for (let i = 0; i < n; i++) {
  const v = V.subarray(i * W, i * W + W), q = quant[group[i]]; for (let k = 0; k < 3; k++) st[k][i] = u((v[k] - q.o[k]) / q.s[k]);
  st[3][i] = u(v[3] / .25); st[4][i] = u(v[7]); st[5][i] = u(v[8]);
  const l = Math.abs(v[4]) + Math.abs(v[5]) + Math.abs(v[6]) || 1; let a = v[4] / l, b = v[5] / l; if (v[6] < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
  st[6][i] = (oct(a) & 255) | (oct(b) & 255) << 8; st[7][i] = v[9] | Math.round(v[10] * 255) << 8;
}
// drop bits nobody can see (2 to 8 mm, half a texel, one degree): saves about a quarter of the download
const snap = (s, m) => { for (let i = 0; i < n; i++) s[i] = Math.min(65535 - 65535 % m, Math.round(s[i] / m) * m); }; for (const k of [0, 1, 2]) for (let i = 0; i < n; i++) { const m = group[i] || k < 2 ? 4 : 8;  // street-sign letters sit 3 mm off their plate, so x and y stay fine
  st[k][i] = Math.min(65535 - 65535 % m, Math.round(st[k][i] / m) * m); } for (const k of [4, 5]) snap(st[k], 8); snap(st[3], 64);
// delta + zigzag + byte planes, which gzip likes far better than interleaved vertices
const planes = []; for (const s of st) { const lo = Buffer.alloc(n), hi = Buffer.alloc(n); let p = 0; for (let i = 0; i < n; i++) { const d = (s[i] - p) << 16 >> 16, z = (d << 1 ^ d >> 31) & 65535; p = s[i]; lo[i] = z; hi[i] = z >> 8; } planes.push(lo, hi); }
const ip = [0, 1, 2].map(() => Buffer.alloc(X.length)); for (let i = 0, p = 0; i < X.length; i++) { const d = X[i] - p, z = (d << 1 ^ d >> 31) >>> 0; p = X[i]; for (let k = 0; k < 3; k++) ip[k][i] = z >>> 8 * k; }
fs.writeFileSync(path.join(out, 'town.bin'), zlib.gzipSync(Buffer.concat([...planes, ...ip]), { level: 9 }));

// ---- light: grayscale, stored = sqrt(value / scale)
const find = (tag, l) => { const f = fs.readdirSync(src).filter(x => x.startsWith(`${tag}_${l}_`)).sort((a, b) => parseInt(b.split('_')[2]) - parseInt(a.split('_')[2]))[0]; if (!f) throw new Error(`missing bake ${tag} ${l}`); return [f32(path.join(src, f)), parseInt(f.split('_')[2])]; };
const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.floor((s.length - 1) * p)]; }, layers = [], files = { d: {}, m: {} }, total = { d: 0, m: 0 };
const save = async (set, key, name, img, q) => { const f = `${set}_${name}.webp`; await img.webp({ quality: q, effort: 6, smartSubsample: true }).toFile(path.join(out, f)); total[set] += fs.statSync(path.join(out, f)).size; (files[set][key] ||= []).push(f); };
for (const l of LAYERS) {
  const L = { name: l }; const ref = [];
  for (const tag of ['atlas', 'road']) {
    const [a, px] = find(tag, l), sc = Math.max(1e-5, pct(a, tag === 'atlas' ? .9985 : .9995)), g = Buffer.alloc(a.length); for (let i = 0; i < a.length; i++) g[i] = Math.min(255, Math.sqrt(a[i] / sc) * 255 + .5);
    L[tag] = sc; if (tag === 'atlas') { const lit = a.filter(v => v > sc * .01); ref.push(pct(lit, .97)); }
    for (const s of ['d', 'm']) { const [w, q0] = SETS[s][tag === 'atlas' ? 'light' : 'road'], q = q0 + (s === 'm' && tag === 'atlas' ? BOOST[l] || 0 : 0); await save(s, tag, `${tag}_${l}`, sharp(g, { raw: { width: px, height: px, channels: 1 } }).resize(Math.min(w, px), null, { kernel: 'cubic' }).toColourspace('b-w'), q); }
  }
  const gain = TARGET[l] / ref[0]; L.atlas = +(L.atlas * gain).toPrecision(5); L.road = +(L.road * gain).toPrecision(5); layers.push(L);
}
const af = fs.readdirSync(src).find(f => /^albedo_\d+\.rgb$/.test(f)), ap = parseInt(af.split('_')[1]), raw = fs.readFileSync(path.join(src, af));
for (const s of ['d', 'm']) { const [w, q] = SETS[s].albedo; await save(s, 'albedo', 'albedo', sharp(raw, { raw: { width: ap, height: ap, channels: 3 } }).resize(Math.min(w, ap)), q); }
for (const f of fs.readdirSync(out)) if (/^[dm]_.*\.webp$/.test(f) && ![...Object.values(files.d), ...Object.values(files.m)].flat().includes(f)) fs.rmSync(path.join(out, f));
const { ranges, sign, lights, cams, road } = meta; fs.writeFileSync(path.join(out, 'town.json'), JSON.stringify({ v: 1, bin: 'town.bin', verts: n, indices: X.length, quant, sway: .25, ranges, layers, files, sign, lights, cams, road }));
const g = fs.statSync(path.join(out, 'town.bin')).size + fs.statSync(path.join(out, 'town.json')).size, kb = v => (v / 1024).toFixed(0) + ' KB';
console.log(`${mod}: ${n} vertices, ${X.length / 3} triangles, geometry + manifest ${kb(g)}\ndesktop ${kb(total.d + g)} (limit 1600), phone ${kb(total.m + g)} (limit 800)`, total.d + g > 1.6e6 || total.m + g > 8e5 ? 'OVER BUDGET: lower the qualities in SETS' : 'ok');
