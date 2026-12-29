(() => {
  const endpoint = window.KOWO_NDA_ENDPOINT;
  if (!endpoint || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/kowo-nda$/.test(endpoint)) return;
  async function request(action, body, signal, binary=false) {
    const controller=new AbortController();
    const abort=()=>controller.abort();
    if(signal?.aborted)abort();
    signal?.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,45000);
    try {
      const response=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'origin',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
      if(response.ok && binary) return await response.blob();
      const result=await response.json().catch(()=>null);
      if(!response.ok||!result)throw Object.assign(Error('NDA request failed'),{status:response.status,code:result?.error});
      return result;
    }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
  }
  window.KowoNdaApi={request};
})();
