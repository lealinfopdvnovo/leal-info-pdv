import test from 'node:test';import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,constants} from 'node:crypto';
import {createGateway} from './mail-gateway.mjs';import {sha} from './core.mjs';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const pem=publicKey.export({type:'spki',format:'pem'});
async function fixture(codes=['003','007','010'],plan='pro'){
 const docs={},sent=[],email='shared@example.com',serials={};
 for(const code of codes){
  const serial='LEAL-'+code.padStart(8,'0')+'-11111111-22222222-33333333';serials[code]=serial;
  const binding=await sha('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial);
  docs['clients/'+code]={email,active:true,plan,publishedActivationId:binding,lastRevision:1};
  const terms={ClientCode:code,Active:true,LicensedEmail:email,ServerSerial:'EMAIL1-'+binding,ActivationBinding:'email-serial-v1',Revision:1,Plan:plan,ExpiresUtc:null};
  const payload=Buffer.from(JSON.stringify(terms));
  docs['activationKeys/'+binding]={enabled:true,signedLicense:JSON.stringify({Payload:payload.toString('base64'),Signature:sign('sha256',payload,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')})};
 }
 const gateway=createGateway({read:async p=>docs[p],findClients:async value=>value===email?codes:[],write:async(p,v)=>{docs[p]=v;},publicKey:pem,send:async(m,options)=>{assert.match(options.idempotencyKey,/^leal-license-[a-f0-9]{64}$/);sent.push(m);}});
 return {docs,sent,email,serials,gateway};
}
test('shared email can receive code without selecting any of its companies',async()=>{
 const f=await fixture();assert.deepEqual(await f.gateway.mailbox(f.email),{email:f.email});
 await f.gateway.sendMailboxCode(f.email,'0123','a'.repeat(64));assert.equal(f.sent.length,1);
 assert.equal(await f.gateway.license(f.email),null,'legacy endpoint remains conservative');
});
test('host authorization stays bound to signed code and serial, never first email match',async()=>{
 const f=await fixture();
 for(const code of ['007','010']){
  const s=await f.gateway.hostSession(f.email,f.serials[code],code);assert.equal(s.clientCode,code);
  const host=await f.gateway.phoneHost('Bearer '+s.token);assert.equal(host.clientCode,code);assert.equal(host.email,f.email);
 }
 assert.equal(await f.gateway.hostSession(f.email,f.serials['007'],'010'),null);
});
test('mailbox login does not choose a plan but Standard never authorizes the PDV host',async()=>{
 const f=await fixture(['015'],'standard');assert.ok(await f.gateway.mailbox(f.email));
 assert.equal(await f.gateway.hostSession(f.email,f.serials['015'],'015'),null);
});
test('retired, inactive, revoked and tampered licenses cannot authorize mailbox or host',async()=>{
 for(const code of ['004','006','008']){
  const f=await fixture([code]);assert.equal(await f.gateway.mailbox(f.email),null);
  assert.equal(await f.gateway.hostSession(f.email,f.serials[code],code),null);
 }
 for(const mutation of [
  f=>{f.docs['clients/015'].active=false;},
  f=>{f.docs['activationKeys/'+f.docs['clients/015'].publishedActivationId].enabled=false;},
  f=>{f.docs['clients/015'].lastRevision=2;},
  f=>{const a=f.docs['activationKeys/'+f.docs['clients/015'].publishedActivationId];const e=JSON.parse(a.signedLicense);e.Payload=Buffer.from('{}').toString('base64');a.signedLicense=JSON.stringify(e);}
 ]){const f=await fixture(['015']);mutation(f);assert.equal(await f.gateway.mailbox(f.email),null);await assert.rejects(f.gateway.sendMailboxCode(f.email,'0123','a'.repeat(64)));}
});
