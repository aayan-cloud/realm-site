// The conversation is work/realchat.json word for word, the same as on the homepage. Do not edit the lines, only the notes.
// The first bubble is the greeting the demo opens with, also word for word.
const chat = [
  ['it', 'Hi, I\'m the automated assistant for Quillfeather Land Clearing. Ask me about brush mulching, land clearing or a free estimate.',
    'It says it’s automated before anything else.'],
  ['me', 'hey, a tree just came down across our driveway. can you guys move it?'],
  ['it', 'Quillfeather Land Clearing can help with storm cleanup, including fallen trees blocking driveways. Would you like a free estimate?',
    'Storm cleanup is on this company’s list of jobs, so it can say yes. If it isn’t sure, it says so and gives them your number.'],
  ['me', 'yes please. 555-555-0187'],
  ['it', 'What\'s your name?', 'The number is already there, so it doesn’t ask for it again. It wants one thing at a time.'],
  ['me', 'Dale'],
  ['it', 'Which town is the property in?', 'So you know whether it’s a drive you’d make before you call back.'],
  ['me', 'Copper Bend. my truck\'s stuck behind it'],
  ['it', 'Thanks Dale. This is a preview, so nothing was sent, but this is what the owner would receive. The owner calls back during business hours to arrange a visit.',
    'It says what happens next and doesn’t name a time. This was a demo, so it says nothing was sent. On your site, the request goes to you.'],
];

