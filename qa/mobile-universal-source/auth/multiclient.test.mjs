import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync,sign,constants,createHash} from 'node:crypto';
import {createGateway} from './mail-gateway.mjs';import {Accounts} from './core.mjs';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const pem=publicKey.export({type:'spki',format:'pem'}),digest=s=>createHash('sha256').update(s).digest('hex');
function setup(){let now=Date.now();const db=new Map(),sent=[],terms=new Map();
 function add(code,email,plan='plus'){
  const serial='LEAL-11111111-22222222-33333333-44444444',id=digest('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial);
  const t={ClientCode:code,Active:true,LicensedEmail:email,ServerSerial:'EMAIL1-'+id,ActivationBinding:'email-serial-v1',Revision:1,Plan:plan,ExpiresUtc:null};terms.set(code,t);
  db.set('clients/'+code,{active:true,plan,email,publishedActivationId:id,lastRevision:1});
  const payload=Buffer.from(JSON.stringify(t));db.set('activationKeys/'+id,{enabled:true,signedLicense:JSON.stringify({Payload:payload.toString('base64'),Signature:sign('sha256',payload,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')})});return {serial,id};
 }
 const gateway=createGateway({read:async p=>db.get(p),findClients:async email=>[...db.entries()].filter(([p,v])=>p.startsWith('clients/')&&v.email===email).map(([p])=>p.slice(8)).slice(0,2),write:async(p,v)=>db.set(p,v),send:async m=>sent.push(m),publicKey:pem,clock:()=>now});
 return {gateway,db,sent,add,advance:n=>now+=n};
}
test('independent Plus customers and Pro accepted; Standard and unknown denied',async()=>{const f=setup();for(const c of ['006','008','009']){f.add(c,c+'@example.com');assert.equal((await f.gateway.license(c+'@example.com')).clientCode,c);}f.add('010','pro@example.com','pro');assert.equal((await f.gateway.license('pro@example.com')).clientCode,'010');f.add('011','standard@example.com','standard');assert.equal(await f.gateway.license('standard@example.com'),null);assert.equal(await f.gateway.license('unknown@example.com'),null);});
test('same email on two clients is denied instead of guessing a store',async()=>{const f=setup();f.add('008','same@example.com');f.add('009','same@example.com');assert.equal(await f.gateway.license('same@example.com'),null);});
test('host credentials bound to client, activation, revision, expiry and active plan',async()=>{const f=setup(),a=f.add('008','a@example.com');f.add('009','b@example.com');assert.equal(await f.gateway.hostSession('a@example.com',a.serial,'009'),null);assert.equal(await f.gateway.hostSession('a@example.com',a.serial.replace('11111111','AAAAAAAA'),'008'),null);const s=await f.gateway.hostSession('a@example.com',a.serial,'008');assert.equal((await f.gateway.authorizeHost('Bearer '+s.token)).clientCode,'008');assert.equal(await f.gateway.authorizeHost('Bearer '+s.token.replace('008.','009.')),null);f.db.get('clients/008').active=false;assert.equal(await f.gateway.authorizeHost('Bearer '+s.token),null);f.db.get('clients/008').active=true;f.db.get('clients/008').lastRevision=2;assert.equal(await f.gateway.authorizeHost('Bearer '+s.token),null);f.db.get('clients/008').lastRevision=1;f.advance(300001);assert.equal(await f.gateway.authorizeHost('Bearer '+s.token),null);});
test('password creation, login and reset are independent between customer emails',async()=>{const f=setup();f.add('008','a@example.com');f.add('009','b@example.com');const accounts=new Map();function account(email){if(!accounts.has(email)){let s={};accounts.set(email,new Accounts({read:async()=>s,change:async fn=>fn(s)},f.gateway));}return accounts.get(email);}async function call(email,action,b){return account(email).handle(action,{email,...b});}const tokens=[];for(const email of ['a@example.com','b@example.com']){const c=await call(email,'start',{mode:'create'}),code=f.sent.at(-1).text.match(/código é (\d{4})/)[1];const {grant}=await call(email,'verify',{challenge:c.challenge,code});await call(email,'password',{grant,password:'123456',confirm:'123456'});tokens.push(await call(email,'login',{password:'123456'}));}assert.equal(tokens[0].clientCode,'008');assert.equal(tokens[1].clientCode,'009');await assert.rejects(call('b@example.com','session',{token:tokens[0].token}),/session_expired/);assert.equal((await call('a@example.com','session',{token:tokens[0].token})).ok,true);});

// Desktop activation identifies the store even when its owner has two licenses.
test('host session uses the signed client identity when owner email is shared',async()=>{
 const f=setup();
 const first=f.add('003','owner@example.com','pro');
 f.add('007','owner@example.com','pro');
 // Keep separate activations by assigning the second license its own serial.
 const secondSerial='LEAL-AAAAAAAA-BBBBBBBB-CCCCCCCC-DDDDDDDD';
 const secondId=digest('LEAL-EMAIL-SERIAL-V1\nowner@example.com\n'+secondSerial);
 const t={ClientCode:'007',Active:true,LicensedEmail:'owner@example.com',ServerSerial:'EMAIL1-'+secondId,ActivationBinding:'email-serial-v1',Revision:1,Plan:'pro',ExpiresUtc:null};
 const payload=Buffer.from(JSON.stringify(t));
 f.db.get('clients/007').publishedActivationId=secondId;
 f.db.set('activationKeys/'+secondId,{enabled:true,signedLicense:JSON.stringify({Payload:payload.toString('base64'),Signature:sign('sha256',payload,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')})});
 // Recreate the first signed activation after the fixture used a common serial.
 const a={...t,ClientCode:'003',ServerSerial:'EMAIL1-'+first.id};
 const bytes=Buffer.from(JSON.stringify(a));
 f.db.set('activationKeys/'+first.id,{enabled:true,signedLicense:JSON.stringify({Payload:bytes.toString('base64'),Signature:sign('sha256',bytes,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')})});
 assert.equal((await f.gateway.hostSession('owner@example.com',first.serial,'003')).clientCode,'003');
 assert.equal((await f.gateway.hostSession('owner@example.com',secondSerial,'007')).clientCode,'007');
 assert.equal(await f.gateway.hostSession('owner@example.com',first.serial,'007'),null);
 assert.equal(await f.gateway.hostSession('other@example.com',secondSerial,'007'),null);
 assert.equal(await f.gateway.license('owner@example.com'),null);
});
