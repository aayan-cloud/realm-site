// y, h: the part of assets/work/quillfeather-phone.webp (620 px wide) a note talks about. ring: x, y, width, height in the same picture.
const PAGE_H = 5882;
const notes = [
  { y: 0, crop: [560, 400], ring: [22, 726, 576, 98],
    title: 'The call button comes&nbsp;first.',
    text: 'It sits right under the headline, in the bar that stays at the top, and once more at the bottom. Wherever they stop reading, your number is one tap away.' },
  { y: 1640, crop: [1690, 720], ring: [16, 1812, 590, 584],
    title: 'Your work, in their&nbsp;words.',
    text: '“Fallen trees and limbs cleared off a blocked driveway.” That’s how a customer says it at ten at night, so that’s how the page says it.' },
  { y: 3260, crop: [3560, 570], ring: [18, 3808, 584, 304],
    title: 'The towns you’ll drive&nbsp;to.',
    text: 'They want to know if you come out their way. Quillfeather lists four towns on a road sign, and under it a button for asking about a town that isn’t there.' },
  { y: 560, crop: [870, 470], ring: [0, 948, 620, 384],
    title: 'Your photos, when you have&nbsp;them.',
    text: 'Quillfeather is made up, so it has drawings of the work. If you have photos of your own jobs, those go here. If you don’t yet, drawings hold the place until you do.' },
  { y: 560, chat: true, crop: [0, 400],
    title: 'The assistant in the&nbsp;corner.',
    text: 'The round button opens the assistant. It says it’s automated, answers from facts you’ve checked, and takes a name, a number, a town and the job.' },
];
const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
const ring = (n, top, h) => n.ring ? `<i class="ring" style="left:${pct(n.ring[0], 620)};width:${pct(n.ring[2], 620)};top:${pct(n.ring[1] - top, h)};height:${pct(n.ring[3], h)}"></i>` : '';
const peek = (n) => {
  const [top, h] = n.crop, [src, full] = n.chat ? ['quillfeather-chat', 1342] : ['quillfeather-phone', PAGE_H];
  return `<div class="peek" style="aspect-ratio:620/${h}"><img src="/assets/work/${src}.webp" width="620" height="${full}" alt="" loading="lazy" decoding="async" style="top:${pct(-top, h)}">${ring(n, top, h)}</div>`;
};

