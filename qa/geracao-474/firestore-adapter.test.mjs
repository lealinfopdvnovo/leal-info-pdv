import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { makeFirestoreStorage } from './firestore-adapter.mjs';
import { makeGateway } from './gateway.mjs';
import worker from './worker-474.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const root='projects/leal-info-pdv-474/databases/(default)/documents/generations/474/';
const now=1700000000000, expires=now+60000;
const token='synthetic-'+ 'a'.repeat(48), serialHash=hash('serial-fixture');
const client='015', activation='synthetic-activation-015';
const scope={client,activation}, petKey='PET-015-'+hash(activation);
const bytes=Buffer.from('artifact QA only'),digest=hash(bytes);
const keys=Object.fromEntries(['licence','GLOBAL','PET','APK'].map(k=>[k,generateKeyPairSync('ec',{namedCurve:'prime256v1'})]));
const pubs=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,v.publicKey]));
function seal(k,v){const b=Buffer.from(JSON.stringify(v));return {payload:b.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:'+k+'\0'),b]),keys[k].privateKey).toString('base64')};}
const fields=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]));
const doc=(p,o)=>({name:root+p,fields:fields({generation:'474',...o})});
function setup(){
 const l={generation:'474',profile:'universal-474-v1',active:true,binding:'email-serial-v1',client,activation,serialHash,plan:'plus',expires};
 const p={generation:'474',component:'PET',client,activation,version:'1.0',minCore:'10.474',maxCoreExclusive:'10.475',sha256:digest,expires};
 const docs={
  ['sessions474/'+hash(token)]:doc('sessions474/'+hash(token),{client,activation,serialHash,role:'desktop',revoked:false,expires}),
  ['licences474/'+hash(activation)]:doc('licences474/'+hash(activation),{active:true,activation,...seal('licence',l)}),
  ['catalog474/'+petKey]:doc('catalog474/'+petKey,{component:'PET',client,activation,published:true,version:'1.0',...seal('PET',p)})
 };
 const trace=[];const artifacts=[];
 const storage=makeFirestoreStorage({tokenProvider:async()=> 'fixture-oauth',fetchImpl:async(url,opts)=>{
  trace.push({url,method:opts.method,redirect:opts.redirect,auth:opts.headers.authorization});
  const prefix='https://firestore.googleapis.com/v1/'+root;
  assert.ok(url.startsWith(prefix));let d=docs[url.slice(prefix.length)];
  if(typeof d==='number')return new Response(null,{status:d});
  return d?Response.json(d):new Response(null,{status:404});
 },artifactBinding:{get:async key=>{artifacts.push(key);return {key,size:bytes.length,arrayBuffer:async()=>bytes};}}});
 const gateway=makeGateway({storage,keys:pubs,expectedPackage:'br.example.qa474',expectedCert:'a'.repeat(64),clock:()=>now});
 const request=(action='catalog',component='PET',b={core:'10.474',pet:null})=>gateway(new Request('https://qa.invalid/474/v1/'+action+'/'+component,{method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(b)}));
 return {docs,trace,artifacts,storage,request};
}
test('signed PET through gateway + actual REST adapter with fake transport',async()=>{const x=setup();let r=await x.request();assert.equal(r.status,200);assert.equal((await r.json()).available,true);assert.equal(x.trace.length,3);assert.ok(x.trace.every(t=>t.method==='GET'&&t.redirect==='error'&&t.auth==='Bearer fixture-oauth'));assert.ok(x.trace.at(-1).url.endsWith(petKey));});
test('artifact restricted to same client, activation and content hash',async()=>{const x=setup(),r=await x.request('download','PET',{core:'10.474',pet:null,sha256:digest});assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);assert.deepEqual(x.artifacts,['474/'+petKey+'/'+digest]);});
test('other client or code path injection blocked before external request',async()=>{const x=setup();await assert.rejects(x.storage.catalog('PET',{client:'014',activation},{core:'10.474',pet:null}));await assert.rejects(x.storage.catalog('PET',{client:'015/../016',activation},{core:'10.474',pet:null}));await assert.rejects(x.storage.session('../other'));assert.equal(x.trace.length,0);});
test('another activation yields separate document and no fallback',async()=>{const x=setup();const r=await x.storage.catalog('PET',{client:'016',activation:'synthetic-activation-016'},{core:'10.474',pet:null});assert.equal(r,null);assert.equal(x.trace.length,1);assert.match(x.trace[0].url,/PET-016-/);});
test('Firestore response from wrong project or generation is denied',async()=>{const x=setup();const d=x.docs['sessions474/'+hash(token)];d.name=d.name.replace('leal-info-pdv-474','legacy');assert.equal((await x.request()).status,403);d.name=d.name.replace('legacy','leal-info-pdv-474');d.fields.generation={stringValue:'37'};assert.equal((await x.request()).status,403);});
test('unpublished or installed equal catalog no offer',async()=>{const x=setup();let p=x.docs['catalog474/'+petKey];p.fields.published={booleanValue:false};assert.deepEqual(await (await x.request()).json(),{available:false});p.fields.published={booleanValue:true};assert.deepEqual(await (await x.request('catalog','PET',{core:'10.474',pet:'1.0'})).json(),{available:false});});
test('unknown GLOBAL and PET absence independent',async()=>{const x=setup();delete x.docs['catalog474/'+petKey];assert.deepEqual(await (await x.request()).json(),{available:false});assert.deepEqual(await (await x.request('catalog','GLOBAL',{core:'10.474'})).json(),{available:false});});
test('backend failure cannot become valid session or offer',async()=>{const x=setup();x.docs['sessions474/'+hash(token)]=503;assert.equal((await x.request()).status,403);});
test('licence inactive rejected even with existing session',async()=>{const x=setup();x.docs['licences474/'+hash(activation)].fields.active={booleanValue:false};assert.equal((await x.request()).status,403);});
test('blob incorrect metadata or bytes denied',async()=>{const binding={get:async(key)=>({key,size:bytes.length,arrayBuffer:async()=>Buffer.alloc(bytes.length)})};const s=makeFirestoreStorage({tokenProvider:async()=>'',artifactBinding:binding});await assert.rejects(s.blob('PET',scope,digest));});
test('cloud entrypoint is disabled by default, wrong generation, missing bindings',async()=>{const r=new Request('https://qa.invalid/474/v1/catalog/PET');for(const env of [{},{GENERATION:'37',GATEWAY_ENABLED:'true'},{GENERATION:'474',GATEWAY_ENABLED:'true'}])assert.equal((await worker.fetch(r,env)).status,503);});
