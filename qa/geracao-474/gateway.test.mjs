import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { makeGateway } from './gateway.mjs';
const now=1700000000000, expires=now+60000;
const pairs=Object.fromEntries(['licence','PET','GLOBAL','APK','old'].map(k=>[k,generateKeyPairSync('ec',{namedCurve:'prime256v1'})]));
const keys=Object.fromEntries(Object.entries(pairs).map(([k,v])=>[k,v.publicKey]));
const sha=b=>createHash('sha256').update(b).digest('hex');
const seal=(k,v,key=k)=>{const bytes=Buffer.from(JSON.stringify(v));return {payload:bytes.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:'+k+'\0'),bytes]),pairs[key].privateKey).toString('base64')}};
const codeList=['015','016','017']; const cert='a'.repeat(64), pkg='br.example.qa474';
const token=(c,role)=>sha(c+role);
const bytes=Buffer.from('synthetic-payload'); const digest=sha(bytes);
function setup(){
 const licenses={}, sessions={}, catalogs={}, calls=[];
 for(const client of codeList){
  const activation='synthetic-activation-'+client;
  const l={generation:'474',profile:'universal-474-v1',active:true,binding:'email-serial-v1',client,activation,serialHash:sha(client),plan:'plus',expires};
  licenses[activation]=seal('licence',l);
  for(const role of ['desktop','apk'])sessions[sha(token(client,role))]={generation:'474',revoked:false,expires,client,activation,serialHash:l.serialHash,role};
  catalogs['PET:'+client]=seal('PET',{generation:'474',component:'PET',client,activation,version:'1.0',minCore:'10.474',maxCoreExclusive:'10.475',sha256:digest,expires});
 }
 catalogs.APK=seal('APK',{generation:'474',component:'APK',package:pkg,certSha256:cert,versionCode:38,expires,sha256:digest});
 const storage={session:async t=>sessions[t],activeLicence:async a=>licenses[a],catalog:async(c,s,v)=>{
  calls.push([c,s]);const o=catalogs[c==='PET'?'PET:'+s.client:c];
  if(!o)return null;const m=JSON.parse(Buffer.from(o.payload,'base64'));
  if(c==='PET'&&v.pet===m.version||c==='APK'&&v.versionCode===m.versionCode||c==='GLOBAL'&&v.core===m.version)return null;
  return o;
 },blob:async()=>bytes};
 const handle=makeGateway({storage,keys,expectedPackage:pkg,expectedCert:cert,clock:()=>now});
 async function req(c='015',component='PET',body={core:'10.474',pet:null},action='catalog',role='desktop',path='/474/v1/'+action+'/'+component){
  return handle(new Request('https://qa.invalid'+path,{method:'POST',headers:{authorization:'Bearer '+token(c,role)},body:JSON.stringify(body)}));
 }
 return {req,licenses,sessions,catalogs,calls,storage};
}
test('015, 016 and 017 synthetic first PET isolated',async()=>{const x=setup();for(const c of codeList){let r=await x.req(c);assert.equal(r.status,200);assert.equal((await r.json()).available,true);assert.equal(x.calls.at(-1)[1].client,c)}});
test('caller cannot select another client',async()=>{const x=setup();assert.equal((await x.req('015','PET',{core:'10.474',pet:null,client:'017'})).status,403);assert.equal(x.calls.length,0)});
test('wrong owner offer denied even if storage returns it',async()=>{const x=setup();x.catalogs['PET:015']=x.catalogs['PET:017'];assert.equal((await x.req()).status,403)});
test('reserved code without signed activation denied',async()=>{const x=setup();delete x.licenses['synthetic-activation-016'];assert.equal((await x.req('016')).status,403)});
test('expired or revoked session denied',async()=>{const x=setup();let s=x.sessions[sha(token('015','desktop'))];s.revoked=true;assert.equal((await x.req()).status,401);s.revoked=false;s.expires=now;assert.equal((await x.req()).status,401)});
test('old generation and mismatched serial denied',async()=>{const x=setup();let s=x.sessions[sha(token('015','desktop'))];s.generation='37';assert.equal((await x.req()).status,401);s.generation='474';s.serialHash=sha('016');assert.equal((await x.req()).status,403)});
test('no GLOBAL or PET offer is normal, no manifest dependency',async()=>{const x=setup();delete x.catalogs['PET:015'];for(const [component,body] of [['GLOBAL',{core:'10.474'}],['PET',{core:'10.474',pet:null}]]){let r=await x.req('015',component,body);assert.equal(r.status,200);assert.deepEqual(await r.json(),{available:false})}});
test('same PET version returns no offer',async()=>{const x=setup();let r=await x.req('015','PET',{core:'10.474',pet:'1.0'});assert.deepEqual(await r.json(),{available:false})});
test('download rechecks scope and SHA; tamper rejected',async()=>{const x=setup();const b={core:'10.474',pet:null,sha256:digest};let r=await x.req('015','PET',b,'download');assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);x.storage.blob=async()=>Buffer.from('tamper');assert.equal((await x.req('015','PET',b,'download')).status,403);assert.equal((await x.req('015','PET',{...b,sha256:sha('other')},'download')).status,403)});
test('APK channel works independently of desktop and verifies role',async()=>{const x=setup();assert.equal((await x.req('015','APK',{versionCode:37},'catalog','apk')).status,200);assert.equal((await x.req('015','APK',{versionCode:37})).status,401);assert.equal((await x.req('015','PET',{core:'10.474',pet:null},'catalog','apk')).status,401)});
test('APK signed offer wrong package denied',async()=>{const x=setup();x.catalogs.APK=seal('APK',{generation:'474',component:'APK',package:'bad',certSha256:cert,versionCode:38,expires,sha256:digest});assert.equal((await x.req('015','APK',{versionCode:37},'catalog','apk')).status,403)});
test('legacy routes and old core denied',async()=>{const x=setup();assert.equal((await x.req('015','PET',{core:'10.474',pet:null},'catalog','desktop','/clients/015')).status,404);assert.equal((await x.req('015','PET',{core:'10.470',pet:null})).status,403)});
test('standard cannot access APK when license forbids it',async()=>{const x=setup(),a='synthetic-activation-015';let l=JSON.parse(Buffer.from(x.licenses[a].payload,'base64'));x.licenses[a]=seal('licence',{...l,plan:'standard'});assert.equal((await x.req('015','APK',{versionCode:37},'catalog','apk')).status,403);assert.equal((await x.req()).status,200)});
