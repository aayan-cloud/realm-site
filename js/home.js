// The homepage: one night, told by scrolling. The 3D street lives in town.js; this file only tells it what time it is.
import { wireForm } from './form.js';
import { fromSlug, tidy, toLink } from './name.js';
import { wireDemo, wireMenu } from './ui.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const VIEWS = [0, 3, 1, 2, 4]; // the order the page visits the street in: opening, whole street, window, bedroom, dawn
let town = null, street = null, picture = null, shop = '', lit = false;

/* A shop name, from the box or from a personal link such as /for/your-shop */
const fromLink = () => fromSlug(new URLSearchParams(location.search).get('for') || (location.pathname.match(/\/for\/([^/]+)/) || [])[1]);

function setShop(name) {
  shop = tidy(name);
  try { shop ? sessionStorage.setItem('shop', shop) : sessionStorage.removeItem('shop'); } catch { /* private window: the other pages just won't know the name */ }
  town?.setName(shop || 'Your name here');
  const box = $('business');
  if (box && (!box.value || box.dataset.auto)) { box.value = shop; box.dataset.auto = '1'; }
  $('morning-line').textContent = shop ? `Morning, ${shop}. You're\u00a0open.` : 'Morning. You\u2019re\u00a0open.';
}

/* Short phones: the street sits lower, so the words never cover the sign. 0.505 is how far down the sign starts. */
function settle() {
  const words = $(lit ? 'hero-on' : 'hero-off').lastElementChild, stage = $('stage'), h = stage.offsetHeight;
  let end = words.offsetHeight; for (let e = words; e; e = e.offsetParent) end += e.offsetTop;
  const drop = stage.offsetWidth <= h ? clamp(end + 24 - h * .505, 0, h * .17) : 0;
  stage.style.setProperty('--drop', drop.toFixed(1) + 'px');
  town?.setDrop(drop / h);
}

/* No 3D yet, or none at all on this phone: a picture of the lit shop with the name on its sign does the job */
const pictures = () => import('./still.js?v=night1');
let gone = false; // the phone took the 3D away again
async function litPicture() {
  const { litShop } = await pictures();
  if ((!town || gone) && !picture) picture = litShop($('stage'), shop || 'Your name here');
}
const dropPicture = () => { const old = picture; picture = null; if (old) setTimeout(() => old.remove(), 1500); };

function lightsOn(instant) {
  if (lit) return;
  lit = true; $('shop-name').blur();
  const line = document.createElement('p'), lead = document.createElement('p');
  line.className = 'big'; line.innerHTML = 'There<br>you are.';
  lead.className = 'lead';
  lead.textContent = `That's ${shop ? 'your name' : 'your shop'} in lights. Next, put it on a website: one page for your trade and your town, with an assistant that answers customers when you can't. You see it before you pay anything.`;
  $('hero-on').replaceChildren(line, lead);
  root.dataset.power = 'on';
  $('after').hidden = false;
  $('share').hidden = !shop;
  settle();
  if (town) town.setPower(true, { instant });
  else Promise.race([street, wait(800)]).then(() => town ? town.setPower(true, { instant }) : litPicture());
}

/* The night: every section carries a time, sections over the street also carry a camera position */
const parts = [...document.querySelectorAll('[data-time]')].map((el) => {
  const [h, m] = el.dataset.time.split(':').map(Number);
  return { el, min: h * 60 + m + (h < 12 ? 1440 : 0), key: el.dataset.key === undefined ? null : +el.dataset.key, a: 0, b: 0 };
});
const solids = [...document.querySelectorAll('.paper,.night,.foot')], tones = [...document.querySelectorAll('[data-tone]:not(.nav)')];
let vh = innerHeight, solidBox = [], toneBox = [];
function measure() {
  vh = innerHeight; settle();
  const box = (el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; };
  for (const p of parts) { const [t, b] = box(p.el); p.a = t; p.b = Math.max(t, b - vh); }
  parts[0].b = Math.min(parts[0].b, vh * .25);
  solidBox = solids.map(box); toneBox = tones.map((el) => [...box(el), el.dataset.tone]);
}
const between = (list, y, field) => {
  if (y <= list[0].b) return list[0][field];
  for (let i = 1; i < list.length; i++) {
    if (y < list[i].a) return list[i - 1][field] + (list[i][field] - list[i - 1][field]) * clamp((y - list[i - 1].b) / (list[i].a - list[i - 1].b));
    if (y <= list[i].b) return list[i][field];
  }
  return list[list.length - 1][field];
};
const keyed = parts.filter((p) => p.key !== null);
const typing = () => document.activeElement === $('shop-name');
let shown = '', shade = '', running = null, queued = false;
function frame() {
  queued = false;
  const y = scrollY, p = between(keyed, y, 'key'), min = Math.round(between(parts, y, 'min')) % 1440;
  town?.setProgress(!lit && typing() ? 0 : p);
  const h = Math.floor(min / 60), text = `${h % 12 || 12}:${String(min % 60).padStart(2, '0')}`;
  if (text !== shown) { shown = text; $('clock').textContent = text; $('ampm').textContent = h < 12 ? 'AM' : 'PM'; }
  const s = String(VIEWS[Math.round(p)]); if (s !== shade) $('stage').dataset.shade = shade = s;
  const at = y + 40, tone = toneBox.find(([a, b]) => at >= a && at < b);
  const next = tone ? tone[2] : y > 60 ? 'scrolled' : 'night'; if ($('nav').dataset.tone !== next) $('nav').dataset.tone = next;
  // Scrolling on turns the lights on too, but never while somebody is still typing in the box
  if (!lit && y > vh * .3 && (!typing() || $('switch').getBoundingClientRect().bottom < 0)) { setShop($('shop-name').value); lightsOn(); }
  const covered = solidBox.some(([a, b]) => a <= y && b >= y + vh);
  if (town && covered === running) { running = !covered; covered ? town.stop() : town.start(); }
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };

