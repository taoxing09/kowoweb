(() => {
 const atlas=document.querySelector('#coverage .kw-coverage');
 if(!atlas)return;
 const places=[...atlas.querySelectorAll('[data-country]')].map(button=>{
  const id=button.dataset.country;
  return {button,pin:atlas.querySelector('[data-place="'+id+'"]'),
   dot:atlas.querySelector('[data-dot="'+id+'"]'),story:document.getElementById(button.getAttribute('aria-controls'))};
 });
 if(!places.length||places.some(p=>!p.pin||!p.dot||!p.story))return;
 function select(place){
  for(const p of places){
   const active=p===place;
   p.button.setAttribute('aria-pressed',String(active));
   p.pin.setAttribute('aria-pressed',String(active));
   p.dot.classList.toggle('active',active);
   p.story.hidden=!active;
  }
 }
 for(const p of places){
  p.dot.addEventListener('click',()=>select(p));
  for(const el of [p.button,p.pin]){
   el.disabled=false;
   el.addEventListener('click',()=>select(p));
  }
 }
 select(places[0]);
 atlas.classList.add('ready');
 if("IntersectionObserver" in window){
  const observer=new IntersectionObserver(([entry])=>{
   atlas.classList.toggle("in-view",entry.isIntersecting);
  },{threshold:0.25});
  observer.observe(atlas.querySelector(".geo"));
 }
})();
