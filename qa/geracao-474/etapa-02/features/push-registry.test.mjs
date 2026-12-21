import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeFirestorePushRegistry} from './firestore-features.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOC='projects/leal-info-pdv-474/databases/(default)/documents/';
const now=1800000000000;
const s={company:'fictional-company-A',activation:'fictional-licence-A',user:'fictional-owner-AAAA',ownerUser:'fictional-owner-AAAA'};
const scope={generation:'474',company:s.company,activation:s.activation};
const root='generations/474/commerce474/'+sha(JSON.stringify([s.company,s.activation]));
const token='abcDEF0123456789'.repeat(4),credential='A'.repeat(43),closure='fictional-closure-01';
const fields=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{integerValue:String(v)}]));
function fixture(){
 const docs=new Map();let n=0;const put=(path,x)=>docs.set(path,{name:DOC+path,fields:fields(x),updateTime:String(++n)});
 const binding={async fetch(u,o){const url=new URL(u);assert.equal(url.origin,'https://firestore.googleapis.com');
 if(o.method==='POST'){const {writes}=JSON.parse(o.body);for(const w of writes){const p=w.update.name.slice(DOC.length),old=docs.get(p);assert.ok(p.startsWith(root+'/'));if(w.currentDocument.exists===false&&old||w.currentDocument.updateTime&&old?.updateTime!==w.currentDocument.updateTime)return new Response(null,{status:409});}
 for(const w of writes)docs.set(w.update.name.slice(DOC.length),{...w.update,updateTime:String(++n)});return Response.json({writeResults:writes.map(()=>({}))});}
 const p=url.pathname.slice(('/v1/'+DOC).length);return docs.has(p)?Response.json(docs.get(p)):new Response(null,{status:404});}};
 const session='generations/474/sessions474/'+sha(credential);
 const issue=(revoked=false)=>put(session,{...scope,revoked,expires:now+60000,user:s.ownerUser,role:'apk',actorRole:'owner'});
 issue();
 put(root+'/closures/'+sha(closure),{...scope,closureId:closure,owner:s.ownerUser});
 return {registry:makeFirestorePushRegistry(binding,()=>now),issue,docs};
}
test('one registered owner target, concurrent FCM claims cannot both succeed',async()=>{
 const f=fixture();await f.registry.register(s,credential,token);
 const result=await Promise.allSettled([f.registry.claim(s,closure),f.registry.claim(s,closure)]);
 assert.equal(result.filter(v=>v.status==='fulfilled'&&v.value?.token===token).length,1);
 assert.equal(await f.registry.claim(s,closure),null);
});
test('revoked owner session cannot be targeted and other scope cannot register',async()=>{
 const f=fixture();await assert.rejects(f.registry.register({...s,company:'fictional-company-B'},credential,token));
 await f.registry.register(s,credential,token);f.issue(true);assert.equal(await f.registry.claim(s,closure),null);
});
