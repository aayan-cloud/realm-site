// The three example drafts. Every name in them is made up.
const drafts = [
  { to: 'Marcy', why: 'Quote sent six days ago. No answer yet.', text: 'Hi Marcy, it’s Ray. I sent you the quote for the water heater last Thursday. Do you still want it done? Happy to answer anything first.', yes: 'Goes to Marcy at 8:00 AM', no: 'Marcy’s quote. Nothing was sent.' },
  { to: 'Dan', why: 'On the calendar for tomorrow, 2:00 PM.', text: 'Hi Dan, just a reminder that I’m coming tomorrow at 2 about the leak in the crawl space. If that doesn’t work anymore, reply here.', yes: 'Goes to Dan at 8:00 AM', no: 'Dan’s reminder. Nothing was sent.' },
  { to: 'Priya', why: 'Job marked finished at 4:10 PM today.', text: 'Hi Priya, thanks for having me out today. If anything under that sink drips again, reply here and I’ll come take a look.', yes: 'Goes to Priya at 8:00 AM', no: 'Priya’s thank-you. Nothing was sent.' },
];
const jobs = [
  ['Chasing quotes that went quiet', 'It sees nobody answered and drafts the nudge.'],
  ['Typing one customer in three places', 'The inquiry comes in once. Your calendar, your invoices and the spreadsheet all get it.'],
  ['Reminders and confirmations', 'Written the day before, ready for your yes.'],
  ['The same answer to the same question', 'Drafted from what you said last time.'],
  ['Finding new leads and checking them', 'We do this one for ourselves. It’s next on this page.'],
];
const steps = ['Every business in one trade and one city, from Google Maps.', 'The ones with plenty of reviews.', 'The ones without a working website.', 'A message drafted for each one.', 'A checked list, handed to us to go through.'];
// The little town in the drawing: which of the 15 x 10 windows stay lit at each step. Fixed pattern, so every build is the same.
const mix = (i) => { let t = Math.imul(i + 7, 0x9E3779B1); t ^= t >>> 15; t = Math.imul(t, 0x85EBCA6B); return (t ^ (t >>> 13)) >>> 0; };
const rank = Array.from({ length: 150 }, (_, i) => i).sort((a, b) => mix(a) - mix(b));
const town = Array.from({ length: 150 }, (_, i) => { const r = rank.indexOf(i); return r < 7 ? 3 : r < 24 ? 2 : r < 62 ? 1 : 0; });

