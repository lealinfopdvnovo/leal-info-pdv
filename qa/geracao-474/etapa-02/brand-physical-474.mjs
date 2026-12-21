// Dedicated bounded real proof route. Do not deploy until both complete clients
// accept a verified 474 session instead of falling back to legacy.
import {createHash,createPublicKey,timingSafeEqual} from 'node:crypto';
import {makeBrandQaHttp} from './features/brand-qa-http.mjs';
import {makeFirestoreFeatureAuth} from './features/firestore-features.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOC='projects/leal-info-pdv-474/databases/(default)/documents/';
const expected='7504905c917d6a9b24f268a912a8a36b761c4f5988b76ed628e9fe376a65eb21';
const id=x=>typeof x==='string'&&/^QA474_[A-Za-z0-9_-]{43}$/.test(x);
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
const equal=(a,b)=>token(a)&&token(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const fields=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
const deny=()=>Response.json({error:'unavailable'},{status:503,headers:{'cache-control':'no-store'}});
export default {async fetch(req,env){
 if(env.GENERATION!=='474'||env.GATEWAY_ENABLED!=='false'||env.PROBE_ENABLED!=='false'||env.BRAND_QA_ENABLED!=='true'||typeof env.GCP_474?.fetch!=='function')return deny();
 try{
  const d=JSON.parse(env.QA474_BRAND_SECRET),now=Date.now(),url=new URL(req.url),t=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if(req.method!=='POST'||url.search||!Number.isSafeInteger(d.expires)||d.expires<=now||d.expires>now+40*60000||!token(d.challenge)||!Array.isArray(d.companies)||d.companies.length!==2)return deny();
  const cs=d.companies;
  if(cs.some((x,i)=>x.client!==['900000475','900000476'][i]||![x.company,x.activation,x.ownerUser].every(id)||!token(x.desktop)||!token(x.apk)||!/^[a-f0-9]{64}$/.test(x.serialHash)))return deny();
  if(new Set(cs.flatMap(x=>[x.company,x.activation,x.ownerUser,x.desktop,x.apk])).size!==10)return deny();
  if(url.pathname==='/474/qa/brand/ready')return equal(t,d.challenge)?Response.json({ready:true,generation:'474'}):deny();
  if(url.pathname==='/474/qa/brand/seed'){
   if(!equal(t,d.challenge))return deny();
   const items=cs.flatMap(x=>{
    const common={generation:'474',company:x.company,activation:x.activation,client:x.client,serialHash:x.serialHash,user:x.ownerUser,actorRole:'owner',revoked:false,expires:d.expires};
    return [['generations/474/licences474/'+sha(x.activation),{generation:'474',active:true,activation:x.activation,payload:x.payload,signature:x.signature}],
    ['generations/474/sessions474/'+sha(x.desktop),{...common,role:'desktop'}],['generations/474/sessions474/'+sha(x.apk),{...common,role:'apk'}]];
   });
   const writes=items.map(([path,x])=>({update:{name:DOC+path,fields:fields(x)},currentDocument:{exists:false}}));
   const r=await env.GCP_474.fetch('https://firestore.googleapis.com/v1/'+DOC.slice(0,-1)+':commit',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({writes})});
   if(!r.ok||(await r.json()).writeResults?.length!==6)return deny();
   console.info(JSON.stringify({event:'qa474_brand_seed_success',companies:2}));return Response.json({seeded:true,generation:'474',companies:2});
  }
  if(!url.pathname.startsWith('/474/v1/brand-qa/'))return deny();
  const raw=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(d.publicKey)});
  const auth=async bearer=>{
   const c=cs.find(x=>equal(bearer,x.desktop)||equal(bearer,x.apk));if(!c)return null;
   const s=await raw(bearer);
   return s&&s.company===c.company&&s.activation===c.activation&&s.user===c.ownerUser&&s.role==='owner'&&s.device===(equal(bearer,c.desktop)?'desktop':'apk')?s:null;
  };
  return await makeBrandQaHttp({auth,binding:env.GCP_474,expected})(req);
 }catch{return deny();}
}};
