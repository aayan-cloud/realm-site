module.exports = {
  slug: '404', name: 'Not found', time: '9:47 PM',
  title: 'This one’s dark | Realm Systems',
  description: 'There’s nothing at this address.',
  h1: 'This one’s dark.',
  body: (k) => `
<section class="view view--left view--lost" data-tone="night">
${k.still('poster-wide', { eager: true, rain: true, tall: 'poster-tall' })}
<div class="view__copy">
  <h1 class="big">This one’s<br>dark.</h1>
  <p class="lead">There’s no page at this address. These three have their lights&nbsp;on.</p>
  <ul class="ways-out"><li><a href="/">The front of the street</a></li><li><a href="/work">Work you can open</a></li><li><a href="/start">Get a free preview</a></li></ul>
</div>
</section>`,
};
