import {createGateway} from './apk-mail-gateway.mjs';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,constants,createHash} from 'node:crypto';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const email='fixture@example.invalid', serial='LEAL-11111111-22222222-33333333-44444444';
const id=createHash('sha256').update('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial).digest('hex');
function fixture(code='007',plan='pro',mutate=()=>{}){
 const client={active:true,email,plan,publishedActivationId:id,lastRevision:1};
 const terms={ClientCode:code,Active:true,LicensedEmail:email,Plan:plan,Revision:1,ServerSerial:'EMAIL1-'+id,ActivationBinding:'email-serial-v1',ExpiresUtc:null};
 const activation={enabled:true};mutate(client,terms,activation);
 const raw=Buffer.from(JSON.stringify(terms));activation.signedLicense=JSON.stringify({Payload:raw.toString('base64'),Signature:sign('sha256',raw,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')});
 let writes=0;
 const gateway=createGateway({read:async p=>p==='clients/'+code?client:p==='activationKeys/'+id?activation:null,findClients:async()=>['003','007'],write:async()=>writes++,send:async()=>{throw Error('No email allowed')},publicKey:publicKey.export({type:'spki',format:'pem'})});
 return {gateway,writes:()=>writes};
}
for(const code of ['007','009','014','999999'])for(const plan of ['plus','pro']){const f=fixture(code,plan);const r=await f.gateway.hostSession(email,serial,code);assert.equal(r.clientCode,code);assert.equal(r.activationId,id);assert.equal(f.writes(),1);}
for(const code of ['004','006','008']){const f=fixture(code);assert.equal(await f.gateway.hostSession(email,serial,code),null);assert.equal(f.writes(),0);}
for(const mutate of [(c,t)=>c.active=false,(c,t)=>t.Active=false,(c,t)=>t.ClientCode='003',(c,t)=>t.LicensedEmail='other@example.invalid',(c,t)=>t.ServerSerial='EMAIL1-'+'b'.repeat(64),(c,t)=>t.Revision=2,(c,t)=>t.ExpiresUtc='2000-01-01T00:00:00Z',(c,t,a)=>a.enabled=false,(c,t)=>t.Plan='standard']){const f=fixture('007','pro',mutate);assert.equal(await f.gateway.hostSession(email,serial,'007'),null);assert.equal(f.writes(),0);}
for(const [e,s,c] of [['other@example.invalid',serial,'007'],[email,serial.replace('11111111','AAAAAAAA'),'007'],[email,serial,'003']]){const f=fixture();assert.equal(await f.gateway.hostSession(e,s,c),null);assert.equal(f.writes(),0);}
const f=fixture('007','standard');assert.equal(await f.gateway.hostSession(email,serial,'007'),null);
console.log('PASS generic host authorization with duplicate email; Plus/Pro; unknown and retired codes; Standard; wrong serial/email/code; revoked/expired/mismatched signed licenses.');
