// QA 474 only. This is a candidate route, not a deployed Worker.
import { createHash } from 'node:crypto';
import { makeGateway } from '../gateway.mjs';
export const PART_BYTES=1024*1024;
export const MAX_BYTES=512*PART_BYTES;
export const sha=b=>createHash('sha256').update(b).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const json=(status,error)=>Response.json({error},{status,headers:{'cache-control':'no-store'}});
export function layout(m){
 const a=m.artifactLayout;
 if(!hex(m.sha256)||!a||a.partBytes!==PART_BYTES||!Number.isSafeInteger(a.size)||a.size<1||a.size>MAX_BYTES||
 !Array.isArray(a.parts)||a.parts.length!==Math.ceil(a.size/PART_BYTES)||!a.parts.every(hex))throw Error('layout');
 return a;
}
export function partKey(component,digest,index,partHash){
 if(!['GLOBAL','APK'].includes(component)||!hex(digest)||!hex(partHash)||!Number.isSafeInteger(index)||index<0||index>=MAX_BYTES/PART_BYTES)throw Error('key');
 return '474/v2/'+component+'/'+digest+'/part/'+index+'/'+partHash;
}
export function segmentedGateway(config,kv){
 const gate=makeGateway(config);
 return async req=>{
  try{
   const u=new URL(req.url), match=u.pathname.match(/^\/474\/v2\/part\/(GLOBAL|APK)$/);
   if(!match||u.search||req.method!=='POST')return json(404,'not_found');
   const component=match[1], field=component==='APK'?'versionCode':'core';
   if(!req.body)return json(400,'invalid_request');
   const reader=req.body.getReader(), chunks=[];let n=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4096){await reader.cancel();return json(400,'invalid_request');}chunks.push(value);}}finally{reader.releaseLock();}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!b||Array.isArray(b)||Object.keys(b).sort().join(',')!==[field,'sha256','index'].sort().join(',')||
    !hex(b.sha256)||!Number.isSafeInteger(b.index)||b.index<0)return json(400,'invalid_request');
   // Existing gateway re-verifies the signed licence, bearer, role, plan and signed offer for EACH part.
   const auth=await gate(new Request(u.origin+'/474/v1/catalog/'+component,{method:'POST',headers:{authorization:req.headers.get('authorization')||''},body:JSON.stringify({[field]:b[field]})}));
   if(!auth.ok)return auth;
   const c=await auth.json();
   if(!c.available)return json(404,'not_found');
   // The layout is inside the exact signed offer just verified by makeGateway.
   const m=JSON.parse(Buffer.from(c.offer.payload,'base64').toString('utf8'));
   const a=layout(m);
   if(m.sha256!==b.sha256||b.index>=a.parts.length)return json(403,'denied');
   const h=a.parts[b.index], bytes=await kv.get(partKey(component,m.sha256,b.index,h),{type:'arrayBuffer'});
   if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==Math.min(PART_BYTES,a.size-b.index*PART_BYTES)||sha(Buffer.from(bytes))!==h)return json(503,'artifact_unavailable');
   return new Response(bytes,{headers:{'content-type':'application/octet-stream','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
  }catch{return json(403,'denied');}
 };
}
