document.documentElement.classList.add('js');

// Footer year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Drawer menu (hamburger), shared by every page.
const menuBtn = document.querySelector('.menu-btn');
const menu = document.getElementById('site-menu');
const backdrop = document.querySelector('.menu-backdrop');

if (menuBtn && menu && backdrop) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = document.querySelector('main');
  const focusables = () => [...menu.querySelectorAll('a, button')];

  const open = () => {
    menu.hidden = false;
    backdrop.hidden = false;
    requestAnimationFrame(() => document.body.classList.add('menu-open'));
    menuBtn.setAttribute('aria-expanded', 'true');
    if (page) page.inert = true;
    (menu.querySelector('[aria-current="page"]') || focusables()[0]).focus();
  };
  const close = (returnFocus = true) => {
    document.body.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (page) page.inert = false;
    const done = () => { menu.hidden = true; backdrop.hidden = true; };
    if (reduced) done(); else setTimeout(done, 250);
    if (returnFocus) menuBtn.focus();
  };

  menuBtn.addEventListener('click', () => (menuBtn.getAttribute('aria-expanded') === 'true' ? close() : open()));
  document.querySelectorAll('[data-menu-close]').forEach((el) => el.addEventListener('click', () => close()));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(false); });

  document.addEventListener('keydown', (e) => {
    if (menuBtn.getAttribute('aria-expanded') !== 'true') return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') { // keep focus inside the open drawer
      const f = focusables(), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}