module.exports = {
  slug: 'automation', name: 'Automation and AI agents', time: '11:40 PM', want: 'automation', quoted: true,
  title: 'Automation and AI agents for trade businesses | Realm Systems',
  og: 'Stop typing it three times.',
  description: 'Name the job that eats your evening and we’ll build the thing that does it. Nothing reaches a customer until you tap yes.',
  h1: 'Stop typing it<br>three times.',
  service: { name: 'Automation and AI agents', type: 'Business process automation', text: 'An automation or an AI agent built around one repeating job, such as following up on quotes or copying customers between systems. Messages to customers are drafted for the owner to approve.' },
  faq: [
    ['What can you automate?', 'Most admin that repeats: moving an inquiry from your inbox into your calendar and invoices, following up on quotes, sending reminders, or finding and checking new leads. Tell us the job and we’ll tell you honestly whether it’s worth automating.'],
    ['Does it send messages for me?', 'Only if you want it to. Anything that goes to a customer is drafted first, and you approve it with one tap. If you’d rather some of them went out on their own, tell us which.'],
    ['Why is there no price here?', 'Because we don’t know what yours has to do yet. Tell us the business and the job, and you get a fixed price and a date in writing before any work starts.'],
    ['Can it answer the phone too?', 'That’s the AI receptionist, and it has its own page.'],
  ],
  body: (k) => `
<section class="view view--sky" data-tone="night">
${k.still('street', { eager: true, rain: true })}
<div class="view__copy">
  <div><p class="time">11:40 PM</p>
  <h1 class="big">Stop typing it <br class="wide">three&nbsp;times.</h1></div>
  <div><p class="lead">The same customer goes in your calendar, your invoices and a spreadsheet, by hand, every time. Name the job that eats your evening and we’ll build the thing that does it.</p>
  <p class="view__act"><a class="btn" href="${k.start('automation')}">Get a price</a><a class="text-link" href="#yes">Try the yes button <span aria-hidden="true">↓</span></a></p></div>
</div>
</section>

<section class="paper yes" id="yes" data-tone="paper">
<div class="wrap">
  <header class="head"><h2 class="big">Nothing goes out until you tap&nbsp;yes.</h2><p>Three messages are waiting for Ray, a plumber we made up. Be Ray for a minute. This is an example, so nothing leaves this page.</p></header>
  <div class="desk" id="desk">
    <div class="deck" id="deck" role="group" aria-label="Messages waiting for a yes">
${drafts.map((d, i) => `      <article class="draft" data-yes="${k.esc(d.yes)}" data-no="${k.esc(d.no)}" aria-label="Draft ${i + 1} of 3"><h3 tabindex="-1">To ${d.to}</h3><p class="draft__why">${d.why}</p><p class="draft__text">${d.text}</p><div class="draft__act"><button class="btn" type="button" data-answer="yes">Yes, send it</button><button class="btn btn--line" type="button" data-answer="no">Not yet</button></div></article>`).join('\n')}
      <div class="deck__done" id="done" tabindex="-1" hidden><p class="big">That’s the&nbsp;evening.</p><p id="tally"></p><button class="btn" type="button" id="again">Do it again</button></div>
    </div>
    <div class="trays">
      <section aria-labelledby="out"><h3 id="out">Going out in the morning</h3><ul id="tray-yes" aria-live="polite"></ul><p class="trays__none">Nothing yet. It’s 11:40 at night, so a yes waits until 8:00&nbsp;AM.</p></section>
      <section aria-labelledby="held"><h3 id="held">Still yours to decide</h3><ul id="tray-no" aria-live="polite"></ul><p class="trays__none">Say “Not yet” and it stays here. The customer hears nothing.</p></section>
    </div>
  </div>
</div>
</section>

<section class="paper crossed" data-tone="paper">
<div class="wrap">
  <h2 class="crossed__head">Jobs worth handing over</h2>
  <ul>
${jobs.map(([a, b]) => `    <li><b class="big"><span>${a}</span></b><p>${b}</p></li>`).join('\n')}
  </ul>
</div>
</section>

<section class="night sift" data-tone="night" aria-labelledby="sift">
<div class="wrap sift__in">
  <div class="sift__town" aria-hidden="true"><div class="windows" id="windows" data-step="4">${town.map((n) => `<i${n ? ` class="k${n}"` : ''}></i>`).join('')}</div></div>
  <div class="sift__say">
    <h2 class="big" id="sift">We run one&nbsp;too.</h2>
    <p class="lead">This is how we find our own leads. Some steps go on their own and some we still do by hand.</p>
    <ol id="sift-steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p class="note">The town is a drawing. It isn’t our numbers.</p>
  </div>
</div>
</section>

<section class="paper" data-tone="paper">
<div class="wrap">
  <article class="owns">
    <h2 class="big">What you end up&nbsp;with.</h2>
    <p>One system, built around the one job you name and the way you already work. You watch it run on your real business before you pay. When you pay, on delivery, the workflow files are handed over and they’re&nbsp;yours.</p>
  </article>
  ${k.questions(module.exports.faq)}
</div>
</section>

${k.close({ title: 'Name the&nbsp;job.', text: 'Tell us the business and what you’re sick of typing. You get a fixed price and a date in writing before any work starts.', button: 'Get a price', want: 'automation' })}
${k.next('3d')}`,
};
