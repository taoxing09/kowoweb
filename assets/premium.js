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
(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!reduce&&'IntersectionObserver'in window){
 const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('kw-enter');io.unobserve(e.target)}}));
 document.querySelectorAll('[data-reveal]').forEach(n=>io.observe(n));
 const stage=document.querySelector('.product-stage'),device=stage?.querySelector('.device');
 if(device&&matchMedia('(pointer:fine)').matches){
 stage.onpointermove=e=>{const r=stage.getBoundingClientRect();device.style.translate=((e.clientX-r.left)/r.width-.5)*10+'px '+((e.clientY-r.top)/r.height-.5)*8+'px'};
 stage.onpointerleave=()=>device.style.translate='0 0';}
 }
 if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'')||location.hash.includes('='))return;
 const warmed=new Set([location.pathname]);
 const prime=a=>{if(!a||a.origin!==location.origin||a.search||a.hash||warmed.has(a.pathname)||!/^\/(?:en\/)?(?:|(?:produit|product|confiance|trust|partenaires|partners|ressources|resources|pitch|brand-book)\.html)$/.test(a.pathname))return;
 warmed.add(a.pathname);const link=document.createElement('link');link.rel='prefetch';link.href=a.href;link.referrerPolicy='no-referrer';document.head.append(link)};
 for(const name of ['pointerover','focusin','touchstart']) document.addEventListener(name,e=>prime(e.target.closest('a')), {passive:true});
 const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,600));
 idle(()=>document.querySelectorAll('.kw-nav-links a').forEach(prime));
})();
(()=>{
 const cases=[...document.querySelectorAll('.kw-case')],screens=[...document.querySelectorAll('.kw-screen')];
 if(!cases.length||cases.length!==screens.length)return;
 const select=(index,byHand)=>{
  cases.forEach((card,i)=>{
   const current=i===index;
   card.querySelector('button').setAttribute('aria-pressed',String(current));
   screens[i].hidden=!current;
   screens[i].querySelector('details').open=current;
  });
  if(byHand&&matchMedia('(max-width:960px)').matches)document.querySelector('.kw-stage').scrollIntoView({block:'nearest'});
 };
 cases.forEach((card,i)=>card.querySelector('button').addEventListener('click',()=>select(i,true)));
 const fromHash=()=>{const i=cases.findIndex(c=>'#'+c.id===location.hash);if(i>=0)select(i,false)};
 select(0,false);fromHash();window.addEventListener('hashchange',fromHash);
})();
