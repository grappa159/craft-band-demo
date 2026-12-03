// Disclosure navigation adapted from grappa159/haku-demo, assets/site.js.
export function initNavigation() {
  const scrolledOnLoad = scrollY > 24;
  const header = document.querySelector('.site-header');
  const toggle = header.querySelector('.nav-toggle');
  const nav = header.querySelector('#main-nav');
  const mobile = matchMedia('(max-width: 850px)');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    nav.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
  }

  const syncToggle = () => {
    setOpen(false);
    toggle.hidden = !mobile.matches;
  };
  syncToggle();
  mobile.addEventListener('change', syncToggle);

  toggle.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    setOpen(open);
    if (open) nav.querySelector('a').focus();
  });
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || !nav.classList.contains('open')) return;
    setOpen(false);
    const section = document.getElementById(link.hash.slice(1));
    if (!section) return;
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  header.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
  });

  const updateBackground = () => header.classList.toggle('scrolled', scrollY > 24);
  header.classList.toggle('scrolled', scrolledOnLoad);
  window.addEventListener('scroll', updateBackground, { passive: true });
}
