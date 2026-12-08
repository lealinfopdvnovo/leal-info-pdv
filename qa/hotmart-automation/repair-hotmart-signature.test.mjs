import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign,verify,constants} from 'node:crypto';
import test from 'node:test';
import {repair} from './repair-hotmart-signature.mjs';

test('repair updates all copies once without changing payload, order state or serial',async()=>{
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const publicPem=publicKey.export({format:'pem',type:'spki'});
  const hash=value=>createHash('sha256').update(value).digest('hex');
  const transaction='HP0375729908',productId='9163231',email='buyer@example.invalid';
  const serial='LEAL-11223344-55667788-99AABBCC-DDEEFF00';
  const fingerprint=hash(`LEAL-EMAIL-SERIAL-V1\n${email}\n${serial}`);
  const terms={ServerSerial:'EMAIL1-'+fingerprint,LicensedEmail:email,ActivationBinding:'email-serial-v1',ClientCode:'111',Revision:123};
  const payload=Buffer.from(JSON.stringify(terms));
  const signedLicense=JSON.stringify({Payload:payload.toString('base64'),
    Signature:sign('sha256',payload,{key:privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64')});
  const orderRef='hotmartOrders/'+hash(`hotmart:${productId}:${transaction}`);
  const activationRef='activationKeys/'+fingerprint;
  const historyRef='clients/111/licenses/123';
  const order={transaction,productId,email,serial,fingerprint,clientCode:'111',terms,signedLicense,status:'delivered'};
  const rows=new Map([[orderRef,order],[activationRef,{signedLicense,enabled:true}],[historyRef,{signedLicense,terms}]]);
  let writes=0;
  const db={doc:path=>path,runTransaction:fn=>fn({
    get:async ref=>({data:()=>rows.get(ref)}),
    update:(ref,patch)=>{writes++;rows.set(ref,{...rows.get(ref),...patch});},
  })};
  assert.equal(await repair(db,privateKey,publicPem),'repaired');
  const updated=rows.get(orderRef).signedLicense;
  const envelope=JSON.parse(updated);
  assert.equal(envelope.Payload,JSON.parse(signedLicense).Payload);
  assert.equal(verify('sha256',payload,{key:publicKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32},
    Buffer.from(envelope.Signature,'base64')),true);
  assert.deepEqual(rows.get(orderRef),{...order,signedLicense:updated});
  assert.deepEqual(rows.get(activationRef),{enabled:true,signedLicense:updated});
  assert.deepEqual(rows.get(historyRef),{terms,signedLicense:updated});
  assert.equal(await repair(db,privateKey,publicPem),'already_pss');
  assert.equal(writes,3);
});
