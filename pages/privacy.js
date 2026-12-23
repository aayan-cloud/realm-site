const sections = [
  ['Who this is', ['Realm Systems is a small independent studio. Questions about your data go to team@realmsystems.net, and the person who built this site answers them.']],
  ['Just looking around', ['We don’t collect anything while you read. There are no accounts, no cookies set by us, and no analytics or tracking pixels at the time of writing.', 'The site is hosted by Cloudflare, so Cloudflare sees what any web host sees: your IP address and the kind of browser you use. The fonts are our own files and load from this site.']],
  ['The name on the sign', ['When you type a business name into the box on the homepage, it’s painted on the sign in your own browser. Your browser remembers it until you close the tab, so the other pages can use it too. It isn’t sent to us unless you send the form.', 'A personal link, the kind that opens the homepage with a name already on the sign, carries that name in the web address. Anyone you give the link to can read it.']],
  ['The form', ['The form asks for the business name, what you do, the town, your email, what you want, your current website if you have one, and anything you’d like to add. It also notes which page you sent it from.', 'The details go to a spreadsheet in our Google account, and a copy is emailed to us. If that fails, your own email app opens with the same details filled in, and you choose whether to send them.', 'We use it to reply to you and to quote the work. We keep it until the job is finished or you ask us to delete it. We don’t sell it or pass it on.']],
  ['Email', ['Mail to team@realmsystems.net is forwarded by Cloudflare to a Google mailbox, so both handle it under their own terms. We keep it as long as we need it to reply and do the work.', 'If you message @realmsystems on Instagram instead, Instagram handles those messages under its own terms.']],
  ['The demos', ['Nothing from a demo loads until you open it. The Quillfeather demo is another of our own sites, at preview.realmsystems.net. The engine runs on this site, inside your browser.', 'When you type to the assistant in the demo, your words go to Cloudflare’s AI service, which writes the reply. Cloudflare’s published policy says it doesn’t train on them. The demo doesn’t email your request to anybody, and we don’t keep the chat. Your browser remembers it until you close the tab. The company isn’t real, so made-up details work fine.', 'Some links lead to other sites, such as the white PC page on GitHub Pages or the Apex site. Those have their own hosts and their own terms.']],
  ['When we build for you', ['Your customers’ details are yours. We touch them only to build and to fix, and we don’t use them for anything else.']],
  ['Ads', ['If we ever run ads on Meta or Google, this page will name any tracking pixel before it goes live.']],
  ['Your side of it', ['Write to us to ask what we have about you, or to have it deleted. We answer within a few days. This site isn’t meant for anyone under 18.', 'When this page changes, the date at the top changes too.']],
];
const id = (h) => h.toLowerCase().replace(/[^a-z]+/g, '-');
const mail = (t) => t.replace(/team@realmsystems\.net/g, '<a href="mailto:team@realmsystems.net">team@realmsystems.net</a>');
module.exports = {
  slug: 'privacy', name: 'Privacy', time: '10:00 AM', tone: 'paper',
  title: 'Privacy | Realm Systems',
  description: 'What this site collects, where it goes, and how to have it deleted. No accounts, no cookies of our own, no tracking pixels.',
  h1: 'What we keep,<br>and why.',
  body: () => `
<article class="paper policy" data-tone="paper">
<div class="wrap">
  <header><h1 class="big">What we keep, and&nbsp;why.</h1><p class="lead">There isn’t much. This page says what the site collects, where it goes, and how to have it deleted.</p><p class="policy__date">Updated <time datetime="2026-12-23">December 23, 2026</time></p></header>
  <div class="policy__in">
    <nav aria-label="On this page"><ul>${sections.map(([h]) => `<li><a href="#${id(h)}">${h}</a></li>`).join('')}</ul></nav>
    <div class="policy__text">
${sections.map(([h, ps]) => `      <section id="${id(h)}"><h2>${h}</h2>${ps.map((t) => `<p>${mail(t)}</p>`).join('')}</section>`).join('\n')}
    </div>
  </div>
</div>
</article>`,
};
