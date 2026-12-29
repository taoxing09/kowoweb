/* One small, dependency-free shell. Content is visible without JavaScript. */
(() => {
  const button = document.querySelector('.kw-menu-toggle');
  const menu = document.getElementById('kw-mobile');
  if (!button || !menu) return;
  const close = (restore = false) => {menu.hidden = true; button.setAttribute('aria-expanded', 'false'); if (restore) button.focus();};
  button.addEventListener('click', () => {if (!menu.hidden) close(); else {menu.hidden = false; button.setAttribute('aria-expanded', 'true');}});
  menu.addEventListener('click', e => {if(e.target.closest('a')) close();});
  document.addEventListener('keydown', e => {if(e.key === 'Escape' && !menu.hidden) close(true);});
  document.addEventListener('click', e => {if(!menu.hidden && !e.target.closest('.kw-header')) close();});
  matchMedia('(min-width: 961px)').addEventListener('change', e => {if(e.matches) close();});
})();
