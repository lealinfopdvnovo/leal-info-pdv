import {createHash,createPublicKey,timingSafeEqual} from 'node:crypto';
import {makeFeatureHttp} from './features/feature-http.mjs';
import {makeFirestoreFeatureAuth,makeFirestoreFeatureStore} from './features/firestore-features.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOC='projects/leal-info-pdv-474/databases/(default)/documents/';
const BASE='https://firestore.googleapis.com/v1/';
const FCM='https://fcm.googleapis.com/v1/projects/leal-info-pdv-474/messages:send';
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===43&&b.length===43&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const unavailable=()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
const reply=x=>Response.json(x,{headers:{'cache-control':'no-store'}});
const str=(j,k)=>j.fields?.[k]?.stringValue;
const bool=(j,k)=>j.fields?.[k]?.booleanValue;
const num=(j,k)=>Number(j.fields?.[k]?.integerValue);
const fs=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
const log=(event,x={})=>console.info(JSON.stringify({event,...x}));
const safeCode=async r=>{try{const j=await r.json();return ['UNAUTHENTICATED','PERMISSION_DENIED','INVALID_ARGUMENT','UNREGISTERED','SENDER_ID_MISMATCH','QUOTA_EXCEEDED','NOT_FOUND','INTERNAL','UNAVAILABLE','FAILED_PRECONDITION'].includes(j?.error?.status)?j.error.status:'unknown';}catch{return 'unknown';}};
const stop=()=>{throw Error('denied');};
const apkPaths=new Set(['/474/v1/features/apk/session','/474/v1/features/apk/alerts/list','/474/v1/features/apk/alerts/ack']);
export default {async fetch(req,env){
 let phase='entry';
 try{
 if(env.GENERATION!=='474'||env.GATEWAY_ENABLED!=='false'||env.PROBE_ENABLED!=='false'||env.QA474_FCM_RECOVERY!=='true'||!env.GCP_474?.fetch||!env.FCM_474?.fetch)return unavailable();
 const d=JSON.parse(env.QA474_FCM_RECOVERY_SECRET),url=new URL(req.url),token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(req.method!=='POST'||url.search||!Number.isSafeInteger(d.expires)||d.expires<=Date.now()||d.expires>Date.now()+30*60000||d.client!=='900000474'||!([d.company,d.activation,d.ownerUser,d.terminalId].every(x=>/^QA474_[A-Za-z0-9_-]{43}$/.test(x))))return unavailable();
 const root='generations/474/commerce474/'+sha(JSON.stringify([d.company,d.activation]));
 const fixed=j=>str(j,'generation')==='474'&&str(j,'company')===d.company&&str(j,'activation')===d.activation;
 const get=async p=>{const r=await env.GCP_474.fetch(BASE+DOC+p,{method:'GET',redirect:'error'});if(!r.ok){log('qa474_fcm_recovery_read_failed',{phase,status:r.status});stop();}const j=await r.json();if(j.name!==DOC+p||!j.updateTime)stop();return j;};
 const one=async p=>{const r=await env.GCP_474.fetch(BASE+DOC+p+'?pageSize=2',{method:'GET',redirect:'error'});if(!r.ok)stop();const j=await r.json();if(j.nextPageToken||j.documents?.length!==1||!j.documents[0].name.startsWith(DOC+p+'/'))stop();return j.documents[0];};
 const commit=async writes=>{const r=await env.GCP_474.fetch(BASE+DOC.slice(0,-1)+':commit',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({writes})});if(!r.ok){log('qa474_fcm_recovery_commit_failed',{phase,status:r.status,code:await safeCode(r)});stop();}if((await r.json()).writeResults?.length!==writes.length)stop();};
 const upd=(doc,fields)=>({update:{name:doc.name,fields},currentDocument:{updateTime:doc.updateTime}});
 const exactSession=async(role,h)=>{const j=await get('generations/474/sessions474/'+h);if(!fixed(j)||str(j,'client')!==d.client||str(j,'serialHash')!==d.serialHash||str(j,'user')!==d.ownerUser||str(j,'role')!==role||str(j,'actorRole')!=='owner'||bool(j,'revoked')!==false||(role==='desktop'&&str(j,'terminalId')!==d.terminalId))stop();return j;};
 const pending=async()=>{
 phase='original_close';
 const e=await one(root+'/closures'),closureId=str(e,'closureId');
 if(!fixed(e)||!/^[A-Za-z0-9_-]{16,128}$/.test(closureId)||e.name!==DOC+root+'/closures/'+sha(closureId)||str(e,'owner')!==d.ownerUser||num(e,'cents')!==5000)stop();
 phase='original_claim';
 const c=await one(root+'/pushClaims');
 if(!fixed(c)||c.name!==DOC+root+'/pushClaims/'+sha(closureId)||str(c,'closureId')!==closureId||str(c,'owner')!==d.ownerUser||num(c,'claimedAt')<Date.parse('2026-12-21T04:00:44Z')||num(c,'claimedAt')>Date.parse('2026-12-21T04:00:46Z')||Object.hasOwn(c.fields,'recoveryAttemptedAt'))stop();
 phase='undelivered_alert';
 const a=await get(root+'/owners/'+sha(d.ownerUser)+'/alerts/'+sha(closureId));
 if(!fixed(a)||str(a,'closureId')!==closureId||str(a,'owner')!==d.ownerUser||num(a,'cents')!==5000||bool(a,'delivered')!==false)stop();
 phase='original_registered_device';
 const device=await get(root+'/pushOwners/'+sha(d.ownerUser)),fcm=str(device,'token');
 if(!fixed(device)||str(device,'owner')!==d.ownerUser||str(device,'sessionHash')!==d.oldApkHash||!(/^[A-Za-z0-9_:-]{40,2048}$/.test(fcm)))stop();
 return {c,closureId,fcm};
 };
 const send=async(p,validate)=>{const r=await env.FCM_474.fetch(FCM,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify({validate_only:validate,message:{token:p.fcm,data:{generation:'474',event:'owner_close',closureId:p.closureId},android:{priority:'HIGH',ttl:'300s'}}})});if(!r.ok){const code=await safeCode(r);log('qa474_fcm_recovery_response',{validate,status:r.status,code});return {accepted:false,status:r.status,code};}
 const j=await r.json(),accepted=validate||typeof j.name==='string'&&j.name.startsWith('projects/leal-info-pdv-474/messages/');log('qa474_fcm_recovery_response',{validate,status:r.status,accepted});return {accepted,status:r.status};};
 if(url.pathname.startsWith('/474/qa/fcm-recovery/')){
 if(!same(token,d.challenge))return unavailable();
 if(url.pathname.endsWith('/ready'))return reply({ready:true,generation:'474'});
 if(url.pathname.endsWith('/seed')){
 phase='old_desktop';await exactSession('desktop',d.oldDesktopHash);
 phase='old_apk';const apk=await exactSession('apk',d.oldApkHash);
 const p=await pending();
 phase='old_licence';const lic=await get('generations/474/licences474/'+sha(d.activation));const old=JSON.parse(Buffer.from(str(lic,'payload'),'base64').toString());
 if(str(lic,'generation')!=='474'||str(lic,'activation')!==d.activation||bool(lic,'active')!==true||old.generation!=='474'||old.company!==d.company||old.activation!==d.activation||old.ownerUser!==d.ownerUser||old.client!==d.client||old.serialHash!==d.serialHash||old.plan!=='plus'||old.active!==true)stop();
 phase='renew_same_apk';await commit([upd(lic,fs({generation:'474',active:true,activation:d.activation,payload:d.payload,signature:d.signature})),upd(apk,{...apk.fields,expires:{integerValue:String(d.expires)}})]);
 log('qa474_fcm_recovery_seeded',{sameClosure:true,sameDevice:true});return reply({seeded:true,generation:'474'});
 }
 if(url.pathname.endsWith('/validate')){const p=await pending();phase='fcm_validate_only';return reply(await send(p,true));}
 if(url.pathname.endsWith('/send')){
 const p=await pending();
 // Atomic claim extension: original claim is retained, never removed.
 phase='recovery_claim';await commit([upd(p.c,{...p.c.fields,recoveryAttemptedAt:{integerValue:String(Date.now())},recoveryReason:{stringValue:'confirmed_401_unauthenticated'}})]);
 phase='fcm_send_once';return reply(await send(p,false));
 }
 return unavailable();
 }
 if(!apkPaths.has(url.pathname)||!same(token,d.apk))return unavailable();
 const raw=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(d.publicKey)});
 const auth=async t=>{const s=await raw(t);return s&&s.company===d.company&&s.activation===d.activation&&s.user===d.ownerUser&&s.device==='apk'&&s.role==='owner'?s:null;};
 // No new registration: only the existing device can receive the one message.
 return await makeFeatureHttp({auth,store:makeFirestoreFeatureStore(env.GCP_474),qaEnrollment:()=>stop()})(req);
 }catch{log('qa474_fcm_recovery_denied',{phase});return unavailable();}
}};
