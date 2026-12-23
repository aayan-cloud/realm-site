// Pictures of the street taken from the live 3D: the tall views for phones, and every view once more with nothing on the sign,
// so js/still.js can put the visitor's own name there. Also writes the corners of those empty signs into js/still.js.
// Run after every change to the street, then run card.mjs.
// usage: node tools/town/stills.mjs <base url of a running local server> [name,name]
import fs from 'node:fs'; import { createHash } from 'node:crypto';
import { chromium, sharp } from '../../work/local.mjs'; // where Playwright and sharp live on this computer, not published
const base = process.argv[2] || 'http://127.0.0.1:4181', only = process.argv[3]?.split(','), town = JSON.parse(fs.readFileSync('assets/town/town.json', 'utf8')), S = town.sign, F = 'js/still.js';
const js = fs.readFileSync(F, 'utf8'), LINE = /^const AT = (\{.*\});$/m, AT = JSON.parse(LINE.exec(js)[1]);
const dot = (a, c) => a.reduce((s, v, i) => s + v * c[i], 0), sub = (a, c) => a.map((v, i) => v - c[i]), cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
// how far through the night (0 to 4) each view is
const VIEWS = { window: 1, bedroom: 2, street: 3, dawn: 4 }, SIZE = { wide: [1600, 900], tall: [900, 1948] };
const JOBS = [{ file: 'sign-wide', side: 'wide', time: 0, max: 110, at: 'lit' }, { file: 'sign-tall', side: 'tall', time: 0, max: 120, at: 'lit' },
  ...Object.entries(VIEWS).flatMap(([v, time]) => [{ file: v + '-tall', side: 'tall', time, max: v === 'bedroom' ? 90 : 100, name: 'Your name here' }, { file: v + '-blank', side: 'wide', time, max: 100, at: v }, { file: v + '-blank-tall', side: 'tall', time, max: 100, at: v }])].filter((j) => !only || only.includes(j.file));
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const { file, side, time, max, at, name = '\u2800' } of JOBS) {
  const [W, H] = SIZE[side], p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 })).newPage(), cam = town.cams[side][time];
  await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#000"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>' })); await p.goto(base + '/blank');
  await p.evaluate(async ([name, time]) => { const { createTown } = await import('/js/town.js'); const t = window.t = await createTown(document.getElementById('c'), { base: '/assets/town/', reducedMotion: true }); t.setName(name); t.setPower(true, { instant: true }); t.setProgress(time); t.start(); }, [name, time]);
  await p.waitForTimeout(1800); if (time === VIEWS.bedroom) { await p.evaluate(() => window.t.notify()); await p.waitForTimeout(700); } const png = await p.screenshot({ type: 'png' }); await p.context().close();
  let out; for (let q = 84; q > 30; q -= 4) { out = await sharp(png).resize(W, H, { kernel: 'lanczos3' }).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer(); if (out.length < max * 1000) { console.log(`${file}.webp q${q} ${Math.round(out.length / 1024)} KB`); break; } }
  fs.writeFileSync(`assets/town/${file}.webp`, out); if (!at) continue;
  const eye = cam.slice(0, 3), A = unit(sub(cam.slice(3, 6), eye)), R = unit(cross(A, [0, 0, 1])), U = cross(R, A), t = Math.tan(cam[6] * Math.PI / 360), y = S.c[1] - .085, l = S.c[0] - S.w / 2, h = S.c[2] + S.h / 2;
  (AT[at] ||= {})[side] = { src: `/assets/town/${file}.webp?v=${createHash('sha1').update(out).digest('hex').slice(0, 8)}`, size: [W, H], at: [[l, h], [l + S.w, h], [l + S.w, h - S.h], [l, h - S.h]].map(([x, z]) => { const d = sub([x, y, z], eye), q = dot(d, A); return [.5 + .5 * dot(d, R) / q / (t * W / H), .5 - .5 * dot(d, U) / q / t].map((v) => +v.toFixed(5)); }) };
}
await b.close();
fs.writeFileSync(F, js.replace(LINE, () => `const AT = ${JSON.stringify(AT)};`)); console.log('corners written to ' + F);
