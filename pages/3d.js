const PC = 'https://aayan-cloud.github.io/techhoman-builds/white-screen-pc/';
const stages = [
  ['It turns up&nbsp;whole.', 'A white PC we modeled part by part from the makers’ photos, then rendered in Blender.'],
  ['The glass comes&nbsp;off.', 'Top, front and side. You can see where everything sits.'],
  ['The heavy parts slide&nbsp;out.', 'The power supply, the three fans in the floor, the graphics card.'],
  ['Every part has a&nbsp;name.', 'On the real page, tap one and it says what it is and why it was picked. Any price on it carries the date it was checked.'],
];

module.exports = {
  slug: '3d', name: '3D product sites', time: '3:10 AM', want: '3d', quoted: true,
  title: '3D product sites | Realm Systems',
  og: 'Let them take it apart.',
  description: 'We model your product from photos or the maker’s spec, then build a page where it turns, opens up and shows what’s inside.',
  h1: 'Let them take<br>it apart.',
  service: { name: '3D product site', type: '3D product website', text: 'A product modeled in 3D from photos or the maker’s spec, and a page where it turns, comes apart and shows each part. The model files and the page are handed over on delivery.' },
  faq: [
    ['Do you need the product in front of you?', 'No. We work from your product photos or the maker’s spec. The white PC on this page was modeled from the makers’ photos.'],
    ['How long does it take?', 'It depends on how many parts the product has. The date goes in the quote, in writing, before any work starts.'],
    ['How is this different from a website?', 'A website is one page about your business, live within a week of your yes. This is your product modeled part by part, rendered frame by frame, and a page built around it. If you want a full website too, that’s quoted on its own.'],
    ['What happens after delivery?', 'You pay, and the model files and the page are yours. There’s no monthly fee. If a part changes later, send us the new one and we’ll price the update, or change it yourself from the files.'],
  ],
  body: (k) => `
<section class="view view--engine" data-tone="night" id="engine">
<div class="view__pic" id="engine-view"><img src="/assets/work/engine.webp" alt="A four-stroke engine, cut open to show the pistons" width="1600" height="900" fetchpriority="high"><i class="view__shade"></i></div>
<div class="view__copy">
  <p class="time">3:10 AM</p>
  <h1 class="big">Let them <br class="wide">take <br class="slim">it <br class="wide">apart.</h1>
  <p class="lead">We model your product from photos or the maker’s spec, then build a page where it turns, opens up and shows what’s inside.</p>
  <p class="view__act"><a class="btn" href="/demos/engine/" id="engine-start"><i class="play" aria-hidden="true"></i><span>Start the engine</span></a><a class="text-link" href="#apart">See a PC come apart <span aria-hidden="true">↓</span></a></p>
  <p class="note">It runs in your browser. Hold the throttle, cut it open, change the compression.</p>
</div>
</section>

<section class="apart" id="apart" data-tone="night" aria-labelledby="apart-h">
  <div class="apart__stage">
    <div class="apart__pic"><img src="/assets/work/pc/16.webp" width="1000" height="1000" alt="The white PC with its glass, fans, graphics card and power supply pulled out around the case" loading="lazy" decoding="async"><canvas id="pc" width="1000" height="1000" aria-hidden="true"></canvas></div>
  </div>
  <div class="apart__say">
    <h2 class="sr" id="apart-h">A white PC, taken apart</h2>
${stages.map(([h, t], i) => `    <div class="apart__step"><h3 class="big">${h}</h3><p>${t}</p>${i === 3 ? `<p>${k.out(PC, 'Open the page and take it apart yourself')}</p>` : ''}</div>`).join('\n')}
  </div>
</section>

<section class="paper" data-tone="paper">
<div class="wrap">
  <article class="needs">
    <h2 class="big">What we need from&nbsp;you.</h2>
    <ul>
      <li><b>Photos of the product,</b> from as many sides as you have. Or the maker’s spec, if there is one.</li>
      <li><b>The parts worth showing</b> and what you call them.</li>
      <li><b>The questions buyers ask you</b> before they buy, so the page can answer them.</li>
    </ul>
    <p>You see it turning with your own product before you pay. Then the model files and the page are yours.</p>
  </article>
  <article class="isnt">
    <h2 class="big">Three things it&nbsp;isn’t.</h2>
    <dl>
      <div><dt>Not a shop</dt><dd>Nothing goes in a cart.</dd></div>
      <div><dt>Not a configurator</dt><dd>Buyers can take it apart. They can’t swap the parts for others.</dd></div>
      <div><dt>Not live prices</dt><dd>If you show a price, it says what day it was checked.</dd></div>
    </dl>
    <p>If you need one of those, tell us. We’ll say whether we can do it before you agree to anything.</p>
  </article>
  ${k.questions(module.exports.faq)}
</div>
</section>

${k.close({ title: 'Send us the&nbsp;photos.', text: 'Tell us the business and the product. You get a fixed price and a date in writing before any work starts.', button: 'Get a price', want: '3d' })}`,
};
