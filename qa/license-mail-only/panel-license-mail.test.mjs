import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {handlePanelMail} from './panel-license-mail.mjs';
globalThis.crypto ??= webcrypto;
const kp=await crypto.subtle.generateKey({name:'RSA-PSS',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const enc=x=>new TextEncoder().encode(x);
const b64=x=>Buffer.from(x).toString('base64');
const sign=async x=>b64(await crypto.subtle.sign({name:'RSA-PSS',saltLength:32},kp.privateKey,enc(x)));
const h=async x=>Buffer.from(await crypto.subtle.digest('SHA-256',enc(x))).toString('hex');
const now=Date.now(), revision=now-100, code='900', email='owner-test@example.invalid', serial='LEAL-01234567-89ABCDEF-01234567-89ABCDEF';
const id=await h('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial);
const origin='https://novo-91da7436.web.app';
const data=new Map(); let sends=0; let behavior='ok'; let captured;
const db={doc:x=>x,runTransaction:async fn=>{const writes=[];const result=await fn({get:async x=>({data:()=>data.get(x)}),set:(x,v)=>writes.push([x,v])});for(const [k,v] of writes)data.set(k,v);return result;}};
const load=async()=>({db,mail:{send:async(msg,opt)=>{sends++;captured={msg,opt};if(behavior==='retry')throw Object.assign(Error('fail'),{definitelyNotSent:true});if(behavior==='uncertain')throw Error('network');return {id:'receipt'};}},manifest:{downloadUrl:'https://github.com/example'},deliveryMessage:(r,c)=>({to:r.email,subject:'base',text:r.serial,html:'<h1>LEAL INFO PDV</h1>'+r.serial})});
const deps={verificationKey:async()=>kp.publicKey,load};
async function setup(plan,rev,active=true){
  const terms={Active:active,ActivationBinding:'email-serial-v1',ServerSerial:'EMAIL1-'+id,ClientCode:code,LicensedEmail:email,Revision:rev,Plan:plan};
  const payload=JSON.stringify(terms);const signedLicense=JSON.stringify({Payload:b64(enc(payload)),Signature:await sign(payload)});
  data.set('clients/'+code,{active,plan,lastRevision:rev,activationBinding:'email-serial-v1',email,activationSerial:serial,publishedActivationId:id});
  data.set('activationKeys/'+id,{enabled:active,signedLicense});
  data.set('clients/'+code+'/licenses/'+rev,{signedLicense});
}
async function call(rev,opts={}) {
 const b={code,revision:rev,issuedAt:now};b.signature=await sign(['LEAL-LICENSE-EMAIL-V1',b.code,b.revision,b.issuedAt].join('\n'));
 Object.assign(b,opts.body||{});
 return handlePanelMail(new Request('https://example.invalid/v1/license-mail',{method:'POST',headers:{origin:opts.origin||origin,'content-type':'application/json'},body:JSON.stringify(b)}),deps,{clock:()=>now});
}
await setup('standard',revision);
assert.equal((await call(revision,{body:{signature:b64(new Uint8Array(256))}})).status,403);
assert.equal((await call(revision,{origin:'https://evil.invalid'})).status,403);
assert.equal((await call(revision,{body:{email:'other@example.invalid'}})).status,400);
assert.equal(sends,0);
assert.deepEqual(await (await call(revision)).json(),{sent:true,duplicate:false});
assert.equal(captured.msg.to,email);assert.match(captured.msg.text,/Standard/);assert.match(captured.msg.text,/LEAL-/);
assert.deepEqual(await (await call(revision)).json(),{sent:true,duplicate:true});
assert.equal(sends,1);
await setup('plus',revision+1);
assert.equal((await call(revision)).status,403);
assert.equal((await call(revision+1)).status,200);
assert.match(captured.msg.text,/Plus/);assert.equal(sends,2);
await setup('pro',revision+2);
behavior='retry';assert.equal((await call(revision+2)).status,503);
behavior='ok';assert.equal((await call(revision+2)).status,200);assert.match(captured.msg.text,/Pro/);assert.equal(sends,4);
await setup('pro',revision+3);
behavior='uncertain';assert.equal((await call(revision+3)).status,503);
behavior='ok';assert.equal((await call(revision+3)).status,409);assert.equal(sends,5);
await setup('pro',revision+4,false);assert.equal((await call(revision+4)).status,403);assert.equal(sends,5);
console.log('PASS Standard, Plus, Pro, signature/recipient/origin, stale/retired, duplicate, retry, ambiguity.');
