// realmsystems.net/sign/your-shop.png is the lit shop with that name on the sign. Message apps show it when someone sends a /for/ link.
import { drawCard, readCard } from '../../lib/card.js';
import { fromSlug, toLink } from '../../js/name.js';

let card = null;

export async function onRequestGet({ request, params, env, waitUntil }) {
  const plain = () => Response.redirect(new URL('/assets/town/og.jpg', request.url).href, 302);
  const name = fromSlug(String(params.name).replace(/\.png$/i, ''));
  if (!name) return plain();
  const key = new Request(new URL(`/sign/${toLink(name)}.png`, request.url).href), hit = await caches.default.match(key);
  if (hit) return hit;
  try {
    card ||= readCard(await (await env.ASSETS.fetch(new URL('/assets/town/card.bin', request.url))).arrayBuffer());
    const png = drawCard(card, name);
    if (!png) return plain(); // a letter the sign doesn't have
    const res = new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' } });
    waitUntil(caches.default.put(key, res.clone()));
    return res;
  } catch { return plain(); }
}
