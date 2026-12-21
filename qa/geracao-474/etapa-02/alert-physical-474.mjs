// Bounded real physical-device proof of isolated 474 alert. No download
// gateway, legacy endpoint, production routes, or scheduled trigger.
import {createHash,createPublicKey,timingSafeEqual} from 'node:crypto';
import {makeFeatureHttp} from './features/feature-http.mjs';
import {makeFirestoreFeatureAuth,makeFirestoreFeatureStore,makeFirestoreTerminalRegistry,makeFirestorePushRegistry,makeQaTerminalEnrollment} from './features/firestore-features.mjs';
import {makeCloseReceipt} from './features/close-receipt.mjs';
import {makeOwnerPush} from './features/owner-push.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOC='projects/leal-info-pdv-474/databases/(default)/documents/';
const fields=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
const unavailable=()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
const tokenFrom=r=>r.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===43&&b.length===43&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const qaId=x=>typeof x==='string'&&/^QA474_[A-Za-z0-9_-]{43}$/.test(x);
const allowed=new Set(['/474/v1/features/desktop/session','/474/v1/features/desktop/terminal/register','/474/v1/features/desktop/close/receipt','/474/v1/features/apk/session','/474/v1/features/apk/push/register','/474/v1/features/apk/alerts/list','/474/v1/features/apk/alerts/ack']);
export default {async fetch(req,env){
 if(env.GENERATION!=='474'||env.GATEWAY_ENABLED!=='false'||env.PROBE_ENABLED!=='false'||env.QA474_PHYSICAL_ALERT!=='true'||typeof env.GCP_474?.fetch!=='function')return unavailable();
 try{
  const d=JSON.parse(env.QA474_PHYSICAL_ALERT_SECRET),now=Date.now(),url=new URL(req.url),token=tokenFrom(req);
  if(req.method!=='POST'||url.search||!Number.isSafeInteger(d.expires)||d.expires<=now||d.expires>now+45*60000||d.client!=='900000474'||![d.company,d.activation,d.ownerUser,d.terminalId].every(qaId))return unavailable();
  if(url.pathname==='/474/qa/alert/ready'){
   if(!same(token,d.challenge))return unavailable();
   return Response.json({ready:true,generation:'474'},{headers:{'cache-control':'no-store'}});
  }
  if(url.pathname==='/474/qa/alert/seed'){
   if(!same(token,d.challenge))return unavailable();
   const common={generation:'474',company:d.company,activation:d.activation,client:d.client,serialHash:d.serialHash,user:d.ownerUser,actorRole:'owner',revoked:false,expires:d.expires};
   const items=[
     ['generations/474/licences474/'+sha(d.activation),{generation:'474',active:true,activation:d.activation,payload:d.payload,signature:d.signature}],
     ['generations/474/sessions474/'+sha(d.desktop),{...common,role:'desktop',terminalId:d.terminalId}],
     ['generations/474/sessions474/'+sha(d.apk),{...common,role:'apk'}]
   ];
   const writes=items.map(([path,x])=>({update:{name:DOC+path,fields:fields(x)},currentDocument:{exists:false}}));
   const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC.slice(0,-1)+':commit',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({writes})});
   if(!r.ok||(await r.json()).writeResults?.length!==3)return unavailable();
   return Response.json({seeded:true,generation:'474'},{headers:{'cache-control':'no-store'}});
  }
  if(!allowed.has(url.pathname)||!same(token,url.pathname.includes('/desktop/')?d.desktop:d.apk))return unavailable();
  const raw=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(d.publicKey)});
  const auth=async t=>{const s=await raw(t);return s&&s.company===d.company&&s.activation===d.activation&&s.user===d.ownerUser&&s.role==='owner'?s:null;};
  const store=makeFirestoreFeatureStore(env.GCP_474);
  const receipt=makeCloseReceipt({auth,store,enrolledTerminal:makeFirestoreTerminalRegistry(env.GCP_474)});
  // Both APIs go through the same project-scoped federated principal.
  const ownerPush=makeOwnerPush({auth,registry:makeFirestorePushRegistry(env.GCP_474),binding:env.GCP_474});
  return await makeFeatureHttp({auth,store,closeReceipt:receipt,ownerPush,qaEnrollment:makeQaTerminalEnrollment(env.GCP_474)})(req);
 }catch{return unavailable();}
}};
