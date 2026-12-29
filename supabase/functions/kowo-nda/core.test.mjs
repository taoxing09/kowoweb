import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeHandler} from './core.mjs';
const origin='https://getkowo.com', secret='x'.repeat(48), jobsSecret='y'.repeat(48);
const source=Buffer.from('%PDF-1.7 fixture'), resource=Buffer.from('private resource');
const H=s=>createHash('sha256').update(s).digest('hex');
function fixture(){
  const messages=[],outbox=[],rows=[];
  const enqueue=(r,kind,message)=>{outbox.push({id:`mail-${outbox.length}`,kind,request_id:r.id,recipient:message.to??(kind==='signature'?'contact@getkowo.com':r.email),subject:message.subject,body:message.body,state:'pending',attempts:0});};
  const handler=makeHandler({config:{origin,secret,jobsSecret,enabled:true,manifest:{agreements:Object.fromEntries(['compliance-pack','payment-infrastructure','partnership-brief'].map(id=>[id,{fr:H(source),en:H(source)}])),resources:{'compliance-pack':H(resource),'payment-infrastructure':H(resource),'partnership-brief':H(resource)}}},
    storage:async(path)=>path.startsWith('agreements/')?source:resource,
    makeCopy:async(pdf,evidence)=>{assert(evidence.signed_at);return pdf;},
    mail:async(m)=>messages.push({...m}),
    db:async(action,p)=>{
      if(action==='start'){const r={...p,id:`ref-${rows.length}`};rows.push(r);enqueue(r,'otp',p.message);return{id:r.id,status:'pending'};}
      if(action==='claim'){const m=outbox.find(m=>m.state==='pending'&&(!p.id||p.id===m.request_id));if(!m)return null;m.state='sending';m.attempts++;return {...m};}
      if(action==='mail_result'){outbox.find(m=>m.id===p.id).state=p.result;return{ok:true};}
      const r=rows.find(r=>['review','decide'].includes(action)?r.review_hash===p.hash:r.session_hash===p.hash||r.grant_hash===p.hash);
      if(!r)return{error:'session_not_found'};
      if(action==='verify'&&!r.verified_at){if(r.otp_hash!==p.otp_hash)return{error:'invalid_code'};r.verified_at=new Date().toISOString();}
      if(action==='sign'&&!r.signed_at){if(!r.verified_at)return{error:'not_verified'};r.signed_at=new Date().toISOString();r.review_hash=p.review_hash;enqueue(r,'signature',p.message);}
      if(action==='decide'&&!r.decision){r.decision=p.decision;r.grant_hash=p.grant_hash;r.decided_at=new Date().toISOString();r.access_expires=new Date(Date.now()+86400000).toISOString();enqueue(r,'decision',p.message);}
      if(action==='document'&&(r.decision!=='approved'||Date.parse(r.access_expires)<=Date.now()))return{error:'access_denied'};
      if(action==='copy'&&!r.signed_at)return{error:'access_denied'};
      if(action==='agreement'&&!r.verified_at)return{error:'not_verified'};
      return {...r};
    }});
  async function call(action,fields={},extraHeaders={}){return handler(new Request('https://project.supabase.co/functions/v1/kowo-nda',{method:'POST',headers:{origin,'content-type':'application/json',...extraHeaders},body:JSON.stringify({action,...fields})}));}
  async function signed(lang='fr'){
    const r=await call('start',{name:'Camille Test',email:'camille@example.test',organisation:'Kowo fixture',position:'DPO',reason:'Revue du dossier',resource:'compliance-pack',language:lang});assert.equal(r.status,201);
    const {sessionId}=await r.json();
    assert.equal((await call('document',{sessionId})).status,403);
    assert.equal((await call('sign',{sessionId,version:H(source),accept:true})).status,403);
    const code=messages.at(-1).body.match(/\b\d{6}\b/)[0];
    assert.equal((await call('verify',{sessionId,code:code==='000000'?'111111':'000000'})).status,422);
    const verified=await (await call('verify',{sessionId,code})).json();assert.equal(verified.status,'verified');
    assert.equal(verified.version,H(source));
    assert.equal((await call('agreement',{sessionId})).headers.get('content-type'),'application/pdf');
    const payload={sessionId,version:verified.version,accept:true};
    assert.equal((await (await call('sign',payload)).json()).status,'awaiting_approval');
    assert.equal((await (await call('sign',payload)).json()).status,'awaiting_approval');
    assert.equal(messages.filter(m=>m.kind==='signature').length,1);
    const mail=messages.find(m=>m.kind==='signature');assert.equal(mail.recipient,'contact@getkowo.com');
    assert.equal((await call('document',{sessionId})).status,403);
    assert.equal((await call('copy',{sessionId})).status,200);
    const review=mail.body.match(/#review=([\w-]{43})/)[1];return {sessionId,review};
  }
  return {call,signed,messages,rows,outbox};
}
test('French approval: signature sends one confirmation, admin grants access, email contains distinct link, expiry enforced',async()=>{
  const f=fixture(),{sessionId,review}=await f.signed();
  assert.equal((await f.call('review',{sessionId})).status,404);
  assert.equal((await (await f.call('review',{sessionId:review})).json()).email,'camille@example.test');
  assert.equal((await (await f.call('decide',{sessionId:review,decision:'approved'})).json()).decision,'approved');
  const mail=f.messages.find(m=>m.kind==='decision');assert.equal(mail.recipient,'camille@example.test');
  const grant=mail.body.match(/#access=([\w-]{43})/)[1];assert.notEqual(grant,sessionId);
  assert.equal((await (await f.call('status',{sessionId:grant})).json()).status,'completed');
  assert.equal(await (await f.call('document',{sessionId:grant})).text(),'private resource');
  assert.equal((await (await f.call('decide',{sessionId:review,decision:'rejected'})).json()).decision,'approved');
  assert.equal(f.messages.filter(m=>m.kind==='decision').length,1);
  f.rows[0].access_expires=new Date(Date.now()-1000).toISOString();
  assert.equal((await f.call('document',{sessionId:grant})).status,403);
});
test('English rejection sends mail without download access',async()=>{
  const f=fixture(),{sessionId,review}=await f.signed('en');
  assert.equal((await (await f.call('decide',{sessionId:review,decision:'rejected'})).json()).decision,'rejected');
  assert.match(f.messages.at(-1).subject,/declined/);assert.doesNotMatch(f.messages.at(-1).body,/#access=/);
  assert.equal((await f.call('document',{sessionId})).status,403);
});
test('foreign origin, job authorization and invalid inputs',async()=>{
  const f=fixture();assert.equal((await f.call('availability',{}, {origin:'https://example.test'})).status,403);
  assert.equal((await f.call('mail_test')).status,403);
  assert.equal((await f.call('mail_test',{}, {'x-kowo-job-secret':jobsSecret})).status,200);
  assert.equal(f.messages[0].recipient,'contact@getkowo.com');
  assert.equal((await f.call('start',{})).status,422);
});
