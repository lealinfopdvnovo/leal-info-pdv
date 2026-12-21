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
 let phase='request';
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
   const reject=(phase,status)=>{console.info(JSON.stringify({event:'qa474_recovery_seed_denied',phase,...(Number.isInteger(status)?{status}:{})}));return unavailable();};
   let licensePrecondition={exists:false};
   if(d.recovery===true){
    const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
    phase='old_session_hashes';if(!hex(d.oldDesktopHash)||!hex(d.oldApkHash)||d.oldDesktopHash===d.oldApkHash)return reject(phase);
    const read=async path=>{const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC+path,{method:'GET',redirect:'error'});if(!r.ok){reject(phase,r.status);throw Error('recovery lookup');}const j=await r.json();if(j.name!==DOC+path||typeof j.updateTime!=='string')throw Error('recovery identity');return j;};
    const str=(j,k)=>j.fields?.[k]?.stringValue;
    const bool=(j,k)=>j.fields?.[k]?.booleanValue;
    const fixed=(j)=>str(j,'generation')==='474'&&str(j,'company')===d.company&&str(j,'activation')===d.activation;
    for(const [role,h] of [['desktop',d.oldDesktopHash],['apk',d.oldApkHash]]){
     phase='old_'+role+'_session';const j=await read('generations/474/sessions474/'+h);
     if(!fixed(j)||str(j,'client')!==d.client||str(j,'serialHash')!==d.serialHash||str(j,'user')!==d.ownerUser||str(j,'role')!==role||str(j,'actorRole')!=='owner'||bool(j,'revoked')!==false||(role==='desktop'&&str(j,'terminalId')!==d.terminalId))return reject(phase);
    }
    phase='old_licence';const lic=await read('generations/474/licences474/'+sha(d.activation));
    const old=JSON.parse(Buffer.from(str(lic,'payload'),'base64').toString('utf8'));
    if(str(lic,'generation')!=='474'||str(lic,'activation')!==d.activation||bool(lic,'active')!==true||old.generation!=='474'||old.profile!=='universal-474-v1'||old.binding!=='email-serial-v1'||old.active!==true||old.company!==d.company||old.activation!==d.activation||old.ownerUser!==d.ownerUser||old.serialHash!==d.serialHash||old.client!==d.client||old.plan!=='plus')return reject(phase);
    const root='generations/474/commerce474/'+sha(JSON.stringify([d.company,d.activation]));
    phase='original_terminal';const terminal=await read(root+'/terminals/'+sha(d.terminalId));
    if(!fixed(terminal)||str(terminal,'terminalId')!==d.terminalId||bool(terminal,'active')!==true||!str(terminal,'publicKey'))return reject(phase);
    phase='terminal_curve';const key=createPublicKey(str(terminal,'publicKey'));if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')return reject(phase);
    // Prior incident has no committed remote close or claim. Never reopen a
    // confirmed alert: require the two collections to remain empty.
    for(const col of ['closures','pushClaims']){
     phase='empty_'+col;const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC+root+'/'+col+'?pageSize=1',{method:'GET',redirect:'error'});
     if(!r.ok)return reject(phase,r.status);const j=await r.json();if((j.documents??[]).length||j.nextPageToken)return reject(phase);
    }
    licensePrecondition={updateTime:lic.updateTime};
   }
   phase='seed_commit';const writes=items.map(([path,x],i)=>({update:{name:DOC+path,fields:fields(x)},currentDocument:i===0?licensePrecondition:{exists:false}}));
   const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC.slice(0,-1)+':commit',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({writes})});
   if(!r.ok){console.info(JSON.stringify({event:'qa474_seed_commit_failed',status:r.status,recovery:d.recovery===true}));return unavailable();}if((await r.json()).writeResults?.length!==3)return unavailable();
   console.info(JSON.stringify({event:'qa474_seed_success',recovery:d.recovery===true}));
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
 }catch{if(phase!=='request')console.info(JSON.stringify({event:'qa474_recovery_seed_exception',phase}));return unavailable();}
}};