module.exports = {
  slug: 'websites', name: 'Websites', time: '9:48 PM', want: 'website',
  title: 'Websites for trade businesses | Realm Systems',
  og: 'They look you up. Be there.',
  description: 'A website made for your trade and your town, live within a week of your yes. You see it with your name on it before you pay anything.',
  h1: 'They look<br>you up.<br>Be there.',
  service: { name: 'Website', type: 'Website design', text: 'A one-page website for a local trade business, live within a week of the buyer’s yes. With an assistant that answers customers, or on its own with the code handed over.' },
  faq: [
    ['What does one page mean?', 'One long page with your work, your towns, how to reach you and answers to the usual questions. It’s live within a week of your yes. If you need more pages, tell us which ones and we’ll put a fixed price in writing before any work starts.'],
    ['Is it a template?', 'The one with the assistant starts from our own page for your trade, then gets your towns, your work and your words. The one on its own is written from scratch, with no template and no page builder.'],
    ['What do I pay every month?', 'With the assistant, one flat monthly price, and hosting is part of it. For a website on its own, nothing to us. The one running cost is the domain name. It’s bought in your name, and we tell you its price first.'],
    ['Will it put me at the top of Google?', 'We don’t promise rankings. What the page does is give people something to find when they look you up.'],
    ['Who owns it once it’s live?', 'On its own, the code and files are yours, and if you want changes or more pages later we’ll price them before any work starts. On the monthly plan, who keeps what and what happens to the page if you cancel is written down for you before you agree to anything.'],
  ],
  body: (k) => `
<section class="view view--sign" data-tone="night">
${k.still('window', { eager: true, rain: true })}
<div class="view__copy">
  <p class="time">9:48 PM</p>
  <h1 class="big">They look<br>you up.<br>Be&nbsp;there.</h1>
  <p class="lead">A website made for your trade and your town, live within a week of your yes. You see it with your name on it before you pay anything.</p>
  <p class="view__act"><a class="btn" href="${k.start('website')}">Get a free preview</a><a class="text-link" href="#tour">See what goes on it <span aria-hidden="true">↓</span></a></p>
</div>
</section>

<section class="paper tour" id="tour" data-tone="paper">
<div class="wrap">
  <header class="head"><h2 class="big">Walk through one with&nbsp;us.</h2><p>This is Quillfeather Land Clearing. We made the company up. The page is real, and you can ${k.out('https://preview.realmsystems.net/demo-land-clearing/', 'open it yourself')}.</p></header>
  <div class="tour__in">
    <ol class="notes">
${notes.map((n) => `      <li${n.chat ? ' data-chat' : ''} data-y="${n.y}"${n.ring ? ` data-ring="${n.ring}"` : ''}>${peek(n)}<h3 class="big">${n.title}</h3><p>${n.text}</p>${n.chat ? '<p><a class="btn" href="https://preview.realmsystems.net/demo-land-clearing/" data-demo>Ask it something</a></p>' : ''}</li>`).join('\n')}
    </ol>
    <div class="tour__phone" aria-hidden="true"><div class="phone" id="phone">
      <div class="phone__page"><img src="/assets/work/quillfeather-phone.webp" width="620" height="${PAGE_H}" alt="" loading="lazy" decoding="async"><i class="ring"></i></div>
      <img class="phone__bar" src="/assets/work/quillfeather-bar.webp" width="620" height="99" alt="" loading="lazy" decoding="async">
      <img class="phone__ask" src="/assets/work/quillfeather-ask.webp" width="104" height="104" alt="" loading="lazy" decoding="async">
      <img class="phone__chat" src="/assets/work/quillfeather-chat.webp" width="620" height="1342" alt="" loading="lazy" decoding="async">
    </div></div>
  </div>
</div>
</section>

<section class="ways" data-tone="night" aria-labelledby="ways">
  <h2 class="big" id="ways">Two ways to have&nbsp;it.</h2>
  <div class="ways__on">
    <h3 class="big">With the assistant</h3>
    <p>The page, plus an assistant on it that answers day and night and sends you the job.</p>
    <ul><li>One flat monthly price</li><li>No setup fee</li><li>Cancel any time</li><li>We host it</li></ul>
    <p><a class="btn" href="${k.start('website')}">Get it with the assistant</a></p>
  </div>
  <div class="ways__own">
    <h3 class="big">On its own</h3>
    <p>Written from scratch for your business, then handed over.</p>
    <ul><li>Paid once, on delivery</li><li>The code is yours</li><li>No monthly bill to us</li><li>The domain is bought in your name, and we tell you its price first</li></ul>
    <p><a class="btn" href="${k.start('website-only')}">Get just the website</a></p>
  </div>
</section>

<section class="paper" data-tone="paper">
<div class="wrap">
  <article class="byhand">
    <div class="byhand__say">
      <h2 class="big">One we wrote by&nbsp;hand.</h2>
      <p>Apex Capital Advisors is a real estate finance firm in the United States. There’s no template and no page builder under it.</p>
      <p>Two things were added on top of the page. Its inquiry and loan application forms email the owner, and the owner changes the wording from a small admin panel we built.</p>
      <p>${k.out('https://www.apexcapitaladvisors.net/', 'Open the live site')}</p>
    </div>
    <a class="frame" href="https://www.apexcapitaladvisors.net/" target="_blank" rel="noopener" aria-label="Open the live Apex Capital Advisors site"><img class="pan" src="/assets/work/apex-760.webp" srcset="/assets/work/apex-760.webp 760w, /assets/work/apex.webp 1280w" sizes="(min-width: 900px) 58vw, 161vw" width="1280" height="4076" alt="The Apex Capital Advisors homepage" loading="lazy" decoding="async"></a>
  </article>
  ${k.questions(module.exports.faq)}
</div>
</section>

${k.close({ title: 'Put your name&nbsp;up.', text: 'Tell us the business and the town. We reply within a day, by email, and looking costs nothing.', want: 'website' })}
${k.next('receptionist')}`,
};
