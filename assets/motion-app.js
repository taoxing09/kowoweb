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
