/* Accessible shared navigation behavior for static Countzy pages. */
(() => {
  const header = document.querySelector('.app > header.nav.soft-header');
  if (!header || header.classList.contains('homepage-sidebar')) return;
  const button = header.querySelector('.menu-btn');
  const nav = header.querySelector('.header-nav');
  if (!button || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('countzy-menu-open', open);
    if (open) {
      const firstLink = nav.querySelector('a');
      firstLink?.focus({ preventScroll: true });
    } else {
      button.focus({ preventScroll: true });
    }
  };

  button.addEventListener('click', () => {
    setOpen(button.getAttribute('aria-expanded') !== 'true');
  });
  header.addEventListener('click', (event) => {
    if (event.target === header && nav.classList.contains('open')) setOpen(false);
  });
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) setOpen(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (nav.classList.contains('open') && !header.contains(event.target)) setOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1100 && nav.classList.contains('open')) setOpen(false);
  });
})();
