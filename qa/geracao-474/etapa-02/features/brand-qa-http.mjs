// Isolated QA only. No legacy fallback, no alert invocation, no public images.
// The exact approved SHA is configured as a temporary QA allowlist, not a
// permanent restriction on the product. The receiver receives only a ticket.
import {createHash, randomBytes} from 'node:crypto';
const DB='projects/leal-info-pdv-474/databases/(default)';
const DOC=DB+'/documents/';
const API='https://firestore.googleapis.com/v1/';
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(v);
const qa=v=>id(v)&&v.startsWith('QA474_');
const fail=()=>{throw Error('denied');};
const json=(code,x)=>Response.json(x,{status:code,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const f=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,Buffer.isBuffer(v)?{bytesValue:v.toString('base64')}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:Number.isSafeInteger(v)&&v>=0?{integerValue:String(v)}:fail()]));
const getField=(d,k,t)=>{const v=d?.fields?.[k];if(!v||!Object.hasOwn(v,t))fail();return v[t];};
const str=(d,k)=>getField(d,k,'stringValue');
const num=(d,k)=>{const n=Number(getField(d,k,'integerValue'));if(!Number.isSafeInteger(n)||n<0)fail();return n;};
const bool=(d,k)=>getField(d,k,'booleanValue');
const root=s=>'generations/474/brand474/'+sha(JSON.stringify([s.company,s.activation]));
const ticketPath=t=>'generations/474/brandTickets474/'+sha(t);
const fields=(s,more)=>({generation:'474',company:s.company,activation:s.activation,owner:s.user,...more});
const same=(d,s)=>{if(str(d,'generation')!=='474'||str(d,'company')!==s.company||str(d,'activation')!==s.activation||str(d,'owner')!==s.user)fail();};
const MAX=2*1024*1024, PART=700*1024;
function rest(binding){
 if(typeof binding?.fetch!=='function')fail();
 async function get(path){const r=await binding.fetch(API+DOC+path,{redirect:'error',signal:AbortSignal.timeout(10000)});if(r.status===404)return null;if(!r.ok)fail();const d=await r.json();if(d.name!==DOC+path||!d.updateTime)fail();return d;}
 function write(path,data,old){return {update:{name:DOC+path,fields:f(data)},currentDocument:old?{updateTime:old.updateTime}:{exists:false}}}
 async function commit(writes){if(writes.length<1||writes.length>5)fail();const r=await binding.fetch(API+DB+'/documents:commit',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'content-type':'application/json'},body:JSON.stringify({writes})});if(!r.ok)fail();const v=await r.json();if(v.writeResults?.length!==writes.length)fail();}
 return {get,write,commit};
}
async function bounded(req,max){const n=Number(req.headers.get('content-length'));if(n>max||!req.body)fail();const reader=req.body.getReader(),parts=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();fail();}parts.push(value);}}finally{reader.releaseLock();}return Buffer.concat(parts,size);}
async function payload(req,keys){if(req.headers.get('content-type')?.split(';')[0]!=='application/json')fail();const v=JSON.parse((await bounded(req,2048)).toString('utf8'));if(!v||Array.isArray(v)||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k)))fail();return v;}
function png(bytes,expected){if(bytes.length<33||bytes.length>MAX||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR'||sha(bytes)!==expected)fail();const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);if(!w||!h||w>4096||h>4096||w*h>8000000)fail();}
const imageResponse=b=>new Response(b,{headers:{'content-type':'image/png','cache-control':'no-store','x-content-type-options':'nosniff','x-sha256':sha(b)}});
export function makeBrandQaHttp({auth,binding,expected,clock=Date.now}){
 if(!digest(expected)||typeof auth!=='function')fail();
 const {get,write,commit}=rest(binding);
 const sessionPath=h=>'generations/474/sessions474/'+h;
 const ticketScope=t=>({company:str(t,'company'),activation:str(t,'activation'),user:str(t,'owner')});
 async function actor(token,device){const s=await auth(token);if(!s||s.generation!=='474'||s.active!==true||s.device!==device||s.role!=='owner'||s.ownerUser!==s.user||!qa(s.company)||!qa(s.activation)||!id(s.user)||!['standard','plus','pro'].includes(s.plan)||(device==='apk'&&s.plan==='standard'))fail();return s;}
 function state(d,s){if(!d)return{pending:'',active:'',version:0};same(d,s);return{pending:str(d,'pending'),active:str(d,'active'),version:num(d,'version')};}
 function descriptor(s){return {generation:'474',company:s.company,activation:s.activation,user:s.user,client:s.client,plan:s.plan,role:s.role,device:s.device,active:true,expires:s.expires};}
 async function stillValid(t,s){const d=await get(sessionPath(str(t,'sessionHash')));if(!d||str(d,'generation')!=='474'||bool(d,'revoked')||num(d,'expires')<=clock()||str(d,'company')!==s.company||str(d,'activation')!==s.activation||str(d,'user')!==s.user||str(d,'role')!=='desktop'||str(d,'actorRole')!=='owner')fail();}
 async function image(s,d){if(!digest(d)||d!==expected)fail();const out=[];for(let i=0;i<3;i++){const p=await get(root(s)+'/images/'+d+'-'+i);if(!p)break;same(p,s);if(str(p,'digest')!==d||num(p,'index')!==i)fail();const bytes=Buffer.from(getField(p,'data','bytesValue'),'base64');if(!bytes.length||bytes.length>PART)fail();out.push(bytes);}const bytes=Buffer.concat(out);png(bytes,d);return bytes;}
 return async req=>{
  const u=new URL(req.url),path=u.pathname;
  if(req.method!=='POST'||u.search)return json(404,{error:'not_found'});
  const token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];if(!token)return json(401,{error:'unauthorized'});
  try{
   if(path==='/474/v1/brand-qa/receive'){
    const tpath=ticketPath(token),t=await get(tpath);if(!t||str(t,'generation')!=='474'||str(t,'status')!=='open'||num(t,'expires')<=clock())fail();
    const s=ticketScope(t);if(!qa(s.company)||!qa(s.activation)||!id(s.user))fail();await stillValid(t,s);
    if(req.headers.get('content-type')!=='image/png')fail();
    const bytes=await bounded(req,MAX);png(bytes,expected);
    const rp=root(s),old=await get(rp),oldState=state(old,s);if(oldState.version!==num(t,'version')||oldState.pending||oldState.active===expected)fail();
    const writes=[];for(let i=0;i*PART<bytes.length;i++){
      const b=bytes.subarray(i*PART,(i+1)*PART);writes.push(write(rp+'/images/'+expected+'-'+i,fields(s,{digest:expected,index:i,data:b}),null));
    }
    writes.push(write(rp,fields(s,{pending:expected,active:oldState.active,version:oldState.version+1}),old));
    writes.push(write(tpath,fields(s,{status:'used',expires:num(t,'expires'),version:num(t,'version'),sessionHash:str(t,'sessionHash')}),t));
    await commit(writes);
    console.log(JSON.stringify({event:'qa474-brand-staged',sha256:expected,bytes:bytes.length}));return json(200,{staged:true,sha256:expected,bytes:bytes.length});
   }
   const match=path.match(/^\/474\/v1\/brand-qa\/(desktop|apk)\/(session|begin|state|preview|save|current)$/);if(!match)return json(404,{error:'not_found'});
   const [,device,op]=match,s=await actor(token,device);
   if(device==='apk'&&!['session','state','current'].includes(op))fail();
   const b=await payload(req,op==='save'?['sha256']:[]);
   if(op==='session')return json(200,descriptor(s));
   const rp=root(s),old=await get(rp),v=state(old,s);
   if(op==='state')return json(200,{active:v.active,...(device==='desktop'?{pending:v.pending}:{}),version:v.version});
   if(op==='begin'){
    if(v.pending||v.active===expected)fail();
    const handoff=randomBytes(32).toString('base64url'),expires=Math.min(clock()+10*60*1000,s.expires);
    await commit([write(ticketPath(handoff),fields(s,{status:'open',expires,version:v.version,sessionHash:sha(token)}),null)]);
    return json(200,{handoff,expires});
   }
   if(op==='preview')return v.pending?imageResponse(await image(s,v.pending)):json(404,{error:'no_pending'});
   if(op==='current')return v.active?imageResponse(await image(s,v.active)):json(404,{error:'no_active'});
   if(op==='save'){
    if(!v.pending||b.sha256!==v.pending)fail();
    await image(s,v.pending);
    await commit([write(rp,fields(s,{pending:'',active:v.pending,version:v.version+1}),old)]);
    console.log(JSON.stringify({event:'qa474-brand-saved',sha256:v.pending}));return json(200,{saved:true,sha256:v.pending});
   }
  }catch{return json(403,{error:'denied'});}
  return json(404,{error:'not_found'});
 };
}
