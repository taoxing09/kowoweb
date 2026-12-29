(async()=>{
  const match=/^#review=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if(match)history.replaceState(null,'',location.pathname);
  const status=document.querySelector('#status'),details=document.querySelector('#details'),actions=document.querySelector('#actions');
  const buttons=[document.querySelector('#approve'),document.querySelector('#reject')];
  if(!match||!window.KowoNdaApi){status.textContent='Ce lien est indisponible. Ouvrez le lien de votre e-mail KOWO.';return;}
  const sessionId=match[1];
  const labels={id:'Référence',name:'Nom',email:'E-mail vérifié',organisation:'Organisation',position:'Fonction',reason:'Motif',resource:'Dossier',signed_at:'Date de signature',consent_text:'Consentement'};
  const documents={'compliance-pack':'Dossier conformité','payment-infrastructure':'Infrastructure de paiement','partnership-brief':'Dossier de partenariat'};
  function display(r){
    details.replaceChildren();
    for(const [key,label] of Object.entries(labels)){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=key==='resource'?(documents[r[key]]??''):r[key]??'';details.append(dt,dd);
    }
    details.hidden=false;
    actions.hidden=!!r.decision;
    status.textContent=r.decision==='approved'?'Demande validée. La notification est enregistrée pour envoi.':r.decision==='rejected'?'Demande refusée. La notification est enregistrée pour envoi.':'NDA signée. Décision en attente.';
  }
  async function decide(decision){
    if(!window.confirm(decision==='approved'?'Valider cette demande et autoriser l’accès pendant 24 heures ?':'Refuser cette demande ?'))return;
    buttons.forEach(b=>b.disabled=true);
    status.textContent='Enregistrement de la décision…';
    try{display(await window.KowoNdaApi.request('decide',{sessionId,decision}));}
    catch{status.textContent='Impossible de confirmer la décision. Réessayez : la décision déjà enregistrée sera conservée.';}
    finally{buttons.forEach(b=>b.disabled=false);}
  }
  buttons[0].addEventListener('click',()=>decide('approved'));
  buttons[1].addEventListener('click',()=>decide('rejected'));
  try{display(await window.KowoNdaApi.request('review',{sessionId}));}
  catch{status.textContent='Cette demande est inaccessible ou a expiré.';}
})();
