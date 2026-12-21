// 474-only Firestore REST adapter. No service-account keys, no legacy fallback.
// Reads and writes are constrained to explicit paths. Atomic commit uses
// server preconditions; a conflicting/uncertain request is never retried here.
import {createHash,createPublicKey,verify} from 'node:crypto';
const DB='projects/leal-info-pdv-474/databases/(default)';
const DOC=DB+'/documents/';
const ROOT='https://firestore.googleapis.com/v1/'+DOC;
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(x);
const fail=()=>{throw Error('invalid 474 storage or identity');};
const field=(d,k,t)=>{const v=d?.fields?.[k];if(!v||Object.keys(v).length!==1||!Object.hasOwn(v,t))fail();return v[t];};
const str=(d,k)=>{const v=field(d,k,'stringValue');if(typeof v!=='string')fail();return v;};
const bool=(d,k)=>{const v=field(d,k,'booleanValue');if(typeof v!=='boolean')fail();return v;};
const int=(d,k)=>{const v=field(d,k,'integerValue');if(typeof v!=='string'||!/^\d{1,16}$/.test(v)||!Number.isSafeInteger(+v))fail();return +v;};
const f=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:Number.isSafeInteger(v)&&v>=0?{integerValue:String(v)}:fail()]));
const validScope=s=>Array.isArray(s)&&s.length===2&&s.every(id);
const scopePath=s=>{if(!validScope(s))fail();return 'generations/474/commerce474/'+sha(JSON.stringify(s));};
const scoped=(s,x)=>({generation:'474',company:s[0],activation:s[1],...x});
const checkScope=(d,s)=>{if(str(d,'generation')!=='474'||str(d,'company')!==s[0]||str(d,'activation')!==s[1])fail();};
function remote(binding){
 if(typeof binding?.fetch!=='function')fail();
 async function request(url,method='GET',body){const options={method,redirect:'error',signal:AbortSignal.timeout(10000),headers:{accept:'application/json'}};if(body!==undefined){options.headers['content-type']='application/json';options.body=JSON.stringify(body);}return binding.fetch(url,options);}
 async function get(path){let r=await request(ROOT+path);if(r.status===404)return null;if(!r.ok){console.info(JSON.stringify({event:'qa474_firestore_get_failed',status:r.status}));fail();}const d=await r.json();if(d.name!==DOC+path||typeof d.updateTime!=='string')fail();return d;}
 async function commit(writes){if(!Array.isArray(writes)||!writes.length||writes.length>3)fail();const r=await request('https://firestore.googleapis.com/v1/'+DB+'/documents:commit','POST',{writes});if(!r.ok){let code='unknown';try{const x=await r.json();if(['PERMISSION_DENIED','FAILED_PRECONDITION','INVALID_ARGUMENT','ALREADY_EXISTS','ABORTED','RESOURCE_EXHAUSTED','UNAUTHENTICATED','NOT_FOUND','INTERNAL','UNAVAILABLE'].includes(x?.error?.status))code=x.error.status;}catch{}console.info(JSON.stringify({event:'qa474_firestore_commit_failed',status:r.status,code,writes:writes.length}));fail();}const d=await r.json();if(d.writeResults?.length!==writes.length)fail();return d;}
 function update(path,fields,previous){return {update:{name:DOC+path,fields:f(fields)},currentDocument:previous?{updateTime:previous.updateTime}:{exists:false}};}
 async function list(path){let pageToken,all=[];for(let i=0;i<10;i++){const u=new URL(ROOT+path);u.searchParams.set('pageSize','100');if(pageToken)u.searchParams.set('pageToken',pageToken);const r=await request(u.toString());if(!r.ok)fail();const result=await r.json();const docs=result.documents??[];if(!Array.isArray(docs)||docs.length>100)fail();for(const d of docs){if(typeof d.name!=='string'||!d.name.startsWith(DOC+path+'/')||!hex(d.name.slice((DOC+path+'/').length))||typeof d.updateTime!=='string')fail();all.push(d);}pageToken=result.nextPageToken;if(!pageToken)return all;if(typeof pageToken!=='string'||pageToken.length>4096)fail();}throw Error('474 list limit reached; pagination required');}
 return {get,commit,update,list};
}
export function makeFirestoreFeatureStore(binding){
 const {get,commit,update,list}=remote(binding);
 const api={
  async recordMissing(s,requestId,p,q){
   if(!id(requestId)||typeof p?.normalized!=='string'||typeof p?.display!=='string'||!Number.isSafeInteger(q)||q<1||q>999)fail();
   const root=scopePath(s), request=root+'/requests/'+sha(requestId), demand=root+'/demands/'+sha(p.normalized);
   const prior=await get(request);if(prior){checkScope(prior,s);if(str(prior,'requestId')!==requestId||str(prior,'normalized')!==p.normalized||int(prior,'quantity')!==q)fail();return {duplicate:true};}
   const old=await get(demand);if(old){checkScope(old,s);if(str(old,'normalized')!==p.normalized)fail();}
   const total=(old?int(old,'quantity'):0)+q;if(!Number.isSafeInteger(total))fail();
   await commit([update(request,scoped(s,{requestId,normalized:p.normalized,quantity:q}),null),update(demand,scoped(s,{normalized:p.normalized,name:old?str(old,'name'):p.display,quantity:total}),old)]);
   return {duplicate:false};
  },
  async listMissing(s){const rows=await list(scopePath(s)+'/demands');return rows.map(d=>{checkScope(d,s);return {name:str(d,'name'),quantity:int(d,'quantity')};}).sort((a,b)=>b.quantity-a.quantity||a.name.localeCompare(b.name,'pt-BR'));},
  async enqueueClose(s,c){
   if(!id(c?.id)||!id(c.ownerUser))fail();const root=scopePath(s),event=root+'/closures/'+sha(c.id),alert=root+'/owners/'+sha(c.ownerUser)+'/alerts/'+sha(c.id);
   const prior=await get(event);if(prior){checkScope(prior,s);if(str(prior,'closureId')!==c.id||str(prior,'owner')!==c.ownerUser||str(prior,'day')!==c.businessDay||int(prior,'cents')!==c.totalSoldCents)fail();return {queued:false,duplicate:true};}
   const fields=scoped(s,{closureId:c.id,owner:c.ownerUser,day:c.businessDay,cents:c.totalSoldCents,delivered:false});
   await commit([update(event,fields,null),update(alert,fields,null)]);return {queued:true};
  },
  async ownerAlerts(s,user){if(!id(user))fail();const rows=await list(scopePath(s)+'/owners/'+sha(user)+'/alerts');return rows.flatMap(d=>{checkScope(d,s);if(str(d,'owner')!==user)fail();return bool(d,'delivered')?[]:[{closureId:str(d,'closureId'),businessDay:str(d,'day'),totalSoldCents:int(d,'cents')}];}).sort((a,b)=>a.businessDay.localeCompare(b.businessDay)||a.closureId.localeCompare(b.closureId));},
  async acknowledge(s,user,closureId){if(!id(user)||!id(closureId))fail();const path=scopePath(s)+'/owners/'+sha(user)+'/alerts/'+sha(closureId),old=await get(path);if(!old)return {acknowledged:false};checkScope(old,s);if(str(old,'owner')!==user||str(old,'closureId')!==closureId)fail();if(bool(old,'delivered'))return {acknowledged:false};await commit([update(path,scoped(s,{closureId,owner:user,day:str(old,'day'),cents:int(old,'cents'),delivered:true}),old)]);return {acknowledged:true};}
 };
 // Each domain invocation must contain exactly one atomic operation. Do not
 // silently offer general multi-operation transactions over this interface.
 return {async transaction(callback){let invoked=false;const tx=Object.fromEntries(Object.entries(api).map(([name,fn])=>[name,(...args)=>{if(invoked)fail();invoked=true;return fn(...args);} ]));const result=await callback(tx);if(!invoked)fail();return result;}};
}
// Server-issued bearer sessions and signed licence are both required. Existing
// 474 download sessions without actor/company fields may NOT access features.
export function makeFirestoreFeatureAuth({binding,licenceKey,clock=Date.now}){
 const {get}=remote(binding);if(!licenceKey)fail();
 return async token=>{try{
  if(typeof token!=='string'||!(/^[A-Za-z0-9_-]{43,128}$/).test(token))return null;
  const d=await get('generations/474/sessions474/'+sha(token)),now=clock();
  if(!d||str(d,'generation')!=='474'||bool(d,'revoked')||int(d,'expires')<=now)return null;
  const activation=str(d,'activation'),company=str(d,'company'),user=str(d,'user'),device=str(d,'role'),role=str(d,'actorRole'),client=str(d,'client'),serialHash=str(d,'serialHash');
  if(!id(activation)||!id(company)||!id(user)||!hex(serialHash)||!['desktop','apk'].includes(device)||!['owner','operator'].includes(role))return null;
  const l=await get('generations/474/licences474/'+sha(activation));if(!l||str(l,'generation')!=='474'||!bool(l,'active')||str(l,'activation')!==activation)return null;
  const payload=str(l,'payload'),signature=str(l,'signature');if(payload.length>65536||signature.length>4096)return null;
  const bytes=Buffer.from(payload,'base64');if(bytes.toString('base64')!==payload||!verify('sha256',Buffer.concat([Buffer.from('474:licence\0'),bytes]),licenceKey,Buffer.from(signature,'base64')))return null;
  const signed=JSON.parse(bytes.toString('utf8'));
  if(signed.generation!=='474'||signed.profile!=='universal-474-v1'||signed.active!==true||signed.binding!=='email-serial-v1'||signed.activation!==activation||signed.company!==company||signed.client!==client||signed.serialHash!==serialHash||!id(signed.ownerUser)||!['standard','plus','pro'].includes(signed.plan)||!Number.isSafeInteger(signed.expires)||signed.expires<=now||(role==='owner'&&signed.ownerUser!==user)||(role==='operator'&&signed.ownerUser===user))return null;
  const terminalId=d.fields?.terminalId?.stringValue;
  if(terminalId!==undefined&&(!id(terminalId)||device!=='desktop'))return null;
  return {generation:'474',active:true,company,activation,user,client:signed.client,plan:signed.plan,device,role,ownerUser:signed.ownerUser,expires:Math.min(int(d,'expires'),signed.expires),...(terminalId?{terminalId}:{})};
 }catch{return null;}};
}

 // Registry is written only by the dedicated 474 activation service.
 export function makeFirestoreTerminalRegistry(binding){
  const {get}=remote(binding);
  return async(company,activation,terminalId)=>{
   if(![company,activation,terminalId].every(id))fail();
   const d=await get(scopePath([company,activation])+'/terminals/'+sha(terminalId));if(!d)return null;
   checkScope(d,[company,activation]);if(str(d,'terminalId')!==terminalId)return null;
   return {generation:'474',company,activation,terminalId,active:bool(d,'active'),publicKey:str(d,'publicKey')};
  };
 }

