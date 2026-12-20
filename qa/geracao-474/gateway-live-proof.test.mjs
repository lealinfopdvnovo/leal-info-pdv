import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFixtures} from './prepare-gateway-live-fixtures.mjs';
import worker,{runProof} from './gateway-live-proof.mjs';
const root='https://firestore.googleapis.com/v1/projects/leal-info-pdv-474/databases/(default)/documents/';
function environment(){const f=prepareFixtures();let reads=0;const env={GENERATION:'474',GATEWAY_ENABLED:'false',PROBE_ENABLED:'false',QA_474_PROOF_SECRET:JSON.stringify(f.proof),GCP_474:{async fetch(url,opts){reads++;if(url.includes(':testIamPermissions'))return Response.json({permissions:['datastore.entities.get']});assert.ok(url.startsWith(root));assert.equal(opts.method,'GET');const id=url.slice(root.length);return f.docs[id]?Response.json({name:'projects/leal-info-pdv-474/databases/(default)/documents/'+id,fields:f.docs[id]}):new Response(null,{status:404});}},ARTIFACTS_KV_474:{async get(key,opts){reads++;if(!(key in f.kv))return null;return opts.type==='text'?f.kv[key]:new TextEncoder().encode(f.kv[key]).buffer;}}};return {f,env,reads:()=>reads};}
test('proof covers actual synthetic document format and both businesses via mock bindings',async()=>{const x=environment();const r=await runProof(x.env);assert.equal(r.checks.length,11);assert.equal(r.deniedPermissions,9);assert.ok(x.reads()<=50);});
test('wrong fixture content fails proof',async()=>{const x=environment();const k=Object.keys(x.f.kv).find(k=>k.includes('PET-900000001')&&k.includes('/part/'));x.f.kv[k]='wrong';await assert.rejects(runProof(x.env));});
test('proof route unavailable and scheduler ignores wrong generation/slot',async()=>{const x=environment();assert.equal(worker.fetch().status,503);await worker.scheduled({scheduledTime:Date.now()},x.env);assert.equal(x.reads(),0);});
