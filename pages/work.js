const PC = 'https://aayan-cloud.github.io/techhoman-builds/white-screen-pc/';
const APEX = 'https://www.apexcapitaladvisors.net/', QUILL = 'https://preview.realmsystems.net/demo-land-clearing/';
module.exports = {
  slug: 'work', name: 'Work', time: '11:10 PM',
  title: 'Work you can open | Realm Systems',
  og: 'Open any of these.',
  description: 'A real firm’s website, a demo with a working assistant, an engine you can rev and a PC that comes apart. All of them open.',
  h1: 'Open any<br>of these.',
  body: (k) => `
<section class="view view--left view--work" data-tone="night">
${k.still('shop-on', { eager: true, rain: true })}
<div class="view__copy">
  <p class="time">11:10 PM</p>
  <h1 class="big">Open any<br>of&nbsp;these.</h1>
  <p class="lead">Five things we built. One is a real firm’s website, one belongs to a company we made up, and the rest are our own.</p>
</div>
</section>

<section class="piece piece--apex" data-tone="night" aria-labelledby="apex">
  <div class="piece__say"><h2 class="big" id="apex">Apex Capital Advisors</h2><p>A real estate finance firm in the United States. The site is written by hand, with no template and no page builder.</p><p><a class="btn" href="${APEX}" target="_blank" rel="noopener">Open the live site</a></p></div>
  <a class="piece__wide" href="${APEX}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><img class="pan" src="/assets/work/apex-760.webp" srcset="/assets/work/apex-760.webp 760w, /assets/work/apex.webp 1280w" sizes="(max-width: 899px) 175vw, 100vw" width="1280" height="4076" alt="" loading="lazy" decoding="async"></a>
</section>

<section class="piece piece--quill" data-tone="quill" aria-labelledby="quill">
  <div class="piece__say"><h2 class="big" id="quill">Quillfeather Land&nbsp;Clearing</h2><p><strong>This company doesn’t exist.</strong> We made it up to show what a trade business gets. The page is real, it’s built on our own template, and the assistant on it answers.</p><p class="view__act"><a class="btn btn--ink" href="${QUILL}" target="_blank" rel="noopener">Open the page</a><a class="text-link" href="${QUILL}" data-demo>or ask the assistant from here</a></p></div>
  <div class="piece__phones" aria-hidden="true"><div class="phone"><img class="pan" src="/assets/work/quillfeather-phone.webp" width="620" height="5882" alt="" loading="lazy" decoding="async"></div><div class="phone"><img src="/assets/work/quillfeather-chat.webp" width="620" height="1342" alt="" loading="lazy" decoding="async"></div></div>
</section>

<section class="piece piece--engine" data-tone="night" aria-labelledby="motor">
  <img src="/assets/work/engine.webp" width="1600" height="900" alt="A four-stroke engine, cut open to show the pistons" loading="lazy" decoding="async">
  <div class="piece__say"><h2 class="big" id="motor">An engine you can&nbsp;rev.</h2><p>Four cylinders, built entirely in code and running in your browser. Hold the throttle, cut the casting open, change the compression ratio, and the torque follows.</p><p><a class="btn" href="/demos/engine/" target="_blank" rel="noopener"><i class="play" aria-hidden="true"></i><span>Start the engine</span></a></p></div>
</section>

<section class="piece piece--pc" data-tone="night" aria-labelledby="pcs">
  <div class="piece__strip" aria-hidden="true">${['00', '05', '09', '16'].map((n) => `<img src="/assets/work/pc/${n}.webp" width="1000" height="1000" alt="" loading="lazy" decoding="async">`).join('')}</div>
  <div class="piece__say"><h2 class="big" id="pcs">A PC that comes&nbsp;apart.</h2><p>Every part modeled from the makers’ photos and rendered in Blender: 72 frames of it turning and 48 of it opening up. Our own project.</p><p><a class="btn" href="${PC}" target="_blank" rel="noopener">Take it apart</a></p></div>
</section>

<section class="paper piece--leads" data-tone="paper" aria-labelledby="leads">
<div class="wrap">
  <h2 class="big" id="leads">The one we can’t&nbsp;open.</h2>
  <p class="chain">It searches Google Maps for a trade and a city, <span>keeps the businesses with plenty of reviews,</span> <span>checks whether they have a working website,</span> <span>drafts a message for each one,</span> <span>and hands us a checked list.</span></p>
  <p class="chain__end">This is our own lead system, and we run it for ourselves. Some steps go on their own and some we still do by hand. If you’d like one pointed at your own customers, that’s <a href="/automation">automation</a>.</p>
</div>
</section>

${k.close({ title: 'Want&nbsp;one?', text: 'Tell us the business and the town. We reply within a day, by email.', pic: 'dawn' })}
${k.next('automation')}`,
};
