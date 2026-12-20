// One-off internal scheduled proof only; no external HTTP route or credential logging.
import { createHash, createPublicKey, timingSafeEqual } from 'node:crypto';
import { makeGateway } from './gateway.mjs';
import { makeKvArtifacts } from './kv-artifacts.mjs';
import { makeFirestoreStorage } from './firestore-adapter.mjs';
import { probe } from './iam-probe.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const unavailable=()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
export async function runProof(env,batch='all'){
 const data=JSON.parse(env.QA_474_PROOF_SECRET);
 if(!Number.isSafeInteger(data.expires)||data.expires<=Date.now()||data.requests?.length!==2||data.requests[0].client!=='900000001'||data.requests[1].client!=='900000002')throw Error('fixture');
 const keys=Object.fromEntries(['licence','PET','GLOBAL','APK'].map(k=>[k,createPublicKey(data.publicKeys[k])]));
 const storage=makeFirestoreStorage({federatedBinding:env.GCP_474,artifactBinding:makeKvArtifacts(env.ARTIFACTS_KV_474)});
 const iam=(batch==='all'||batch==='iam')?await probe({federatedBinding:env.GCP_474}):null;
 const handle=makeGateway({storage,keys,expectedPackage:data.packageName,expectedCert:data.cert});
 const call=(token,action,component,body)=>handle(new Request('https://qa-474.internal/474/v1/'+action+'/'+component,{method:'POST',headers:token?{authorization:'Bearer '+token}:{},body:JSON.stringify(body)}));
 const checks=[];
 async function check(name,r,want,digest){if(r.status!==want)throw Error(name);if(digest&&sha(Buffer.from(await r.arrayBuffer()))!==digest)throw Error(name);checks.push(name);}
 const [a,b]=data.requests;
 if(batch==='all'||batch==='pet-a'){
 await check('no-session',await call(null,'catalog','PET',{core:'10.474',pet:null}),401);
 await check('unknown-session',await call('x'.repeat(43),'catalog','PET',{core:'10.474',pet:null}),401);
 await check('pet-own-'+a.client,await call(a.token,'download','PET',{core:'10.474',pet:null,sha256:a.digest}),200,a.digest);
 await check('pet-cross-a-b',await call(a.token,'download','PET',{core:'10.474',pet:null,sha256:b.digest}),403);
 }
 if(batch==='all'||batch==='pet-b'){
 await check('pet-own-'+b.client,await call(b.token,'download','PET',{core:'10.474',pet:null,sha256:b.digest}),200,b.digest);
 await check('pet-cross-b-a',await call(b.token,'download','PET',{core:'10.474',pet:null,sha256:a.digest}),403);
 }
 if(batch==='all'||batch==='global')for(const c of [a,b])await check('global-'+c.client,await call(c.token,'download','GLOBAL',{core:'10.474',sha256:data.globalDigest}),200,data.globalDigest);
 if(batch==='all'||batch==='apk'){
 await check('apk-plus',await call(a.apkToken,'download','APK',{versionCode:1,sha256:data.apkDigest}),200,data.apkDigest);
 await check('apk-standard-denied',await call(b.apkToken,'download','APK',{versionCode:1,sha256:data.apkDigest}),403);
 await check('apk-desktop-denied',await call(a.token,'download','APK',{versionCode:1,sha256:data.apkDigest}),401);
 }
 return {project:'leal-info-pdv-474',deniedPermissions:iam?.denied??null,checks};
}
export default {
 async fetch(req,env){
  if(!req||env?.GENERATION!=='474'||env?.GATEWAY_ENABLED!=='false'||env?.PROBE_ENABLED!=='false'||env?.QA_474_GATEWAY_PROOF!=='true')return unavailable();
  const u=new URL(req.url),match=u.pathname.match(/^\/474\/qa\/live-proof\/(iam|pet-a|pet-b|global|apk)$/);
  if(!match||u.search||req.method!=='POST')return unavailable();
  try{
   const d=JSON.parse(env.QA_474_PROOF_SECRET),token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
   if(typeof d.challenge!=='string'||d.challenge.length!==43||!token||!timingSafeEqual(Buffer.from(token),Buffer.from(d.challenge))||!Number.isSafeInteger(d.expires)||d.expires<=Date.now())return unavailable();
   const batch=match[1], result=await runProof(env,batch), report={event:'qa-474-gateway-live-pass',batch,...result};
   console.log(JSON.stringify(report));return Response.json(report,{headers:{'cache-control':'no-store'}});
  }catch{console.error(JSON.stringify({event:'qa-474-gateway-live-fail',batch:match[1]}));return unavailable();}
 },
 async scheduled(ev,env){
  const start=Date.parse(env?.QA_474_PROOF_SLOT_UTC||'');
  if(env?.GENERATION!=='474'||env?.GATEWAY_ENABLED!=='false'||env?.PROBE_ENABLED!=='false'||env?.QA_474_GATEWAY_PROOF!=='true'||!Number.isFinite(start)||start%60000!==0||ev.scheduledTime<start||ev.scheduledTime>=start+60000)return;
  try{const result=await runProof(env);console.log(JSON.stringify({event:'qa-474-gateway-live-pass',...result}));}
  catch{console.error(JSON.stringify({event:'qa-474-gateway-live-fail'}));throw Error('474 gateway live proof failed');}
 }
};
