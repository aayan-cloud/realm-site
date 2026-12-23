// The inner pages. Each block looks for its own section and does nothing when it isn't there.
import { wireDemo, wireMenu } from './ui.js';

const $ = (id) => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, wide = matchMedia('(min-width: 900px)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const onScroll = [];

wireMenu();
wireDemo();

/* The bar at the top takes the light of whatever is under it */
const nav = $('nav'), toned = all('main [data-tone]').reverse();
onScroll.push(() => {
  const under = toned.find((el) => { const r = el.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; });
  const tone = under && under.dataset.tone !== 'night' ? 'paper' : scrollY > 60 ? 'scrolled' : 'night';
  if (nav.dataset.tone !== tone) nav.dataset.tone = tone;
});

/* Things that arrive once, when you reach them */
const seen = new IntersectionObserver((hits) => hits.forEach((h) => { if (h.isIntersecting) { h.target.classList.add('in'); seen.unobserve(h.target); } }), { rootMargin: '0px 0px -16% 0px', threshold: .3 });
all('.lines li,.ticket,.crossed li,.chain span').forEach((el) => seen.observe(el));

/* Long screenshots drift inside their frames as you pass */
if (!still) {
  const pans = all('.pan');
  if (pans.length) onScroll.push(() => {
    for (const img of pans) {
      const box = img.parentElement, r = box.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      img.style.transform = `translate3d(0,${-clamp((innerHeight * .8 - r.top) / (innerHeight * .9 + r.height)) * Math.min(img.offsetHeight - box.clientHeight, box.clientHeight * 2)}px,0)`;
    }
  });
}

/* Rain in front of the stills. Stops when you can't see it. */
if (!still && !navigator.connection?.saveData) for (const c of all('.rain')) {
  const g = c.getContext('2d'); let w = 0, h = 0, drops = [], on = false, last = 0;
  const fit = () => {
    w = c.width = c.clientWidth; h = c.height = c.clientHeight;
    drops = Array.from({ length: Math.round(w * h / 9500) }, () => ({ x: Math.random() * w * 1.1, y: Math.random() * h, z: .35 + Math.random() * .65 }));
  };
  const tick = (t) => {
    if (!on) return;
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (t - last) / 1000); if (dt < .015) return; last = t;
    g.clearRect(0, 0, w, h); g.strokeStyle = '#A9BEE8';
    for (const layer of [0, 1]) {
      g.globalAlpha = layer ? .3 : .15; g.lineWidth = layer ? 1.2 : .8; g.beginPath();
      for (const d of drops) {
        if ((d.z > .7) !== !!layer) continue;
        d.y += d.z * 1150 * dt; d.x -= d.z * 120 * dt;
        if (d.y > h) { d.y = -40; d.x = Math.random() * w * 1.1; }
        g.moveTo(d.x, d.y); g.lineTo(d.x - d.z * 3.4, d.y + d.z * 32);
      }
      g.stroke();
    }
  };
  new ResizeObserver(fit).observe(c);
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(tick); }).observe(c);
}

/* 9:48. The page in the phone slides to the part each note talks about */
const phone = $('phone');
if (phone) {
  const page = phone.querySelector('.phone__page'), bar = phone.querySelector('.phone__bar'), ring = phone.querySelector('.ring'), notes = all('.notes li');
  let at = null, wait;
  onScroll.push(() => {
    if (!wide.matches) return;
    const mid = innerHeight * .52, near = notes.reduce((a, b) => dist(a) <= dist(b) ? a : b);
    function dist(el) { const r = el.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); }
    if (near === at) return;
    at = near;
    const y = +near.dataset.y, px = near.dataset.ring?.split(',').map(Number);
    phone.classList.remove('is-there');
    phone.classList.toggle('is-asked', 'chat' in near.dataset);
    page.style.transform = `translateY(${-y / 5882 * 100}%)`;
    bar.style.transform = `translateY(${Math.max(0, 74 - y) / 99 * 100}%)`;
    clearTimeout(wait);
    if (px) wait = setTimeout(() => {
      ring.style.cssText = `left:${px[0] / 6.2}%;top:${px[1] / 58.82}%;width:${px[2] / 6.2}%;height:${px[3] / 58.82}%`;
      phone.classList.add('is-there');
    }, still ? 0 : 1000);
  });
}

