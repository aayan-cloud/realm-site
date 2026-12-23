// The job form, shared by the homepage and start.html. Posts to the Google Sheet behind the business account.
// If that fails for any reason, the visitor's email app opens with everything filled in, so no request is lost.
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzbmDFPZWvMmtYA6LDkrXdIanoE5Fx9ibOeVxFQ2nktmE5WXNRNmh7_dXdY7ZoXFhrfkA/exec';
const MAIL = 'team@realmsystems.net';
const ASK = { business: 'the business name', trade: 'what you do', city: 'the town', contact: 'your email' };

export function wireForm(form) {
  const msg = form.querySelector('.sheet__msg'), go = form.querySelector('[type=submit]'), label = go.textContent;
  const say = (text, good) => { msg.textContent = text; msg.className = 'sheet__msg ' + (good ? 'good' : 'bad'); };
  const want = new URLSearchParams(location.search).get('want'), sel = form.elements.want;
  if (want && sel && sel.options && [...sel.options].some((o) => o.value === want)) sel.value = want;
  form.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    for (const id in ASK) {
      const el = form.elements[id], bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value.trim()));
      if (bad) { el.setAttribute('aria-invalid', 'true'); el.focus(); say(el.value.trim() ? 'That email address looks incomplete.' : `Add ${ASK[id]} and send it again.`); return; }
    }
    const body = Object.fromEntries(new FormData(form)); body.page = location.href;
    say('', true); go.disabled = true; go.textContent = 'Sending';
    try {
      // text/plain keeps this a simple request: Apps Script answers it but does not serve a preflight.
      const stop = new AbortController(), late = setTimeout(() => stop.abort(), 25000);
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: stop.signal });
      // The sheet answers 200 even when it could not save the row, so what counts is its own ok.
      const saved = r.ok && (await r.json()).ok === true; clearTimeout(late);
      if (!saved) throw new Error('not saved');
      form.reset(); go.textContent = 'Sent'; say(`Got it. Within a day you'll get an email from ${MAIL}. If you don't see it, check your spam folder.`, true);
    } catch {
      go.disabled = false; go.textContent = label;
      say(`That didn't go through. Your email app is opening with the details, or write to ${MAIL}.`);
      const lines = Object.entries(body).filter(([k, v]) => k !== 'page' && String(v).trim()).map(([k, v]) => `${k}: ${v}`);
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent('Inquiry from the site')}&body=${encodeURIComponent(lines.join('\n'))}`;
    }
  });
}
