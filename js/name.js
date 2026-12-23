// Names for the sign: cleaning them, turning them into links and back. Used by the page and by the /for/ links on the server.
export const MAX = 56;
const rot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
const NO = new RegExp(rot('shpx|fuvg|phag|ovgpu|avttre|snttbg|juber|uvgyre|cravf|\\ocbea|\\oanmvf?\\o|\\oencr\\o|\\oxvxrf?\\o|\\ofpnz|\\osenhq').replace(/\\b|\\o/g, '\\b'), 'i');

export function tidy(raw) {
  const s = String(raw || '').normalize('NFKC').replace(/[^\p{L}\p{N} &'’.,+/!#-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX).trim();
  return /[\p{L}\p{N}]/u.test(s) && !NO.test(s.replace(/[^\p{L}\p{N} ]/gu, '')) ? s : '';
}

/* mcdonald heating and air llc -> McDonald Heating and Air LLC */
const LOW = new Set(['and', 'of', 'the', 'for', 'in', 'on', 'at', 'by', 'to']), UP = new Set(['llc', 'usa', 'hvac', 'ac', 'ii', 'iii']), SHORT = new Set(['st', 'mt', 'ft', 'dr', 'mr', 'mrs', 'jr', 'sr']);
const cap = (w, i) => i && LOW.has(w) ? w : UP.has(w) || (/^[b-df-hj-np-tv-xz]{2,3}$/.test(w) && !SHORT.has(w)) ? w.toUpperCase() : w.replace(/(^|[-&])(mc)?(\p{L})/gu, (m, a, mc, b) => a + (mc ? 'Mc' : '') + b.toUpperCase());

/* "your-shop" becomes "Your Shop"; anything already typed with capitals or spaces is left alone */
export function fromSlug(raw) {
  let s = String(raw || '');
  const typed = /[+\s]|%20/.test(s);
  s = s.replace(/\+/g, ' ');
  try { s = decodeURIComponent(s); } catch { /* keep it as typed */ }
  if (!typed) s = s.replace(/[-_]+/g, ' ');
  s = tidy(s);
  return s && s === s.toLowerCase() ? s.split(' ').map(cap).join(' ').replace(/\b24 7\b/, '24/7').replace(/\bA C\b/, 'A/C') : s;
}

const toSlug = (s) => tidy(s).toLowerCase().replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/* The short form when it reads back the same, otherwise the name itself: O'Brien & Sons keeps its apostrophe */
export function toLink(name) {
  const s = toSlug(name);
  if (s && fromSlug(s) === tidy(name)) return s;
  const typed = encodeURIComponent(tidy(name).replace(/\//g, ' ')).replace(/%20/g, '+');
  return typed.includes('-') && !typed.includes('+') ? '+' + typed : typed; // a plus means "as typed", so Peterson-Hughes keeps its hyphen
}
