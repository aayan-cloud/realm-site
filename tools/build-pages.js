/* Builds every page except the homepage.
 *
 *   node tools/build-pages.js
 *
 * One file per page in pages/ holds its words and its layout. This file holds what they share:
 * head, nav, footer, questions, the closing section and the search data. Plain HTML comes out next
 * to index.html. The questions on a page and the questions in its search data come from one list.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://realmsystems.net';
const V = 'night3';
const MAIL = 'team@realmsystems.net';
const IG = '<a href="https://ig.me/m/realmsystems" target="_blank" rel="noopener">@realmsystems</a>';
const ORDER = ['websites', 'receptionist', 'work', 'automation', '3d', 'start', 'privacy', '404'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = (href, text, extra = '') => `<a href="${href}" target="_blank" rel="noopener"${extra}>${text}</a>`;
const start = (want) => '/start' + (want ? '?want=' + want : '');

/* A still from the street, with a shade over it and, where it is raining, rain */
const still = (name, { eager, rain, alt = '' } = {}) => {
  const tall = name === 'poster-wide' ? 'poster-tall' : name + '-tall';
  const img = `<img src="/assets/town/${name}.webp" alt="${esc(alt)}" width="${name === 'poster-wide' ? 1920 : 1600}" height="${name === 'poster-wide' ? 1080 : 900}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
  return `<div class="view__pic"><picture><source media="(max-aspect-ratio: 1/1)" srcset="/assets/town/${tall}.webp">${img}</picture><i class="view__shade"></i>${rain ? '<canvas class="rain" aria-hidden="true"></canvas>' : ''}</div>`;
};

const questions = (list, title = 'Questions') => `<div class="answers" id="questions"><h2>${title}</h2><div>${list.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}</div></div>`;

/* The end of every page: the lit shop and one thing to do, then the next door down the street */
const close = ({ title, text, button = 'Get a free preview', want = '', pic = 'shop-on' }) => `<section class="view view--close" data-tone="night">
${still(pic, { rain: pic !== 'dawn' })}
<div class="view__copy"><h2 class="big">${title}</h2><p class="lead">${text}</p>
<p class="view__act"><a class="btn" href="${start(want)}">${button}</a><a class="text-link" href="mailto:${MAIL}">or write to ${MAIL}</a></p></div>
</section>`;
const nextDoor = (p) => `<a class="door" href="/${p.slug}"><span class="wrap"><span class="time">${p.time}</span><b class="big">${p.h1}</b><span class="door__what">${esc(p.name)}, next door <span aria-hidden="true">→</span></span></span></a>`;

const links = (slug, menu) => [['/websites', 'Websites'], ['/receptionist', 'AI receptionist'], ['/automation', menu ? 'Automation and AI agents' : 'Automation'], ['/3d', '3D product sites'], ['/work', 'Work'], ...(menu ? [['/#process', 'How it goes']] : [])]
  .map(([h, t]) => `<a href="${h}"${h === '/' + slug ? ' aria-current="page"' : ''}>${t}</a>`).join('');
const nav = (p) => {
  // A free look comes with a website. The two kinds of work we quote first ask for a price instead.
  const [clock, half] = p.time.split(' '), say = p.quoted ? 'Get a price' : 'Free preview', job = p.slug === 'start' ? '#job-form' : start(p.want);
  return `<header class="nav" id="nav" data-tone="${p.tone || 'night'}">
  <a class="brand" href="/" aria-label="Realm Systems, home"><i class="mark" aria-hidden="true"></i><span>Realm <br>Systems</span></a>
  <p class="clock" aria-hidden="true"><b>${clock}</b> <span>${half}</span></p>
  <nav class="links" aria-label="Main">${links(p.slug)}</nav>
  <a class="btn btn--small" href="${job}">${say}</a>
  <details class="menu" id="menu"><summary><span class="sr">Menu</span><i aria-hidden="true"></i></summary><nav aria-label="Menu">${links(p.slug, true)}<a href="${job}">${say}</a></nav></details>
</header>`;
};
const foot = `<footer class="foot">
  <div class="wrap">
    <nav aria-label="Pages"><a href="/websites">Websites</a><a href="/receptionist">AI receptionist</a><a href="/automation">Automation and AI agents</a><a href="/3d">3D product sites</a><a href="/work">Work</a><a href="/start">Get a free preview</a><a href="/privacy">Privacy</a></nav>
    <p>Realm Systems is a small independent studio. <a href="mailto:${MAIL}">${MAIL}</a> or ${IG} on Instagram.</p>
    <p class="foot__name" aria-hidden="true">Realm Systems</p>
  </div>
</footer>`;

const data = (p) => {
  const url = `${SITE}/${p.slug}`, graph = [];
  if (p.service) graph.push({ '@type': 'Service', '@id': url + '#service', name: p.service.name, serviceType: p.service.type, description: p.service.text, url, provider: { '@id': SITE + '/#realm' }, areaServed: ['United States', 'Canada'] });
  if (p.faq) graph.push({ '@type': 'FAQPage', '@id': url + '#questions', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Realm Systems', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] });
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
};

const shell = (p, body) => {
  const lost = p.slug === '404', url = `${SITE}/${p.slug}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${lost ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Realm Systems"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(p.og || p.title)}"><meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${SITE}/assets/town/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="A corner shop with its lights on, on a dark wet main street">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="#070B14">
<script>(function(l){if(l.hostname==="realmsystems.pages.dev"||l.hostname==="aayan-cloud.github.io")l.replace("${SITE}"+l.pathname.replace(/^\\/realm-site(?=\\/|$)/,"")+l.search+l.hash)})(location);document.documentElement.classList.add("js")</script>
<link rel="icon" href="/assets/favicon.png"><link rel="apple-touch-icon" href="/assets/logo.png">
<link rel="preload" href="/assets/fonts/mona-sans.woff2" as="font" type="font/woff2" crossorigin>
${p.preload || ''}<link rel="stylesheet" href="/css/site.css?v=${V}">
<link rel="stylesheet" href="/css/pages.css?v=${V}">
${lost ? '' : data(p)}
</head>
<body class="page page--${lost ? 'lost' : p.slug === '3d' ? 'threed' : p.slug}">
<a class="skip" href="#main">Skip to content</a>

${nav(p)}

<main id="main">
${body}
</main>

${foot}

<script type="module" src="/js/page.js?v=${V}"></script>
</body>
</html>
`;
};

const pages = Object.fromEntries(ORDER.map((s) => [s, require(path.join(ROOT, 'pages', s + '.js'))]));
const kit = { esc, out, start, still, questions, close, MAIL, IG, next: (slug) => nextDoor(pages[slug]) };
for (const slug of ORDER) {
  const p = pages[slug];
  fs.writeFileSync(path.join(ROOT, slug + '.html'), shell(p, p.body(kit).trim()).replace(/[ \t]+$/gm, ''));
}
console.log('built:', ORDER.map((s) => s + '.html').join(', '));
