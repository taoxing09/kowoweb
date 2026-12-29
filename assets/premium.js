/* One small, dependency-free shell. Content is visible without JavaScript. */
(() => {
  const button = document.querySelector('.kw-menu-toggle');
  const menu = document.getElementById('kw-mobile');
  if (!button || !menu) return;
  const close = (restore = false) => {menu.hidden = true; button.setAttribute('aria-expanded', 'false'); if (restore) button.focus();};
  button.addEventListener('click', () => {if (!menu.hidden) close(); else {menu.hidden = false; button.setAttribute('aria-expanded', 'true');}});
  menu.addEventListener('click', e => {if(e.target.closest('a')) close();});
  // Keep the browser's own navigation and back/forward cache. No click interception.
  let timer;
  function reset(){
    clearTimeout(timer);
    document.documentElement.classList.remove('kw-leaving');
  }
  window.addEventListener('pageshow',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a || e.defaultPrevented || e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
       a.target || a.hasAttribute('download') || a.origin!==location.origin || a.pathname===location.pathname ||
       !matchMedia('(max-width:960px)').matches)return;
    reset();
    document.documentElement.classList.add('kw-leaving');
    timer=setTimeout(reset,4000);
  });
  document.addEventListener('keydown', e => {if(e.key === 'Escape' && !menu.hidden) close(true);});
  document.addEventListener('click', e => {if(!menu.hidden && !e.target.closest('.kw-header')) close();});
  matchMedia('(min-width: 961px)').addEventListener('change', e => {if(e.matches) close();});
})();
(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!reduce&&'IntersectionObserver'in window){
 const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('kw-enter');io.unobserve(e.target)}}));
 document.querySelectorAll('[data-reveal]').forEach(n=>io.observe(n));
 }
 // Keep native navigation and history. No prefetch of private or token-bearing routes.
 if(!document.createElement('link').relList.supports?.('prefetch'))return;
 const net=navigator.connection;
 if(net?.saveData||/^(slow-2g|2g|3g)$/.test(net?.effectiveType)||location.search||location.hash.includes('=')||document.querySelector('[data-nda-dialog]'))return;
 const warmed=new Set([location.pathname]);
 const allowed=/^\/(?:en\/)?(?:|(?:produit|product|confiance|trust|partenaires|partners|ressources|resources|pitch|brand-book|bridge|kowo-partners|cycles-prives|private-cycles|communautes|communities|collectes|fundraising|marches|markets|pitch\/kowo-pitch-deck)\.html)$/;
 function prime(a){
  if(!a||a.origin!==location.origin||a.search||a.hash.includes('=')||a.hasAttribute('download')||warmed.size>3||warmed.has(a.pathname)||!allowed.test(a.pathname))return;
  const hint=document.createElement('link');

  warmed.add(a.pathname);
  hint.rel='prefetch';hint.href=a.pathname;hint.referrerPolicy='no-referrer';document.head.append(hint);
 }
 let pending;
 document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;
  const a=e.target.closest('a[href]');
  clearTimeout(pending);
  if(a)pending=setTimeout(()=>prime(a),75);
 });
 document.addEventListener('pointerout',()=>clearTimeout(pending));
 document.addEventListener('focusin',e=>prime(e.target.closest('a[href]')));
 document.addEventListener('touchstart',e=>prime(e.target.closest('a[href]')),{passive:true});
 document.querySelector('.kw-menu-toggle')?.addEventListener('click',e=>{
  if(e.currentTarget.getAttribute('aria-expanded')==='true')prime(document.querySelector('#kw-mobile a:not([aria-current])'));
 });
})();
