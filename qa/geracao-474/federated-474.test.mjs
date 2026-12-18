import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFirestoreStorage } from './firestore-adapter.mjs';
import { probe } from './iam-probe.mjs';
import worker from './worker-474-federated.mjs';
const root='https://firestore.googleapis.com/v1/projects/leal-info-pdv-474/databases/(default)/documents/generations/474/';
const artifactBinding={get:async()=>null};
const forbid=()=>{throw Error('unexpected fallback');};
const digest='a'.repeat(64);
test('federated storage queries only fixed project by GET without exposing bearer',async()=>{
 let calls=0;
 const s=makeFirestoreStorage({artifactBinding,fetchImpl:forbid,federatedBinding:{async fetch(url,o){
  calls++;assert.equal(url,root+'sessions474/'+digest);assert.equal(o.method,'GET');assert.equal(o.redirect,'error');assert.equal(o.headers.authorization,undefined);
  return new Response(null,{status:404});
 }}});
 assert.equal(await s.session(digest),null);await assert.rejects(s.session('../37'));assert.equal(calls,1);
});
test('federated storage rejects mixed or malformed credential sources',()=>{
 for(const opts of [{federatedBinding:{},tokenProvider:async()=>''},{federatedBinding:{fetch:forbid},tokenProvider:async()=>''},{federatedBinding:null}])assert.throws(()=>makeFirestoreStorage({...opts,artifactBinding}));
});
test('federated access denied is never a valid session, no fallback',async()=>{
 const s=makeFirestoreStorage({artifactBinding,fetchImpl:forbid,federatedBinding:{fetch:async()=>new Response(null,{status:403})}});
 await assert.rejects(s.session(digest));
});
test('federated IAM probe verifies only expected read permission then missing document',async()=>{
 const calls=[];
 const result=await probe({fetchImpl:forbid,federatedBinding:{async fetch(url,o){
  calls.push(url);assert.equal(o.headers.authorization,undefined);assert.equal(o.redirect,'error');
  if(calls.length===1){assert.equal(o.method,'POST');assert.equal(url,'https://cloudresourcemanager.googleapis.com/v1/projects/leal-info-pdv-474:testIamPermissions');return Response.json({permissions:['datastore.entities.get']});}
  assert.equal(o.method,'GET');assert.equal(url,root+'catalog474/qa-read-probe-do-not-create');return new Response(null,{status:404});
 }}});
 assert.equal(calls.length,2);assert.equal(result.mutationPerformed,false);
});
test('federated IAM denies excess permissions, access error and ambiguous credentials',async()=>{
 for(const r of [Response.json({permissions:['datastore.entities.get','datastore.entities.update']}),new Response(null,{status:403})]){
  let calls=0;await assert.rejects(probe({federatedBinding:{fetch:async()=>{calls++;return r;}}}));assert.equal(calls,1);
 }
 await assert.rejects(probe({accessToken:'fixture-token',federatedBinding:{fetch:forbid}}));
});
test('federated candidate disabled by default and cannot fall back to legacy token binding',async()=>{
 for(const env of [{},{GENERATION:'37',GATEWAY_ENABLED:'true',GCP_474:{fetch:forbid}},{GENERATION:'474',GATEWAY_ENABLED:'true',TOKEN_PROVIDER_474:{fetch:forbid},ARTIFACTS_474:artifactBinding}]){
  const r=await worker.fetch(new Request('https://qa.invalid/474/v1/catalog/PET'),env);assert.equal(r.status,503);
 }
});