module.exports = {
  slug: 'receptionist', name: 'AI receptionist', time: '9:51 PM', want: 'website', // the free preview is the website with the assistant on it
  title: 'AI receptionist for trade businesses | Realm Systems',
  og: 'Miss the call. Keep the job.',
  description: 'An assistant that answers your customers when you can’t. It takes the name, number, town and job, and sends it all to you.',
  h1: 'Miss the call.<br>Keep the job.',
  service: { name: 'AI receptionist', type: 'AI receptionist', text: 'An automated assistant that answers customers on your website, takes their name, number, town and job, and sends the request to the owner. Text-back and voice answering for missed calls are built when you sign.' },
  faq: [
    ['Will customers know it isn’t a person?', 'Yes. It says it’s automated in its first line, and it never claims to be anybody.'],
    ['What if it doesn’t know the answer?', 'It says so and gives them your number, so they can ask you.'],
    ['How would it know I missed a call?', 'Your phone forwards the calls you don’t pick up to a number in your name. When one lands there, the caller gets a text. If you chose voice, the assistant picks up instead. Calls you answer never touch it.'],
    ['Who pays for the phone number?', 'You do, directly to Twilio or Telnyx, because the number is in your name. It’s a small monthly cost plus a little for each text or minute. Before the number can text customers it usually has to be registered or verified. The rules differ between the US and Canada, and we do that with you.'],
    ['Where do my customers’ details go?', 'On the website, what people type goes to Cloudflare’s AI service, which writes the reply. Cloudflare’s published policy says it doesn’t train on it. The finished request goes to you by email.'],
    ['I already have a website. Can I just have the assistant?', 'Probably. Send us the address and we’ll check how your site is built before we say yes.'],
  ],
  body: (k) => `
<section class="view view--low" data-tone="night">
${k.still('bedroom', { eager: true, rain: true })}
<div class="view__copy">
  <p class="time">9:51 PM</p>
  <h1 class="big">Miss the call.<br>Keep the&nbsp;job.</h1>
  <p class="lead">An assistant that answers your customers when you’re under a floor, up a tree or asleep. It takes the name, number, town and job, and sends it all to you.</p>
  <p class="view__act"><a class="btn" href="https://preview.realmsystems.net/demo-land-clearing/" data-demo>Ask it something</a><a class="text-link" href="#script">Read a real one <span aria-hidden="true">↓</span></a></p>
</div>
</section>

<section class="night script" id="script" data-tone="night">
<div class="wrap">
  <header class="head"><h2 class="big">Read one all the way&nbsp;through.</h2><p>We typed this to the assistant on Quillfeather Land Clearing, our made-up company. Its answers are word for word. The notes beside them are ours.</p></header>
  <ol class="lines">
${chat.map(([who, text, why]) => `    <li class="${who}"><p class="say"><span class="sr">${who === 'me' ? 'Customer: ' : 'Assistant: '}</span>${text}</p>${why ? `<p class="why"><span class="sr">Our note: </span>${why}</p>` : ''}</li>`).join('\n')}
  </ol>
  <div class="landed">
    <div><h3 class="big">Then this lands in your&nbsp;email.</h3><p>Name, number, town and job, with the urgent ones marked. You read it when you’re done with what you’re doing, and you make the call.</p></div>
    <article class="ticket" aria-label="The job request the owner would receive">
      <header><b>New job request</b><time>9:54 PM</time></header>
      <dl><div><dt>Name</dt><dd>Dale</dd></div><div><dt>Phone</dt><dd>555-555-0187</dd></div><div><dt>Town</dt><dd>Copper Bend</dd></div><div><dt>Job</dt><dd>Tree down across driveway</dd></div><div><dt>How soon</dt><dd class="hot">Urgent</dd></div></dl>
    </article>
  </div>
</div>
</section>

<section class="where" data-tone="night" aria-labelledby="where">
  <h2 class="big" id="where">Where it&nbsp;answers.</h2>
  <ul>
    <li class="where__lit" data-tone="paper"><div class="wrap"><h3 class="big">On your website</h3><div><p class="where__now">Ready now.</p><p>Someone opens your page at ten at night and asks. It answers in a second or two.</p><p><a class="btn" href="https://preview.realmsystems.net/demo-land-clearing/" data-demo>Try it</a></p></div></div></li>
    <li><div class="wrap"><h3 class="big">By text, when you miss a&nbsp;call</h3><div><p class="where__now">Built for you when you sign.</p><p>The caller gets a text and the assistant takes the job from there. We set it up on your line, and you pay nothing until you’ve seen it answer.</p></div></div></li>
    <li><div class="wrap"><h3 class="big">Out&nbsp;loud</h3><div><p class="where__now">Built for you when you sign.</p><p>It picks up the calls you miss, says it’s automated and asks the same questions by voice. We set it up on your line, and you pay nothing until you’ve heard it answer.</p></div></div></li>
  </ul>
</section>

<section class="night wont" data-tone="night" aria-labelledby="wont">
<div class="wrap">
  <h2 class="wont__head" id="wont">What it won’t&nbsp;do</h2>
  <ul>
    <li><b class="big"><em>Won’t</em> quote a price.</b><span>It says you’ll price the job, and asks if they want an estimate.</span></li>
    <li><b class="big"><em>Won’t</em> book your time.</b><span>Your calendar stays yours.</span></li>
    <li><b class="big"><em>Won’t</em> promise when you’ll show&nbsp;up.</b><span>It says you’ll call back. The rest is up to you.</span></li>
    <li><b class="big"><em>Won’t</em> pretend to be a&nbsp;person.</b><span>Its first line says it’s automated.</span></li>
  </ul>
</div>
</section>

<section class="paper" data-tone="paper">
<div class="wrap">
  <article class="danger">
    <h2 class="big">Tree on the house?<br>It says call&nbsp;911.</h2>
    <div><p>Some messages can’t wait for a callback. When somebody is hurt or trapped, a tree is on a building or a power line is down, the first thing it does is tell them to call 911, stay well away and call the power company.</p>
    <p>That’s for storm damage. If you’re in another trade, we write the emergency lines with you before anything goes live.</p></div>
  </article>
  ${k.questions(module.exports.faq)}
</div>
</section>

${k.close({ title: 'Go to&nbsp;bed.', text: 'Tell us the business and the town. We reply within a day, by email. Looking costs nothing, and you have the price in writing before you agree to anything.', want: 'website' })}
${k.next('work')}`,
};
