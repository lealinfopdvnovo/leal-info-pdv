import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { fingerprint } from './public/activation-model.mjs';
import { changeEmailSerialPlan } from './public/email-serial-plan-change.mjs';

globalThis.crypto ??= webcrypto;
const now = () => 1800000000000;
const email = '007@example.com';
const serial = 'LEAL-01234567-89ABCDEF-01234567-89ABCDEF';
const code = '007';
const id = await fingerprint(email, serial);
const keys = await crypto.subtle.generateKey({name:'RSA-PSS',hash:'SHA-256',modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1])},false,['sign','verify']);
const rsa = {name:'RSA-PSS',saltLength:32};
const sign = bytes => crypto.subtle.sign(rsa,keys.privateKey,bytes);
const verify = (bytes,signature) => crypto.subtle.verify(rsa,keys.publicKey,signature,bytes);

async function fixture(initial, source = 'hotmart') {
  const path = 'clients/' + code, activation = 'activationKeys/' + id, revision = 5;
  const terms = {
    ServerSerial:'EMAIL1-'+id, LicensedEmail:email, ActivationBinding:'email-serial-v1',
    DistributionProfile:'universal-v1', ClientCode:code, Plan:initial, Revision:revision,
    Active:true, ExpiresUtc:null, LicenseId:'preserve-me', ComputerLimit:3, AdditionalTerminals:1
  };
  const bytes = Buffer.from(JSON.stringify(terms));
  const signed = JSON.stringify({Payload:bytes.toString('base64'),Signature:Buffer.from(await sign(bytes)).toString('base64')});
  const store = new Map([
    [path,{code,source,active:true,activationBinding:'email-serial-v1',publishedActivationId:id,
      email,activationSerial:serial,lastRevision:revision,plan:initial}],
    [activation,{enabled:true,signedLicense:signed}],
    [path+'/licenses/'+revision,{revision,signedLicense:signed,terms}]
  ]);
  let operations = 0;
  async function transaction(fn) {
    const queued = [];
    const result = await fn({
      get: async key => {assert.equal(queued.length,0); return store.get(key);},
      set: (key,value,merge) => queued.push([key,value,merge])
    });
    for (const [key,value,merge] of queued) store.set(key,merge ? {...store.get(key),...value} : value);
    operations += queued.length;
    return result;
  }
  const change = (plan, override = {}) => changeEmailSerialPlan({
    code,plan,email,serial,expectedRevision:revision,expectedActivationId:id,timestamp:now,now,
    transaction,sign,verify,...override
  });
  return {change,store,path,activation,terms,writes:()=>operations};
}

for (const [from,to,source] of [['standard','pro','hotmart'],['plus','pro','hotmart'],
  ['standard','plus','manual'],['standard','pro','manual']]) {
  const f = await fixture(from,source);
  const { revision,signedLicense } = await f.change(to);
  const next = f.store.get(f.path);
  assert.equal(f.writes(),3);
  assert.equal(next.publishedActivationId,id);
  assert.equal(next.activationSerial,serial);
  assert.equal(next.email,email);
  assert.equal(next.lastRevision,revision);
  assert.equal(next.source,source);
  const activation = f.store.get(f.activation);
  assert.equal(activation.signedLicense,signedLicense);
  assert.equal(activation.enabled,true);
  const envelope = JSON.parse(signedLicense);
  assert.ok(await verify(Buffer.from(envelope.Payload,'base64'),Buffer.from(envelope.Signature,'base64')));
  assert.deepEqual(JSON.parse(Buffer.from(envelope.Payload,'base64')),{...f.terms,Plan:to,Revision:revision});
  assert.equal(f.store.get(f.path+'/licenses/'+revision).signedLicense,signedLicense);
  assert.equal(f.store.get(f.path+'/licenses/5').terms.Plan,from);
  await assert.rejects(f.change(to),/mudou em outra operação/);
}

for (const [initial,target] of [['pro','plus'],['pro','standard'],['plus','standard'],['pro','pro']]) {
  const f = await fixture(initial);
  await assert.rejects(f.change(target),/superior/);
  assert.equal(f.writes(),0);
}
const f = await fixture('standard');
await assert.rejects(f.change('pro',{serial:'LEAL-01234567-89ABCDEF-01234567-89ABCDEE'}),/mesmos/);
await assert.rejects(f.change('pro',{verify:async()=>false}),/assinatura/);
f.store.get(f.activation).enabled=false;
await assert.rejects(f.change('pro'),/Histórico e ativação/);
assert.equal(f.writes(),0);
console.log('PASS emissão E-mail + serial: revisão assinada, vínculo preservado, rebaixamentos e corrida barrados.');

for(const [from,to] of [['plus','standard'],['pro','standard'],['pro','plus']]){
 const f=await fixture(from);
 const {revision,signedLicense}=await f.change(to,{allowDowngrade:true});
 const terms=JSON.parse(Buffer.from(JSON.parse(signedLicense).Payload,'base64'));
 assert.equal(terms.Plan,to);assert.equal(terms.Revision,revision);
 assert.equal(f.store.get(f.path).activationSerial,serial);
 assert.equal(f.store.get(f.path).publishedActivationId,id);
 assert.equal(f.store.get(f.path).email,email);
 assert.equal(f.writes(),3);
 assert.ok(await verify(Buffer.from(JSON.parse(signedLicense).Payload,'base64'),Buffer.from(JSON.parse(signedLicense).Signature,'base64')));
}
console.log('PASS explicit downgrade: signed Standard revision, same email, serial and activation; original history preserved.');

