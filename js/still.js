// The street as a picture, with the visitor's name set on its empty sign in type and tilted to match.
// The homepage uses it where there is no 3D, and on slow connections until the 3D arrives. The other pages use it to keep the name on the sign.
// The corners of the sign in each picture. This line is written by tools/town/stills.mjs.
const AT = {"lit":{"wide":{"src":"/assets/town/sign-wide.webp?v=b650d4ed","size":[1600,900],"at":[[0.62934,0.4491],[0.94588,0.49213],[0.94803,0.54467],[0.63009,0.51209]]},"tall":{"src":"/assets/town/sign-tall.webp?v=9cf9f39a","size":[900,1948],"at":[[0.18896,0.51012],[0.90162,0.52524],[0.90324,0.55213],[0.18752,0.54091]]}},"window":{"wide":{"src":"/assets/town/window-blank.webp?v=9e9ca9a0","size":[1600,900],"at":[[0.11662,0.13747],[0.83298,0.20796],[0.83417,0.30291],[0.11498,0.25067]]},"tall":{"src":"/assets/town/window-blank-tall.webp?v=5f040bbe","size":[900,1948],"at":[[0.07793,0.27094],[0.91647,0.37484],[0.91704,0.41499],[0.07697,0.33734]]}},"bedroom":{"wide":{"src":"/assets/town/bedroom-blank.webp?v=6197b48f","size":[1600,900],"at":[[0.49664,0.54043],[0.88685,0.62663],[0.89085,0.6911],[0.49659,0.62535]]},"tall":{"src":"/assets/town/bedroom-blank-tall.webp?v=2a6a9ad2","size":[900,1948],"at":[[0.04462,0.59252],[1.06715,0.62897],[1.07285,0.66797],[0.03892,0.64056]]}},"street":{"wide":{"src":"/assets/town/street-blank.webp?v=e583353f","size":[1600,900],"at":[[0.57696,0.46599],[0.71383,0.43349],[0.71294,0.45838],[0.57659,0.49441]]},"tall":{"src":"/assets/town/street-blank-tall.webp?v=4a44ab36","size":[900,1948],"at":[[0.30474,0.50094],[0.71598,0.47422],[0.71516,0.49119],[0.30558,0.51991]]}},"dawn":{"wide":{"src":"/assets/town/dawn-blank.webp?v=d3322c91","size":[1600,900],"at":[[0.52648,0.45251],[0.84923,0.49609],[0.85084,0.54758],[0.52663,0.5148]]},"tall":{"src":"/assets/town/dawn-blank-tall.webp?v=23943523","size":[900,1948],"at":[[0.17064,0.52201],[0.89726,0.53669],[0.89905,0.56394],[0.16895,0.55304]]}}};
const W = 890, H = 72, tall = matchMedia('(max-aspect-ratio: 1/1)');

/* The CSS matrix that lays a W by H box over four corners, clockwise from the top left */
function lay([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const ax = x1 - x2, bx = x3 - x2, cx = x0 - x1 + x2 - x3, ay = y1 - y2, by = y3 - y2, cy = y0 - y1 + y2 - y3, d = ax * by - bx * ay;
  const g = (cx * by - bx * cy) / d, h = (ax * cy - cx * ay) / d;
  return `matrix3d(${[(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + h * x3) / H, (y3 - y0 + h * y3) / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1].join()})`;
}
/* The same, for a picture that covers a box of bw by bh the way object-fit: cover does. px and py are its object-position, 0 to 1. */
function over({ size: [iw, ih], at }, bw, bh, px, py, down = 0) {
  const k = Math.max(bw / iw, bh / ih), x = (bw - iw * k) * px, y = (bh - ih * k) * py + down;
  return lay(at.map(([u, v]) => [x + u * iw * k, y + v * ih * k]));
}
/* Normal letters if they fit at full height, narrow ones if not, opened up again when there is room, and two lines when one would be too small to read */
function letter(text, name) {
  const room = W * .96, words = name.split(' '), set = (say, px, stretch, wide) => { text.textContent = say; text.style.cssText = `font-size:${px}px;font-stretch:${stretch}%;transform:scaleX(${wide})`; return text.offsetWidth; };
  if (set(name, 91, 100, 1) <= room) return;
  let say = name, w = set(name, 91, 75, 1), px = Math.min(91, 91 * room / w);
  if (px < 40) for (let i = 1; i < words.length; i++) { const two = words.slice(0, i).join(' ') + '\n' + words.slice(i).join(' '), wide = set(two, 91, 75, 1), size = Math.min(43, 91 * room / wide); if (size > px * 1.08) { say = two; w = wide; px = size; } }
  set(say, px, 75, Math.min(1.2, Math.max(1, room / (w * px / 91))));
}
const board = () => { const sign = document.createElement('b'), text = document.createElement('span'); sign.append(text); return [sign, text]; };
const side = () => tall.matches ? 'tall' : 'wide';

/* Fetch the picture before it's needed */
export const warm = () => { const i = new Image(); i.src = AT.lit[side()].src; return i.decode().catch(() => {}); };

/* The homepage: the lit shop in place of the 3D street */
export function litShop(stage, name) {
  const box = document.createElement('div'), img = new Image(), [sign, text] = board();
  box.className = 'stage__lit'; img.alt = ''; box.append(img, sign);
  const place = () => {
    const p = AT.lit[side()], drop = parseFloat(getComputedStyle(stage).getPropertyValue('--drop')) || 0;
    if (!img.src.endsWith(p.src)) img.src = p.src;
    sign.style.transform = over(p, box.clientWidth, box.clientHeight, tall.matches ? .5 : .864, .5, drop);
    letter(text, name);
  };
  stage.querySelector('picture').after(box);
  place(); document.fonts?.ready.then(place);
  const watch = new ResizeObserver(place); watch.observe(box); tall.addEventListener('change', place);
  return { remove() { watch.disconnect(); tall.removeEventListener('change', place); box.remove(); } };
}

/* The other pages: a still changes to the one with the empty sign, and the name lights up on it. Stills it doesn't know stay as they are. */
export async function nameSign(pic, name) {
  const img = pic.querySelector('picture img'), source = pic.querySelector('picture source'), file = img && /([a-z-]+)\.webp/.exec(img.getAttribute('src')), at = file && AT[file[1] === 'shop-on' ? 'lit' : file[1]];
  if (!at || !name || pic.dataset.named) return;
  pic.dataset.named = '1';
  const first = new Image(); first.src = at[side()].src;
  try { await first.decode(); } catch { return; } // the sign keeps saying YOUR NAME HERE
  const box = document.createElement('div'), [sign, text] = board();
  box.className = 'view__sign'; box.setAttribute('aria-hidden', 'true'); box.append(sign);
  const place = () => {
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    box.style.cssText = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px`;
    sign.style.transform = over(at[side()], img.offsetWidth, img.offsetHeight, px, py);
    letter(text, name);
  };
  img.loading = 'eager'; if (source) source.srcset = at.tall.src; img.src = at.wide.src;
  img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; // the slow drift starts again, so picture and name move together
  pic.querySelector('picture').after(box);
  place(); document.fonts?.ready.then(place);
  new ResizeObserver(place).observe(pic); tall.addEventListener('change', place);
}
