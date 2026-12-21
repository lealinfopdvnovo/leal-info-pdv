// TEMPORARY PRIVATE 474 proof: actual Firestore REST via GCP_474, only
// generated fictional data. A closed production route cannot dispatch here.
import {createHash,createPublicKey,timingSafeEqual} from 'node:crypto';
import {makeFirestoreFeatureAuth,makeFirestoreFeatureStore} from './features/firestore-features.mjs';
import {makeFeatureHttp} from './features/feature-http.mjs';
import {commerce} from './features/commerce.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const absent=()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
const DOC='projects/leal-info-pdv-474/databases/(default)/documents/';
const f=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
const assert=x=>{if(!x)throw Error('proof failed');};
export default {async fetch(req,env){
 if(env?.GENERATION!=='474'||env?.GATEWAY_ENABLED!=='false'||env?.PROBE_ENABLED!=='false'||env?.QA_474_FEATURE_PROOF!=='true'||typeof env.GCP_474?.fetch!=='function')return absent();
 const match=new URL(req.url).pathname.match(/^\/474\/qa\/feature-proof\/(seed|record|duplicate|read|cross|close|alert|operator|ack|empty)$/);
 if(req.method!=='POST'||!match||new URL(req.url).search)return absent();
 try{
  const d=JSON.parse(env.QA_474_FEATURE_PROOF_SECRET),token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if(!token||typeof d.challenge!=='string'||d.challenge.length!==43||!timingSafeEqual(Buffer.from(token),Buffer.from(d.challenge))||!Number.isSafeInteger(d.expires)||d.expires<=Date.now()||d.expires>Date.now()+900000)return absent();
  const step=match[1],a=d.a,b=d.b;
  assert(a.client==='900000101'&&b.client==='900000102'&&a.company.startsWith('QA474_')&&b.company.startsWith('QA474_')&&a.activation.startsWith('QA474_')&&b.activation.startsWith('QA474_')&&a.company!==b.company&&a.activation!==b.activation);
  if(step==='seed'){
   const writes=[];
   for(const c of [a,b]){
    const license={generation:'474',active:true,activation:c.activation,payload:c.payload,signature:c.signature};
    writes.push({update:{name:DOC+'generations/474/licences474/'+sha(c.activation),fields:f(license)},currentDocument:{exists:false}});
    for(const s of c.sessions){assert(['desktop','apk'].includes(s.device)&&['owner','operator'].includes(s.role)&&s.user.startsWith('QA474_'));
     const fields={generation:'474',company:c.company,activation:c.activation,client:c.client,serialHash:c.serialHash,user:s.user,role:s.device,actorRole:s.role,revoked:false,expires:d.expires};
     writes.push({update:{name:DOC+'generations/474/sessions474/'+sha(s.token),fields:f(fields)},currentDocument:{exists:false}});
    }
   }
   assert(writes.length===7);
   const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC.slice(0,-1)+':commit',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({writes})});assert(r.ok);assert((await r.json()).writeResults?.length===7);
  }else{
   const auth=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(d.publicKey)}),store=makeFirestoreFeatureStore(env.GCP_474),api=makeFeatureHttp({auth,store});
   const call=async(path,s,body={})=>{const r=await api(new Request('https://qa-474.internal/474/v1/features/'+path,{method:'POST',headers:{authorization:'Bearer '+s.token,'content-type':'application/json'},body:JSON.stringify(body)}));return [r.status,await r.json()];};
   const request={requestId:d.requestId,name:'Produto fictício de prova 474',quantity:3};let r;
   if(step==='record'||step==='duplicate'){r=await call('desktop/missing/record',a.sessions[0],request);assert(r[0]===200&&r[1].duplicate===(step==='duplicate'));}
   if(step==='read'||step==='cross'){r=await call('apk/missing/list',step==='read'?a.sessions[1]:b.sessions[1]);assert(r[0]===200&&r[1].rows.length===(step==='read'?1:0));if(step==='read')assert(r[1].rows[0].quantity===3&&r[1].rows[0].name===request.name);}
   if(step==='close'){
    // Deliberately a fictional committed-close event, NOT a physical PDV closure.
    r=await commerce({auth,store}).confirmClose(a.sessions[0].token,{committed:async()=>({id:d.closureId,status:'committed',businessDay:d.day,totalSoldCents:5249,ownerUser:a.ownerUser})},d.closureId);assert(r.queued===true);
   }
   if(step==='alert'||step==='operator'||step==='empty'){r=await call('apk/alerts/list',step==='operator'?a.sessions[2]:a.sessions[1]);if(step==='operator')assert(r[0]===403);else{assert(r[0]===200&&r[1].rows.length===(step==='alert'?1:0));if(step==='alert')assert(r[1].rows[0].closureId===d.closureId&&r[1].rows[0].totalSoldCents===5249);}}
   if(step==='ack'){r=await call('apk/alerts/ack',a.sessions[1],{closureId:d.closureId});assert(r[0]===200&&r[1].acknowledged===true);}
  }
  const report={event:'qa-474-feature-firestore-pass',step,project:'leal-info-pdv-474'};console.log(JSON.stringify(report));return Response.json(report,{headers:{'cache-control':'no-store'}});
 }catch{console.error(JSON.stringify({event:'qa-474-feature-firestore-fail',step:match[1]}));return absent();}
}};
