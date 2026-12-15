import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const identity={email:'owner@example.com',clientCode:'010',binding:'a'.repeat(64)};
function fixture(){const forwarded=[];let verified=0;const env={AUTH_ENABLED:'true',MAIL:{phoneHost:async bearer=>{verified++;return bearer==='Bearer valid'?identity:null;}},ACCOUNTS:{idFromName:n=>n,get:id=>({fetch:async(url,options)=>{if(url.endsWith('/rate')||url.endsWith('/host-rate'))return Response.json({ok:true});forwarded.push({id,url,body:JSON.parse(options.body)});return Response.json({ok:true});}})}};return{env,forwarded,verified:()=>verified};}
const request=(path,body)=>new Request('https://auth.example'+path,{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});
test('PDV authorization rejects wrong code or license binding before reaching account state',async()=>{
 const f=fixture();for(const change of [{clientCode:'007'},{binding:'b'.repeat(64)},{email:'someone@example.com'},{hostBearer:'Bearer invalid'}]){
 const r=await worker.fetch(request('/auth/v2/pdv',{...identity,hostBearer:'Bearer valid',...change}),f.env);assert.equal(r.status,403);
 }assert.equal(f.forwarded.length,0);
});
test('PDV route supplies verified identity and never forwards host bearer to stored account',async()=>{
 const f=fixture(),r=await worker.fetch(request('/auth/v2/pdv',{...identity,hostBearer:'Bearer valid',identity:{clientCode:'007'},phoneAction:'claim'}),f.env);
 assert.equal(r.status,200);assert.deepEqual(f.forwarded[0].body.identity,identity);assert.equal('hostBearer' in f.forwarded[0].body,false);
});
test('email-only login and legacy login do not run PDV authorization',async()=>{
 const f=fixture();for(const path of ['/auth/v2/login','/auth/login'])assert.equal((await worker.fetch(request(path,{email:'OWNER@example.com',identity:{clientCode:'007'}}),f.env)).status,200);
 assert.equal(f.verified(),0);assert.deepEqual(f.forwarded.map(x=>x.url),['https://internal/v2/login','https://internal/login']);
 assert.equal(f.forwarded[0].body.email,'owner@example.com');assert.equal('identity' in f.forwarded[0].body,false);
});
