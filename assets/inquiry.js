const form = document.querySelector('.inquiry form');
if(form) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const [org, type, message] = Array.from(form.querySelectorAll('input,select,textarea'), el => el.value.trim());
    if(!org || !message) return;
    const body = [org, type, '', message].join('\r\n');
    location.href = 'mailto:contact@getkowo.com?subject='+encodeURIComponent('KOWO · '+type)+'&body='+encodeURIComponent(body);
  });
  form.hidden=false;
}

if(form)document.querySelectorAll('[data-topic]').forEach(a=>a.addEventListener('click',()=>{
 form.querySelector('select').selectedIndex=Number(a.dataset.topic);
}));
