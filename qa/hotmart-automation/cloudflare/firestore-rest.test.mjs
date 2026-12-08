import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {RestFirestore,FieldValue,encode,decode,tokenProvider} from './firestore-rest.mjs';

test('codec preserves license terms including null, nested maps and integers',()=>{
  const v={active:true,terms:{ExpiresUtc:null,Revision:1796600000000,ClientCode:'006'},a:[1,'x',false]};
  assert.deepEqual(decode(encode(v)),v);
  assert.throws(()=>encode(undefined));assert.throws(()=>encode(Infinity));
});
test('arbitrary projects, credential identities and non-loopback endpoints refused',()=>{
  assert.throws(()=>new RestFirestore({project:'other'}));
  assert.throws(()=>new RestFirestore({apiOrigin:'https://evil.example.invalid'}));
  assert.throws(()=>tokenProvider(JSON.stringify({project_id:'novo-91da7436',client_email:'firebase-adminsdk@example.invalid'})));
});
test('REST transaction retry discards writes and uses new transaction after conflict',async()=>{
  let starts=0,commits=0,rollbacks=0;const seen=[];
  const db=new RestFirestore({token:async()=>'synthetic',sleep:async()=>{},fetcher:async(url,options)=>{
    const body=options.body&&JSON.parse(options.body);seen.push({url,body});
    if(url.endsWith(':beginTransaction'))return Response.json({transaction:'T'+(++starts)});
    if(url.endsWith(':batchGet'))return Response.json([{missing:body.documents[0]}]);
    if(url.endsWith(':rollback')){rollbacks++;return Response.json({});}
    if(url.endsWith(':commit')){commits++;return commits===1?new Response('',{status:409}):Response.json({});}
    throw Error('unexpected_url');
  }});
  let callbacks=0;
  await db.runTransaction(async tx=>{callbacks++;assert.equal((await tx.get(db.doc('hotmartOrders/id'))).exists,false);tx.create(db.doc('hotmartOrders/id'),{status:'queued',createdAt:FieldValue.serverTimestamp()});});
  assert.equal(callbacks,2);assert.equal(starts,2);assert.equal(rollbacks,1);
  const writes=seen.filter(x=>x.url.endsWith(':commit')).map(x=>x.body);
  assert.equal(writes[0].transaction,'T1');assert.equal(writes[1].transaction,'T2');
  assert.deepEqual(writes[1].writes[0].currentDocument,{exists:false});
  assert.deepEqual(writes[1].writes[0].updateTransforms,[{fieldPath:'createdAt',setToServerValue:'REQUEST_TIME'}]);
});
test('read after writes is refused and rollback attempted',async()=>{
  let rollback=false;
  const db=new RestFirestore({token:async()=>'synthetic',fetcher:async(url)=>{if(url.endsWith(':rollback'))rollback=true;return Response.json({transaction:'T'});}});
  await assert.rejects(db.runTransaction(async tx=>{tx.update(db.doc('hotmartOrders/id'),{status:'queued'});await tx.get(db.doc('hotmartOrders/id'));}),/read_after_write/);
  assert(rollback);
});
test('commit transport uncertainty is never retried automatically',async()=>{
  let begins=0;
  const db=new RestFirestore({token:async()=>'synthetic',fetcher:async(url)=>{if(url.endsWith(':beginTransaction')){begins++;return Response.json({transaction:'T'});}if(url.endsWith(':commit'))throw Error('transport_uncertain');return Response.json({});}});
  await assert.rejects(db.runTransaction(async tx=>tx.update(db.doc('hotmartOrders/id'),{status:'dispatching'})),/firestore_transport_commit/);
  assert.equal(begins,1);
});
test('provisioned Hotmart identity signs scoped JWT and reuses the token without accepting other identities',async()=>{
  const pair=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
  const credential={project_id:'novo-91da7436',client_email:'hotmart-delivery-37@novo-91da7436.iam.gserviceaccount.com',private_key:pair.privateKey};
  for(const client_email of ['hotmart-delivery37@novo-91da7436.iam.gserviceaccount.com','firebase-adminsdk@novo-91da7436.iam.gserviceaccount.com']){
    assert.throws(()=>tokenProvider(JSON.stringify({...credential,client_email})),/restricted_identity_required/);
  }
  assert.throws(()=>tokenProvider(JSON.stringify({...credential,project_id:'other'})),/restricted_identity_required/);
  let calls=0;
  const token=tokenProvider(JSON.stringify(credential),async(url,options)=>{
    calls++;
    assert.equal(url,'https://oauth2.googleapis.com/token');
    assert.equal(options.body.get('grant_type'),'urn:ietf:params:oauth:grant-type:jwt-bearer');
    const [header,payload,signature]=options.body.get('assertion').split('.');
    assert(verify('RSA-SHA256',Buffer.from(header+'.'+payload),pair.publicKey,Buffer.from(signature,'base64url')));
    const claims=JSON.parse(Buffer.from(payload,'base64url'));
    assert.equal(claims.iss,credential.client_email);
    assert.equal(claims.scope,'https://www.googleapis.com/auth/datastore');
    assert.equal(claims.aud,'https://oauth2.googleapis.com/token');
    return Response.json({access_token:'synthetic-token',expires_in:3600});
  });
  assert.equal(await token(),'synthetic-token');
  assert.equal(await token(),'synthetic-token');
  assert.equal(calls,1);
});

test('REST preserves credential failure before any Firestore request',async()=>{
  const db=new RestFirestore({
    token:async()=>{throw Error('datastore_authorization_failed');},
    fetcher:async()=>assert.fail('Firestore request must not be sent'),
  });
  await assert.rejects(db.doc('system/counter').get(),{message:'datastore_authorization_failed'});
});