// One current owner device per activation. Registration requires an already
// authenticated APK owner; delivery claims are bound to the committed event.
// No secret registration token is ever placed in logs or returned to clients.
export function makeFirestorePushRegistry(binding,clock=Date.now){
 const {get,commit,update}=remote(binding);
 const sessionPath=h=>'generations/474/sessions474/'+h;
 async function checkSession(hash,s){
  const d=await get(sessionPath(hash));
  if(!d||str(d,'generation')!=='474'||bool(d,'revoked')||int(d,'expires')<=clock()||
      str(d,'company')!==s.company||str(d,'activation')!==s.activation||str(d,'user')!==s.ownerUser||
      str(d,'role')!=='apk'||str(d,'actorRole')!=='owner')return null;
  return d;
 }
 return {
  async register(s,credential,token){
   const scope=[s.company,s.activation],h=sha(credential),d=await checkSession(h,s);
   if(!d||s.user!==s.ownerUser||!/^[A-Za-z0-9_:-]{40,2048}$/.test(token))fail();
   const path=scopePath(scope)+'/pushOwners/'+sha(s.ownerUser),old=await get(path);
   if(old){checkScope(old,scope);if(str(old,'owner')!==s.ownerUser)fail();}
   await commit([update(path,scoped(scope,{owner:s.ownerUser,sessionHash:h,token}),old)]);
  },
  async claim(s,closureId){
   const scope=[s.company,s.activation],root=scopePath(scope);
   const event=await get(root+'/closures/'+sha(closureId));
   if(!event)return null;
   checkScope(event,scope);
   if(str(event,'closureId')!==closureId||str(event,'owner')!==s.ownerUser)fail();
   const path=root+'/pushClaims/'+sha(closureId);
   if(await get(path))return null;
   const device=await get(root+'/pushOwners/'+sha(s.ownerUser));
   if(!device)return null;
   checkScope(device,scope);
   const h=str(device,'sessionHash'),token=str(device,'token');
   if(str(device,'owner')!==s.ownerUser||!hex(h)||!/^[A-Za-z0-9_:-]{40,2048}$/.test(token)||!(await checkSession(h,s)))return null;
   // Concurrent claims are rejected by exists:false. Never resend automatically.
   await commit([update(path,scoped(scope,{owner:s.ownerUser,closureId,claimedAt:clock()}),null)]);
   return {token};
  }
 };
}

// QA terminal enrollment: only a server-provisioned fictional owner session
// with preassigned terminal ID. First valid public key is immutable; no
// replacement or caller-selected tenant. This does not create a licence.
export function makeQaTerminalEnrollment(binding){
 const {get,commit,update}=remote(binding);
 return async(s,publicKey)=>{
  if(s?.generation!=='474'||s.active!==true||s.device!=='desktop'||s.role!=='owner'||
    !['plus','pro'].includes(s.plan)||!s.company.startsWith('QA474_')||!s.activation.startsWith('QA474_')||
    !id(s.terminalId)||typeof publicKey!=='string'||publicKey.length>512)fail();
  const key=createPublicKey(publicKey);if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')fail();
  const canonical=key.export({type:'spki',format:'pem'}).toString();
  const scope=[s.company,s.activation],path=scopePath(scope)+'/terminals/'+sha(s.terminalId);
  const old=await get(path);
  if(old){checkScope(old,scope);if(str(old,'terminalId')!==s.terminalId||!bool(old,'active')||str(old,'publicKey')!==canonical)fail();return {registered:true};}
  await commit([update(path,scoped(scope,{terminalId:s.terminalId,active:true,publicKey:canonical}),null)]);
  return {registered:true};
 };
}
