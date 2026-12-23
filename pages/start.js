const wants = [['website', 'Website with the assistant'], ['website-only', 'Website on its own'], ['receptionist', 'AI receptionist by text'], ['receptionist-voice', 'AI receptionist by voice'], ['automation', 'Automation or AI agent'], ['3d', '3D product site'], ['unsure', 'Not sure yet']];
module.exports = {
  slug: 'start', name: 'Free preview', time: '6:30 AM',
  title: 'Get a free preview | Realm Systems',
  og: 'Tell us the business and the town.',
  description: 'Tell us the business and the town. We reply within a day, by email, and you see it before you pay anything.',
  h1: 'Tell us the business<br>and the town.',
  body: (k) => `
<section class="view view--dawn" data-tone="night">
${k.still('dawn', { eager: true })}
<div class="view__copy">
  <p class="time">6:30 AM</p>
  <h1 class="big">Tell us the business and the&nbsp;town.</h1>
  <p class="lead">It takes a minute. We reply within a day, by email. Got a message from us on Instagram? You can just answer it there.</p>
</div>
</section>

<section class="paper order" data-tone="paper">
<div class="wrap order__in">
  <form class="sheet" id="job-form" data-enquiry action="mailto:${k.MAIL}" method="post" enctype="text/plain">
    <div class="field field--half"><label for="business">Business name</label><input id="business" name="business" autocomplete="organization" required></div>
    <div class="field field--half"><label for="city">Town</label><input id="city" name="city" autocomplete="address-level2" required></div>
    <div class="field field--half"><label for="trade">What you do</label><input id="trade" name="trade" placeholder="Land clearing, excavation" required></div>
    <div class="field field--half"><label for="contact">Your email</label><input id="contact" name="contact" type="email" inputmode="email" autocomplete="email" required></div>
    <div class="field"><label for="want">What you want</label><select id="want" name="want">${wants.map(([v, t]) => `<option value="${v}"${v === 'unsure' ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label for="site">Your website or Facebook page <span>optional</span></label><input id="site" name="site" inputmode="url" autocapitalize="off" spellcheck="false"></div>
    <div class="field"><label for="detail">Anything else <span>optional</span></label><textarea id="detail" name="detail" rows="4" placeholder="What you’ve tried, what you’d like it to do, when you need it"></textarea></div>
    <button class="btn" type="submit">Send it</button>
    <p class="sheet__msg" role="status" aria-live="polite"></p>
    <p class="sheet__or">Or message ${k.IG} on Instagram, or write to <a href="mailto:${k.MAIL}">${k.MAIL}</a>. <a href="/privacy">What we do with this</a></p>
  </form>
  <div class="next">
    <h2 class="big">What happens&nbsp;next</h2>
    <ol>
      <li><h3>We write back within a day.</h3><p>By email. The person who answers you is the person who builds your site. Everything stays in writing, and there’s no call to sit through.</p></li>
      <li><h3>You see it, or you see the price.</h3><p>For a website, we build a preview with your name on it, then send you the price in writing. For anything else, you get a fixed price and a date in writing before any work starts.</p></li>
      <li><h3>You decide.</h3><p>Looking costs nothing. If it isn’t for you, that’s the end of it.</p></li>
    </ol>
  </div>
</div>
</section>`,
};
