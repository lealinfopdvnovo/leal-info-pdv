import test from 'node:test';import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,constants,createHash} from 'node:crypto';
import {createGateway} from './license-selection-gateway.mjs';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const email='owner@example.test',db=new Map(),sent=[];
const hash=s=>createHash('sha256').update(s).digest('hex');
function add(code,serial,owner=email,plan='pro'){
 const id=hash('LEAL-EMAIL-SERIAL-V1\n'+owner+'\n'+serial),p={ClientCode:code,Active:true,LicensedEmail:owner,ServerSerial:'EMAIL1-'+id,ActivationBinding:'email-serial-v1',Revision:1,Plan:plan,ExpiresUtc:null};
 db.set('clients/'+code,{active:true,plan,email:owner,publishedActivationId:id,lastRevision:1});const payload=Buffer.from(JSON.stringify(p));
 db.set('activationKeys/'+id,{enabled:true,signedLicense:JSON.stringify({Payload:payload.toString('base64'),Signature:sign('sha256',payload,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')})});return id;
}
const a=add('003','LEAL-11111111-22222222-33333333-44444444'),b=add('007','LEAL-11111111-22222222-33333333-55555555'),c=add('010','LEAL-11111111-22222222-33333333-66666666');
const d=add('011','LEAL-11111111-22222222-33333333-77777777','another@example.test');
const gateway=createGateway({read:async p=>db.get(p),findClients:async e=>[...db.entries()].filter(([p,v])=>p.startsWith('clients/')&&v.email===e).map(([p])=>p.slice(8)).slice(0,2),write:async()=>{throw Error('unexpected write')},send:async m=>sent.push(m),publicKey:publicKey.export({type:'spki',format:'pem'})});
test('same email code or serial binding selects exact signed license, never another customer',async()=>{
 assert.equal(await gateway.license(email),null);
 assert.equal((await gateway.licenseFor(email,'003','')).binding,a);assert.equal((await gateway.licenseFor(email,'',b)).clientCode,'007');assert.equal((await gateway.licenseFor(email,'010',c)).clientCode,'010');
 assert.equal(await gateway.licenseFor(email,'010',a),null);assert.equal(await gateway.licenseFor(email,'',d),null);assert.equal(await gateway.licenseFor(email,'011',''),null);
 await gateway.sendCodeFor(email,'1234','a'.repeat(64),'010',c);assert.match(sent[0].text,/PDV 010/);
 await assert.rejects(gateway.sendCodeFor(email,'1234','b'.repeat(64),'010',a));
 db.get('clients/010').active=false;assert.equal(await gateway.licenseFor(email,'010',c),null);db.get('clients/010').active=true;
});
