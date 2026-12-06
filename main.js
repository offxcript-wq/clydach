const siteHeader = document.querySelector('.site-header');
const menuToggle = siteHeader.querySelector('.menu-toggle');
const siteNav = siteHeader.querySelector('.site-nav');

function setMenu(open) {
  siteHeader.classList.toggle('menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menuToggle.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
}

menuToggle.addEventListener('click', () => setMenu(!siteHeader.classList.contains('menu-open')));
document.addEventListener('click', (event) => {
  if (!siteHeader.classList.contains('menu-open') || menuToggle.contains(event.target)) return;
  if (!siteNav.contains(event.target) || event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && siteHeader.classList.contains('menu-open')) {
    setMenu(false);
    menuToggle.focus();
  }
});
window.matchMedia('(min-width: 781px)').addEventListener('change', () => setMenu(false));
