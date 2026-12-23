// What every page shares: the phone menu and the live demo that opens over the page.
const DEMO = 'https://preview.realmsystems.net/demo-land-clearing/';
let live = null;

export function wireMenu() {
  const menu = document.getElementById('menu');
  if (!menu) return;
  const shut = () => { menu.open = false; };
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) shut(); });
  addEventListener('pointerdown', (e) => { if (menu.open && !menu.contains(e.target)) shut(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { shut(); menu.querySelector('summary').focus(); } });
}

function openDemo() {
  if (!live) {
    live = document.createElement('dialog');
    live.className = 'live';
    live.setAttribute('aria-label', 'Try the assistant');
    live.innerHTML = `<div class="live__bar"><p><b>Quillfeather Land Clearing</b> is made up. The assistant is real. It's a demo, so your request goes nowhere.</p><button type="button" class="live__close">Close</button></div><div class="live__view"><iframe src="${DEMO}" title="Quillfeather Land Clearing, a demo site with a working assistant"></iframe></div>`;
    live.addEventListener('click', (e) => { if (e.target === live || e.target.closest('.live__close')) live.close(); });
    document.body.append(live);
  }
  live.showModal();
}

/* Any link or button marked data-demo opens the demo here. Without JavaScript the link still goes to it. */
export function wireDemo() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !e.target.closest('[data-demo]') || !window.HTMLDialogElement) return;
    e.preventDefault();
    openDemo();
  });
}