/* 11:40. Three drafts, and nothing moves without an answer */
const deck = $('deck');
if (deck) {
  const drafts = all('.draft', deck), done = $('done'); let i = 0, yes = 0, busy = false;
  const stack = () => drafts.forEach((d, n) => {
    d.hidden = n < i; d.inert = n !== i;
    d.classList.toggle('is-top', n === i); d.classList.toggle('is-next', n === i + 1); d.classList.toggle('is-last', n === i + 2);
  });
  stack();
  deck.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-answer]'); if (!b || busy) return;
    busy = true; deck.style.minHeight = deck.offsetHeight + 'px';
    const d = drafts[i], ok = b.dataset.answer === 'yes', tray = $(ok ? 'tray-yes' : 'tray-no');
    if (!still) {
      const a = d.getBoundingClientRect(), t = tray.parentElement.getBoundingClientRect();
      const x = clamp(t.left - a.left, -40, innerWidth), y = clamp(t.top - a.top, -200, innerHeight * .7);
      await d.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.42) rotate(${ok ? 3 : -3}deg)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.catch(() => {});
    }
    const li = document.createElement('li'); li.className = 'in'; li.textContent = ok ? d.dataset.yes : d.dataset.no; tray.append(li);
    if (ok) yes++;
    i++; stack(); busy = false;
    if (i < drafts.length) return drafts[i].querySelector('h3').focus({ preventScroll: true });
    $('tally').textContent = yes === 3 ? 'Three go out at 8:00 AM. That took you three taps.' : yes ? `${yes === 1 ? 'One goes' : 'Two go'} out at 8:00 AM. ${yes === 1 ? 'The other two wait' : 'The other one waits'} for you.` : 'You held all three, so nobody hears from you. That’s fine too.';
    done.hidden = false; done.focus({ preventScroll: true });
  });
  $('again').addEventListener('click', () => { i = yes = 0; done.hidden = true; $('tray-yes').replaceChildren(); $('tray-no').replaceChildren(); stack(); drafts[0].querySelector('h3').focus({ preventScroll: true }); });
}

/* 11:40. The town goes dark until only the checked ones are lit */
const windows = $('windows');
if (windows) {
  const steps = all('#sift-steps li');
  onScroll.push(() => { const line = innerHeight * .62; let n = 0; steps.forEach((s, k) => { if (s.getBoundingClientRect().top < line) n = k; }); if (windows.dataset.step !== String(n)) windows.dataset.step = n; });
}

/* 3:10. The engine runs where its picture was, once somebody asks */
const engine = $('engine');
if (engine) $('engine-start').addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const view = $('engine-view'), copy = engine.querySelector('.view__copy'), before = [...view.childNodes];
  const f = document.createElement('iframe'); f.src = '/demos/engine/'; f.title = 'A four-stroke engine you can rev, cut open and retune'; f.allow = 'fullscreen';
  const out = document.createElement('button'); out.type = 'button'; out.className = 'btn btn--small engine__out'; out.textContent = 'Stop the engine';
  out.addEventListener('click', () => { engine.classList.remove('is-running'); view.replaceChildren(...before); out.remove(); copy.hidden = false; $('engine-start').focus(); });
  copy.hidden = true; engine.classList.add('is-running'); view.replaceChildren(f); engine.append(out);
  scrollTo({ top: 0, behavior: 'instant' }); f.focus();
});

/* 3:10. The PC comes apart as you scroll: 17 stills, blended where the scroll sits between two */
const apart = $('apart');
if (apart) {
  const LAST = 16, g = $('pc').getContext('2d'), pics = [], steps = all('.apart__step');
  let asked = false, drawn = -1;
  const draw = () => {
    const r = apart.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
    steps.forEach((s, n) => s.classList.toggle('on', n === Math.floor(p * (steps.length - 1) + .1)));
    if (!apart.classList.contains('is-ready')) return;
    let f = clamp((p - .02) / .95) * LAST; if (still) f = Math.round(f);
    if (Math.abs(f - drawn) < .01) return;
    drawn = f; const a = Math.floor(f), b = Math.min(LAST, a + 1);
    g.globalAlpha = 1; g.drawImage(pics[a], 0, 0); g.globalAlpha = f - a; g.drawImage(pics[b], 0, 0);
  };
  const load = async () => {
    asked = true;
    await Promise.all(Array.from({ length: LAST + 1 }, (_, n) => { const im = pics[n] = new Image(); im.src = `/assets/work/pc/${String(n).padStart(2, '0')}.webp`; return im.decode(); }));
    apart.classList.add('is-ready'); draw();
  };
  new IntersectionObserver(([e], me) => { if (e.isIntersecting && !asked) { me.disconnect(); load().catch(() => {}); } }, { rootMargin: '60% 0px' }).observe(apart);
  onScroll.push(draw);
}

/* The name they put in lights on the homepage follows them down the street. It came from outside, so it is only ever set as plain text. */
let shop = '';
try { shop = (sessionStorage.getItem('shop') || '').trim().slice(0, 80); } catch {}
if (shop) {
  const box = $('business'), lead = document.querySelector('.view--dawn .lead');
  if (box && !box.value) box.value = shop;
  if (box && lead) lead.textContent = `${shop}, your sign is still on. It takes a minute, and we reply within a day, by email.`;
  const light = (pic) => import('./still.js?v=night1').then((m) => m.nameSign?.(pic, shop)).catch(() => {});
  const near = new IntersectionObserver((hits) => hits.forEach((h) => { if (h.isIntersecting) { near.unobserve(h.target); light(h.target); } }), { rootMargin: '100% 0px' });
  for (const pic of all('.view__pic').filter((p) => p.querySelector('picture'))) pic.closest('.view--close') ? near.observe(pic) : light(pic);
}

const form = document.querySelector('[data-enquiry]');
if (form) import('./form.js').then(({ wireForm }) => { form.noValidate = true; wireForm(form); });

let queued = false;
const run = () => { queued = false; onScroll.forEach((f) => f()); };
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
run();
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
new ResizeObserver(ask).observe(document.body);