/* The street arrives after the words do */
async function openStreet() {
  if (navigator.connection?.saveData) return;
  try {
    const { createTown } = await import('./town.js?v=night2');
    town = await createTown($('town'), { base: '/assets/town/', v: 'night1', order: VIEWS, reducedMotion: still });
    town.setName(shop || 'Your name here'); settle();
    if (lit) town.setPower(true, { instant: !!picture });
    dropPicture();
    frame(); town.start(); running = true; ask();
    $('stage').classList.add('is-live');
    $('town').addEventListener('webglcontextlost', () => { gone = true; $('stage').classList.remove('is-live'); if (lit) litPicture(); });
    $('town').addEventListener('webglcontextrestored', () => { gone = false; $('stage').classList.add('is-live'); dropPicture(); });
    if (matchMedia('(hover:hover) and (pointer:fine)').matches && !still) addEventListener('pointermove', (e) => town.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / vh * 2 - 1), { passive: true });
  } catch { town = null; /* the pictures stay */ }
}

/* Start */
wireForm($('job-form'));
$('business').addEventListener('input', (e) => delete e.target.dataset.auto);
const saved = () => { try { return tidy(sessionStorage.getItem('shop')); } catch { return ''; } };
const guest = fromLink(), known = guest || saved();
if (known) { $('shop-name').value = known; setShop(known); }
$('shop-name').addEventListener('input', (e) => town?.setName(tidy(e.target.value) || 'Your name here'));
/* Some phone browsers shrink the page when the keyboard opens. The street keeps its size until it has closed again. */
$('shop-name').addEventListener('focus', () => { $('stage').style.height = $('stage').offsetHeight + 'px'; });
$('shop-name').addEventListener('blur', () => setTimeout(() => { if (typing()) return; $('stage').style.height = ''; measure(); town?.resize(); ask(); }, 500));
$('switch').addEventListener('submit', (e) => { e.preventDefault(); setShop($('shop-name').value); lightsOn(); scrollTo(0, 0); }); // a keyboard may have pushed the page down, and the sign is the thing to see
$('share').addEventListener('click', async () => {
  const url = `https://realmsystems.net/for/${toLink(shop)}`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ url }).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(url); $('share').textContent = 'Link copied'; } catch { prompt('Copy this link', url); }
});

measure(); frame();
addEventListener('scroll', ask, { passive: true });
new ResizeObserver(() => { measure(); town?.resize(); ask(); }).observe(document.body);
addEventListener('resize', () => { measure(); town?.resize(); ask(); });

const seen = new IntersectionObserver((hits) => {
  for (const h of hits) if (h.isIntersecting) { h.target.classList.add('in'); seen.unobserve(h.target); if (h.target.matches('.ticket')) town?.notify(); }
}, { rootMargin: '0px 0px -14% 0px', threshold: .2 });
document.querySelectorAll('.talk li,.ticket').forEach((el) => seen.observe(el));

/* Long screenshots drift inside their frames as you pass */
if (!still) {
  const pans = [...document.querySelectorAll('.pan')], near = new Set();
  const io = new IntersectionObserver((hits) => { for (const h of hits) h.isIntersecting ? near.add(h.target) : near.delete(h.target); }, { rootMargin: '20% 0px' });
  pans.forEach((p) => io.observe(p.parentElement));
  addEventListener('scroll', () => { for (const f of near) { const r = f.getBoundingClientRect(), img = f.firstElementChild; img.style.transform = `translate3d(0,${-clamp((vh * .82 - r.top) / (vh * .95 + r.height)) * Math.min(img.offsetHeight - f.clientHeight, f.clientHeight * 2.4)}px,0)`; } }, { passive: true });
}

/* The live assistant and the engine load only when someone asks for them */
wireMenu();
wireDemo();
$('engine-start').addEventListener('click', () => {
  const f = document.createElement('iframe'); f.src = '/demos/engine/'; f.title = 'A four-stroke engine you can rev, cut open and retune'; f.allow = 'fullscreen';
  $('engine-view').replaceChildren(f); f.focus();
});

const later = window.requestIdleCallback || ((f) => setTimeout(f, 200));
street = new Promise((open) => { const go = () => later(() => openStreet().then(open)); document.readyState === 'complete' ? go() : addEventListener('load', go); });
/* Slow connection, or no 3D here: have the picture ready before the switch is flipped */
Promise.race([street, wait(2500)]).then(() => { if (!town) pictures().then((m) => m.warm()); });
/* A personal link switches itself on, once there is something to switch on */
if (guest) Promise.race([street, wait(4500)]).then(() => wait(still ? 0 : 1100)).then(() => lightsOn(still));
else if (known) lightsOn(true); // back from another page: the shop is already open
