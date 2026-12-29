import nodemailer from 'nodemailer';
import { makeCopy } from './pdf-copy.mjs';
import { makeHandler } from './core.mjs';

const env = (key: string) => Deno.env.get(key) ?? '';
const url = env('SUPABASE_URL');
const key = env('SUPABASE_SERVICE_ROLE_KEY');
const headers = {apikey:key,Authorization:`Bearer ${key}`};
let manifest;
try {manifest=JSON.parse(env('KOWO_NDA_MANIFEST'));}catch {manifest=null;}
const config = {origin:'https://getkowo.com', enabled:env('KOWO_NDA_ENABLED')==='true', secret:env('KOWO_NDA_SECRET'), jobsSecret:env('KOWO_NDA_JOB_SECRET'), manifest};
const transport = nodemailer.createTransport({host:'smtp.ionos.fr',port:465,secure:true,auth:{user:'contact@getkowo.com',pass:env('KOWO_NDA_SMTP_PASSWORD')},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000,tls:{minVersion:'TLSv1.2'},disableFileAccess:true,disableUrlAccess:true});
Deno.serve(makeHandler({config,
  async db(action: string,p: object){
    const r=await fetch(`${url}/rest/v1/rpc/kowo_nda_transition`,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p})});
    if(!r.ok)throw Error('Database operation failed');
    return await r.json();
  },
  async storage(path: string){
    const r=await fetch(`${url}/storage/v1/object/authenticated/kowo-nda-private/${path}`,{headers});
    if(!r.ok)throw Error('Private file unavailable');
    return new Uint8Array(await r.arrayBuffer());
  },
  async mail(m: {id:string,recipient:string,subject:string,body:string}){
    try {
      const result=await transport.sendMail({from:'KOWO <contact@getkowo.com>',to:m.recipient,subject:m.subject,text:m.body,messageId:`<nda-${m.id}@getkowo.com>`});
      if(!result.accepted?.length)throw Object.assign(Error('Rejected'),{definite:true});
    }catch(error){
      const e=error as {code?:string,responseCode?:number,command?:string,definite?:boolean};
      // Definite pre-DATA failures and explicit temporary failure responses may be retried.
      e.definite=e.definite===true || (!!e.responseCode && e.responseCode>=400&&e.responseCode<500) || ['EDNS','ECONNECTION','EAUTH'].includes(e.code??'') && e.command!=='DATA';
      console.warn('KOWO NDA SMTP', {code:e.code??'unknown',responseCode:e.responseCode??null,definite:e.definite});
      throw e;
    }
  },
  makeCopy
}));
