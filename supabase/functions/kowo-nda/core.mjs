import { Buffer } from 'node:buffer';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const CONTACT = 'contact@getkowo.com';
const RESOURCES = {
  'compliance-pack': ['Dossier conformité', 'Compliance Pack', 'application/pdf', 'KOWO-Compliance.pdf'],
  'payment-infrastructure': ['Infrastructure de paiement', 'Payment Infrastructure', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'KOWO-Payment.pptx'],
  'partnership-brief': ['Dossier de partenariat', 'Partnership Brief', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'KOWO-Partnership.pptx'],
};
const CONSENT = {
  fr: 'J’ai lu cet accord de confidentialité et je consens à le signer électroniquement.',
  en: 'I have read this confidentiality agreement and agree to sign it electronically.',
};
const token = () => randomBytes(32).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('hex');
const validToken = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const validHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const validManifest = m => ['fr','en'].every(id=>validHash(m?.agreements?.[id])) && Object.keys(RESOURCES).every(id=>validHash(m?.resources?.[id]));
const label = (r) => RESOURCES[r.resource][r.language === 'fr' ? 0 : 1];
const fail = (code, status = 400) => Object.assign(new Error(code), { code, status });
const equal = (a,b) => typeof a==='string' && typeof b==='string' && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
function details(data) {
  const fields = {};
  for (const [field, max] of Object.entries({name:120, email:254, organisation:120, position:100, reason:450})) {
    const value = typeof data[field] === 'string' ? data[field].trim() : '';
    if (!value || value.length > max || /[\p{C}]/u.test(value)) throw fail('invalid_details',422);
    fields[field] = field==='email' ? value.toLowerCase() : value;
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(fields.email) || !Object.hasOwn(RESOURCES,data.resource) || !Object.hasOwn(CONSENT,data.language)) throw fail('invalid_details',422);
  return {...fields, resource:data.resource, language:data.language};
}
function state(r) {
  if (r.decision==='rejected') return 'rejected';
  if (r.decision==='approved') return Date.parse(r.access_expires)>Date.now()?'completed':'expired';
  if (r.signed_at) return 'awaiting_approval';
  if (r.verified_at) return 'verified';
  return 'pending';
}
function evidence(r) {
  return Object.fromEntries(['id','name','email','organisation','position','reason','resource','language','consent_text','agreement_path','resource_path','verified_at','signed_at'].map(key=>[key,r[key]]));
}
export function makeHandler({config, db, storage, mail, makeCopy}) {
  const origin = config.origin;
  const hmac = (value) => createHmac('sha256',config.secret).update(value).digest('hex');
  const headers = { 'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Access-Control-Allow-Headers':'content-type', 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff', 'Vary':'Origin' };
  const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}});
  async function rpc(action,p={}) {
    const result = await db(action,p);
    if(result?.error) {
      const status = {rate_limited:429, invalid_code:422, invalid_details:422, session_not_found:404, session_expired:410, not_verified:403, access_denied:403, version_mismatch:409}[result.error] ?? 400;
      throw fail(result.error,status);
    }
    return result;
  }
  async function doc(path) {
    const bytes = await storage(path);
    if (!bytes || bytes.byteLength>20*1024*1024 || hash(bytes)!==path.split('/')[2]) throw fail('service_unavailable',503);
    return bytes;
  }
  function pathFor(kind,id) {
    const value = config.manifest?.[kind]?.[id];
    if (!validHash(value)) throw fail('service_unavailable',503);
    return `${kind}/${id}/${value}`;
  }
  function mailLink(fragment, t, lang='fr') {
    const path = fragment==='review' ? '/nda-review.html' : (lang==='en'?'/en/resources.html':'/ressources.html');
    return `${origin}${path}#${fragment}=${t}`;
  }
  async function drain(id,limit=4) {
    const results=[];
    for(let i=0;i<limit;i++) {
      const m = await rpc('claim',id?{id}:{});
      if(!m) break;
      let result;
      try { await mail(m); result='sent'; }
      catch(error) {
        // Retry only definite SMTP rejection/connection failure. An ambiguous DATA result needs review.
        result=error.definite ? 'retry' : 'review';
      }
      await rpc('mail_result',{id:m.id,attempts:m.attempts,result});
      results.push({kind:m.kind,result});
    }
    return results;
  }
  function signedMessage(r,review) {
    return {subject:`KOWO — NDA signée / demande à valider (${r.id})`,body:[`Une NDA a été signée après vérification de l’adresse e-mail.`, `Référence : ${r.id}`, `Nom : ${r.name}`, `E-mail : ${r.email}`, `Organisation : ${r.organisation}`, `Fonction : ${r.position}`, `Dossier : ${label(r)}`, `Motif : ${r.reason}`, '', 'Consultez la demande puis confirmez votre décision :',mailLink('review',review)].join('\n')};
  }
  function decisionMessage(r,decision,grant) {
    const approved=decision==='approved';
    if(r.language==='en') return {subject:approved?'KOWO — Your request is approved':'KOWO — Your request was declined',body:approved?`Hello ${r.name},\nYour request for ${label(r)} has been approved. Open this link to download your document and the NDA record within 24 hours:\n${mailLink('access',grant,'en')}\nReference: ${r.id}`:`Hello ${r.name},\nWe cannot grant access to ${label(r)} at this time. Contact ${CONTACT} if needed.\nReference: ${r.id}`};
    return {subject:approved?'KOWO — Votre demande est validée':'KOWO — Votre demande a été refusée',body:approved?`Bonjour ${r.name},\nVotre demande pour ${label(r)} a été validée. Ce lien vous permet de télécharger le dossier et la copie de la NDA pendant 24 heures :\n${mailLink('access',grant)}\nRéférence : ${r.id}`:`Bonjour ${r.name},\nNous ne pouvons pas accorder l’accès au dossier ${label(r)} pour le moment. Vous pouvez nous contacter à ${CONTACT}.\nRéférence : ${r.id}`};
  }
  function publicState(r) {
    const status=state(r);
    const response={status, resource:r.resource, reference:r.id};
    if(status==='verified') { response.version=r.agreement_path.split('/')[2]; response.consentText=r.consent_text; }
    if(status==='completed') response.expiresAt=r.access_expires;
    if(r.signed_at && (Date.parse(r.signed_at)>Date.now()-30*86400000 || status==='completed')) response.copyAvailable=true;
    return response;
  }
  return async request => {
    if (request.method==='OPTIONS') return request.headers.get('origin')===origin?new Response(null,{status:204,headers}):new Response(null,{status:403});
    if (request.method!=='POST') return json({error:'not_found'},405);
    try {
      // Requests require a JSON body. Admin tokens are sent only in POST bodies, never URLs/logs.
      if(!request.headers.get('content-type')?.startsWith('application/json')) throw fail('invalid_request',415);
      const reader=request.body?.getReader();
      if(!reader) throw fail('invalid_request',400);
      const chunks=[]; let size=0;
      while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();throw fail('invalid_request',413);}chunks.push(value);}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail('invalid_request',400);}
      if(!body || typeof body!=='object' || Array.isArray(body))throw fail('invalid_request',400);
      const internal=body.action==='drain'||body.action==='mail_test';
      if(internal) {
        if(config.jobsSecret.length<32 || !equal(request.headers.get('x-kowo-job-secret'),config.jobsSecret)) throw fail('access_denied',403);
        if(body.action==='mail_test') {
          await mail({id:token(),recipient:CONTACT,subject:'KOWO — test technique NDA',body:'Test de la messagerie IONOS depuis le service NDA KOWO.'});
          return json({accepted:true});
        }
        return json({processed:await drain(undefined,10)});
      }
      if(request.headers.get('origin')!==origin) throw fail('access_denied',403);
      if(body.action==='availability') return json({enabled:config.enabled===true && config.secret.length>=32 && config.jobsSecret.length>=32 && validManifest(config.manifest)});
      if(!config.enabled || config.secret.length<32 || config.jobsSecret.length<32 || !validManifest(config.manifest)) throw fail('service_unavailable',503);
      if(body.action==='start') {
        const info=details(body);
        const agreement_path=pathFor('agreements',info.language), resource_path=pathFor('resources',info.resource);
        const sessionId=token(), code=String(randomInt(100000,1000000));
        let source=(request.headers.get('x-forwarded-for')??'unknown').split(',').at(-1).trim();
        const r=await rpc('start',{...info,agreement_path,resource_path,consent_text:CONSENT[info.language],session_hash:hash(sessionId),source_hash:hmac(source),otp_hash:hmac(`${sessionId}:${code}`),message:{to:info.email,subject:'KOWO — '+(info.language==='en'?'verification code':'code de vérification'),body:info.language==='en'?`Your KOWO code: ${code}. Valid for 10 minutes.`:`Votre code KOWO : ${code}. Valable 10 minutes.`}});
        const sends=await drain(r.id);
        return json({sessionId,status:'pending',delivery:sends[0]?.result??'pending'},201);
      }
      if(!validToken(body.sessionId)) throw fail('session_not_found',404);
      const secret=body.sessionId, key=hash(secret);
      if(body.action==='review'||body.action==='decide') {
        let r=await rpc('review',{hash:key});
        if(body.action==='decide'&&!r.decision) {
          if(!['approved','rejected'].includes(body.decision)) throw fail('invalid_details',422);
          const grant=token();
          if(body.decision==='approved') await doc(r.resource_path);
          r=await rpc('decide',{hash:key,decision:body.decision,grant_hash:hash(grant),message:decisionMessage(r,body.decision,grant)});
          await drain(r.id);
        }
        return json({...evidence(r),decision:r.decision,decidedAt:r.decided_at});
      }
      if(body.action==='verify') {
        if(typeof body.code!=='string'||!/^[0-9]{6}$/.test(body.code)) throw fail('invalid_code',422);
        return json(publicState(await rpc('verify',{hash:key,otp_hash:hmac(`${secret}:${body.code}`)})));
      }
      if(body.action==='sign') {
        if(body.accept!==true||!validHash(body.version)) throw fail('consent_required',422);
        const existing=await rpc('status',{hash:key});
        if(!existing.verified_at) throw fail('not_verified',403);
        if(existing.agreement_path.split('/')[2]!==body.version) throw fail('version_mismatch',409);
        if(!existing.signed_at) {
          const [original]=await Promise.all([doc(existing.agreement_path),doc(existing.resource_path)]);
          await makeCopy(original,{...evidence(existing),signed_at:new Date().toISOString()});
        }
        const review=token();
        const r=await rpc('sign',{hash:key,version:body.version,review_hash:hash(review),message:signedMessage(existing,review)});
        await drain(r.id);
        return json(publicState(r));
      }
      if(body.action==='status') return json(publicState(await rpc('status',{hash:key})));
      if(['agreement','document','copy'].includes(body.action)) {
        const r=await rpc(body.action,{hash:key});
        const resource=RESOURCES[r.resource];
        let bytes, mime, filename;
        if(body.action==='document') {bytes=await doc(r.resource_path);mime=resource[2];filename=resource[3];}
        else {bytes=await doc(r.agreement_path);mime='application/pdf';filename=body.action==='agreement'?'KOWO-NDA.pdf':'KOWO-NDA-signature.pdf';if(body.action==='copy')bytes=await makeCopy(bytes,evidence(r));}
        return new Response(bytes,{headers:{...headers,'Content-Type':mime,'Content-Disposition':`attachment; filename="${filename}"`,'Access-Control-Expose-Headers':'Content-Disposition'}});
      }
      throw fail('not_found',404);
    } catch(error) { return json({error:error.status?error.code:'service_unavailable'},error.status??503); }
  };
}
