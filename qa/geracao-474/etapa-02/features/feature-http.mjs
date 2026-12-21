// Stage02 only: transport for the existing commerce domain. Requires a 474
// authenticated actor resolver AND a transactional persistent store. Do not
// mount on legacy or expose close submission over this public HTTP boundary.
import {commerce} from './commerce.mjs';
const json=(status,obj)=>Response.json(obj,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const paths=new Map([
 ['/474/v1/features/desktop/missing/record',['desktop','record']],
 ['/474/v1/features/desktop/missing/list',['desktop','list']],
 ['/474/v1/features/apk/missing/list',['apk','list']],
 ['/474/v1/features/apk/alerts/list',['apk','alerts']],
 ['/474/v1/features/apk/alerts/ack',['apk','ack']]
]);
async function body(req){
 if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||!req.body)throw Error('invalid');
 const reader=req.body.getReader(); const parts=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();throw Error('invalid');}parts.push(value);}}finally{reader.releaseLock();}
 const obj=JSON.parse(Buffer.concat(parts).toString('utf8'));
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('invalid');return obj;
}
const exact=(v,keys)=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function makeFeatureHttp({auth,store,closeReceipt,ownerPush,qaEnrollment}){
 if(typeof auth!=='function'||typeof store?.transaction!=='function')throw Error('missing 474 dependencies');
 const domain=commerce({auth,store});
 return async request=>{
  const url=new URL(request.url),route=paths.get(url.pathname)??(qaEnrollment&&url.pathname==='/474/v1/features/desktop/terminal/register'?['desktop','terminal']:null)??(qaEnrollment&&url.pathname==='/474/v1/features/desktop/session'?['desktop','session']:null)??(qaEnrollment&&url.pathname==='/474/v1/features/apk/session'?['apk','session']:null)??(ownerPush&&url.pathname==='/474/v1/features/apk/push/register'?['apk','push']:null)??(typeof closeReceipt==='function'&&url.pathname==='/474/v1/features/desktop/close/receipt'?['desktop','receipt']:null);
  if(!route||request.method!=='POST'||url.search)return json(404,{error:'not_found'});
  const credential=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];
  if(!credential)return json(401,{error:'unauthorized'});
  try{
   const [device,action]=route,b=await body(request);
   const keys=action==='terminal'?['publicKey']:action==='push'?['token']:action==='receipt'?['terminalId','closureId','businessDay','totalSoldCents','signature']:action==='record'?['requestId','name','quantity']:action==='ack'?['closureId']:[];
   if(!exact(b,keys))return json(400,{error:'invalid_request'});
   if(action==='session'||action==='terminal'){
    const s=await auth(credential);
    if(!s||s.generation!=='474'||s.active!==true||s.device!==device||s.role!=='owner'||!['plus','pro'].includes(s.plan)||
      !s.company.startsWith('QA474_')||!s.activation.startsWith('QA474_')||!Number.isSafeInteger(s.expires))return json(403,{error:'denied'});
    if(action==='terminal')return json(200,await qaEnrollment(s,b.publicKey));
    if(device==='desktop'&&!s.terminalId)return json(403,{error:'denied'});
    return json(200,{generation:'474',active:true,company:s.company,activation:s.activation,user:s.user,plan:s.plan,role:s.role,device:s.device,expires:s.expires,...(s.terminalId?{terminalId:s.terminalId}:{})});
   }
   if(action==='push')return json(200,await ownerPush.register(credential,b.token));
   if(action==='receipt'){
    const closed=await closeReceipt(credential,b);
    if(!ownerPush||!closed.queued)return json(200,closed);
    try{return json(200,{...closed,...await ownerPush.afterClose(credential,b.closureId)});}
    catch{return json(200,{...closed,push:'not_sent'});}
   }
   if(action==='record')return json(200,await domain.recordMissing(credential,b));
   if(action==='list')return json(200,{rows:await domain.listMissing(credential,device)});
   if(action==='alerts')return json(200,{rows:await domain.ownerAlerts(credential)});
   return json(200,await domain.acknowledge(credential,b.closureId));
  }catch{return json(403,{error:'denied'});}
 };
}
