import test from 'node:test';import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {makeFirestoreFeatureStore,makeFirestoreFeatureAuth} from './firestore-features.mjs';
import {makeFeatureHttp} from './feature-http.mjs';import {commerce} from './commerce.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');const db='projects/leal-info-pdv-474/databases/(default)/documents/';
const encode=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
function fixture(){
 const docs=new Map(),calls=[];let n=0;let rejectCommit=false;const stamp=()=>new Date(1700000000000+(++n)).toISOString();
 const put=(path,fields)=>docs.set(path,{name:db+path,fields:encode(fields),updateTime:stamp()});
 const binding={async fetch(url,options){
  const u=new URL(url);assert.equal(u.origin,'https://firestore.googleapis.com');assert.ok(u.pathname.startsWith('/v1/'+db.slice(0,-1)));calls.push({path:u.pathname,method:options.method});
  if(options.method==='POST'){
   assert.equal(u.pathname,'/v1/'+db.slice(0,-1)+':commit');const {writes}=JSON.parse(options.body);
   if(rejectCommit){rejectCommit=false;return Response.json({error:'conflict'},{status:409});}
   for(const w of writes){const path=w.update.name.slice(db.length),old=docs.get(path);assert.ok(path.startsWith('generations/474/commerce474/'));if(w.currentDocument.exists===false&&old||w.currentDocument.updateTime&&old?.updateTime!==w.currentDocument.updateTime)return Response.json({error:'conflict'},{status:409});}
   for(const w of writes){docs.set(w.update.name.slice(db.length),{...w.update,updateTime:stamp()});}return Response.json({writeResults:writes.map(()=>({updateTime:stamp()}))});
  }
  const path=u.pathname.slice(('/v1/'+db).length);assert.ok(path.startsWith('generations/474/'));
  if(u.searchParams.has('pageSize'))return Response.json({documents:[...docs].filter(([k])=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')).map(([,v])=>v)});
  return docs.has(path)?Response.json(docs.get(path)):new Response(null,{status:404});
 }};
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});const now=1800000000000;
 function issue(token,{company='fictional-company-A',activation='fictional-licence-A',user='fictional-owner-AAAA',ownerUser=user,device='desktop',role='owner',plan='plus',revoked=false,signedCompany=company}={}){
  let license={generation:'474',profile:'universal-474-v1',active:true,binding:'email-serial-v1',client:'999991',activation,company:signedCompany,ownerUser,serialHash:'a'.repeat(64),plan,expires:now+600000};let payload=Buffer.from(JSON.stringify(license));
  put('generations/474/licences474/'+sha(activation),{generation:'474',active:true,activation,payload:payload.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:licence\0'),payload]),privateKey).toString('base64')});
  put('generations/474/sessions474/'+sha(token),{generation:'474',revoked,expires:now+60000,company,activation,user,role:device,actorRole:role,client:'999991',serialHash:'a'.repeat(64)});
 }
 const auth=makeFirestoreFeatureAuth({binding,licenceKey:publicKey,clock:()=>now}),store=makeFirestoreFeatureStore(binding),handler=makeFeatureHttp({auth,store});
 const call=async(path,token,body={})=>{let r=await handler(new Request('https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/features/'+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));return [r.status,await r.json()];};
 return {docs,calls,issue,auth,store,call,conflict:()=>rejectCommit=true};
}
const a='a'.repeat(43),ap='b'.repeat(43),b='c'.repeat(43),bad='d'.repeat(43),op='e'.repeat(43),std='f'.repeat(43),requestId='fictional-request-01';
test('signed 474 session, per-scope atomic demand write; explicit retry and cross-company denial',async()=>{
 const f=fixture();f.issue(a);f.issue(ap,{device:'apk'});f.issue(b,{company:'fictional-company-B',activation:'fictional-licence-B',device:'apk'});f.issue(bad,{company:'fictional-company-C',activation:'fictional-licence-C',signedCompany:'fictional-company-Z'});f.issue(std,{company:'fictional-company-D',activation:'fictional-licence-D',device:'apk',plan:'standard'});
 const body={requestId,name:'Café novo',quantity:3};f.conflict();assert.equal((await f.call('desktop/missing/record',a,body))[0],403);assert.deepEqual(await f.call('apk/missing/list',ap),[200,{rows:[]}]);
 assert.deepEqual(await f.call('desktop/missing/record',a,body),[200,{duplicate:false}]);assert.deepEqual(await f.call('desktop/missing/record',a,body),[200,{duplicate:true}]);
 assert.deepEqual(await f.call('apk/missing/list',ap),[200,{rows:[{name:'Café novo',quantity:3}]}]);assert.deepEqual(await f.call('apk/missing/list',b),[200,{rows:[]}]);
 assert.equal((await f.call('desktop/missing/record',a,{...body,quantity:8}))[0],403);assert.equal((await f.call('desktop/missing/record',bad,body))[0],403);assert.equal((await f.call('apk/missing/list',std))[0],403);
});
test('close committed by trusted source queues only owner; ack and repeat do not duplicate',async()=>{
 const f=fixture();f.issue(a);f.issue(ap,{device:'apk'});f.issue(op,{device:'apk',role:'operator',user:'fictional-operator-01',ownerUser:'fictional-owner-AAAA'});
 const svc=commerce({auth:f.auth,store:f.store}),id='fictional-close-0001';const trusted={committed:async()=>({id,status:'committed',businessDay:'2026-12-20',totalSoldCents:12345,ownerUser:'fictional-owner-AAAA'})};
 assert.deepEqual(await svc.confirmClose(a,trusted,id),{queued:true});assert.deepEqual(await svc.confirmClose(a,trusted,id),{queued:false,duplicate:true});
 assert.deepEqual(await f.call('apk/alerts/list',ap),[200,{rows:[{closureId:id,businessDay:'2026-12-20',totalSoldCents:12345}]}]);assert.equal((await f.call('apk/alerts/list',op))[0],403);
 assert.deepEqual(await f.call('apk/alerts/ack',ap,{closureId:id}),[200,{acknowledged:true}]);assert.deepEqual(await f.call('apk/alerts/list',ap),[200,{rows:[]}]);
});
