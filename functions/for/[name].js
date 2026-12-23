// realmsystems.net/for/your-shop is the homepage with that name on the sign. Browsers read the name from the address (js/home.js);
// this only has to change what a message app shows before anyone taps the link.
import { fromSlug, toLink } from '../../js/name.js';

export async function onRequestGet({ request, params, env }) {
  const home = new URL('/', request.url), name = fromSlug(params.name);
  if (!name) return Response.redirect(home.href, 302);
  const page = await env.ASSETS.fetch(home), title = `${name}, are your lights on?`;
  const set = (value) => ({ element(e) { e.setAttribute('content', value); } });
  const out = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(`${title} | Realm Systems`); } })
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:url"]', set(`https://realmsystems.net/for/${toLink(name)}`))
    .on('meta[property="og:image"]', set(`https://realmsystems.net/sign/${toLink(name)}.png`))
    .on('meta[property="og:image:alt"]', set(`${name} on the sign of a corner shop with its lights on`))
    .on('meta[property="og:description"]', set(`This is ${name} with its name up and somebody in. We build the website local customers find, and the assistant that answers them when you can't.`))
    .on('link[rel="canonical"]', { element(e) { e.after('<meta name="robots" content="noindex">', { html: true }); } })
    .transform(page);
  const res = new Response(out.body, out);
  res.headers.set('X-Robots-Tag', 'noindex');
  res.headers.set('Cache-Control', 'public, max-age=300');
  res.headers.delete('ETag');
  return res;
}
