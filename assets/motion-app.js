// Display only. The mockups have no account or payment connections.
for (const stage of document.querySelectorAll('.mx-stage')) {
 const controls=stage.querySelector('.mx-controls');
 if (!controls) continue;
 const slides=[...stage.querySelectorAll('.mx-slide')], picks=[...controls.querySelectorAll('[data-pick]')];
 const toggle=controls.querySelector('.mx-toggle'), motion=matchMedia('(prefers-reduced-motion: reduce)');
 let active=0, paused=motion.matches, visible=true, timer;
 function schedule(){
  clearTimeout(timer);
  stage.classList.toggle('paused',paused);
  toggle.setAttribute('aria-label',paused?toggle.dataset.play:'Pause');
  if(!paused && visible && !document.hidden) timer=setTimeout(()=>show((active+1)%slides.length),5600);
 }
 function show(i){
  active=i;
  slides.forEach((s,j)=>{s.hidden=i!==j;picks[j].setAttribute('aria-pressed',String(i===j))});
  schedule();
 }
 picks.forEach((p,i)=>p.addEventListener('click',()=>{paused=true;show(i)}));
 toggle.addEventListener('click',()=>{paused=!paused;schedule()});
 motion.addEventListener('change',()=>{if(motion.matches){paused=true;schedule()}});
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()}).observe(stage);
 document.addEventListener('visibilitychange',schedule);
 controls.hidden=false;
 schedule();
}

// Deep-linked examples remain accessible even without scripts.
for(const nav of document.querySelectorAll('.case-nav')){
 const buttons=[...nav.querySelectorAll('button')];
 const stories=buttons.map(b=>document.getElementById(b.getAttribute('aria-controls')));
 if(!stories.length||stories.some(s=>!s))continue;
 const root=nav.parentElement, panel=nav.nextElementSibling;
 const en=document.documentElement.lang.startsWith('en');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='case-play';
 nav.prepend(toggle);
 let active=0, paused=reduce.matches, visible=false, hover=false, timer;
 function schedule(){
  clearTimeout(timer);
  const label=paused?(en?'Play examples':'Lire les exemples'):(en?'Pause examples':'Mettre les exemples en pause');
  toggle.setAttribute('aria-label',label);
  toggle.title=label;
  toggle.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><path d="'+(paused?'M4 2L16 9 4 16Z':'M4 3h3v12H4zM11 3h3v12h-3z')+'"/></svg>';
  panel.classList.remove('cycling');
  if(paused||hover||!visible||document.hidden)return;
  panel.classList.add('cycling');
  timer=setTimeout(()=>select((active+1)%stories.length),8000);
 }
 function select(index){
  active=index;
  stories.forEach((s,i)=>{
   s.hidden=i!==index;
   buttons[i].setAttribute('aria-pressed',String(i===index));
  });
  schedule();
 }
 function fromLink(){
  const index=stories.findIndex(s=>'#'+s.id===location.hash);
  if(index>=0){paused=true;select(index)}
 }
 buttons.forEach((b,i)=>b.addEventListener('click',()=>{paused=true;select(i)}));
 toggle.addEventListener('click',()=>{paused=!paused;schedule()});
 root.addEventListener('focusin',e=>{if(e.target!==toggle){paused=true;schedule()}});
 root.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}});
 root.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;schedule()}});
 panel.addEventListener('pointerdown',()=>{paused=true;schedule()});
 reduce.addEventListener('change',()=>{if(reduce.matches){paused=true;schedule()}});
 document.addEventListener('visibilitychange',schedule);
 nav.hidden=false;
 select(0);fromLink();
 window.addEventListener('hashchange',fromLink);
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
  visible=e.isIntersecting&&e.intersectionRatio>=.45;schedule();
 },{threshold:[0,.45]}).observe(panel);
}
