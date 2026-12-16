import test from 'node:test';import assert from 'node:assert/strict';
import worker,{ApkAccount} from './runtime-auth.mjs';
const email='owner@example.test',codes=['003','007','010'],ids=codes.map((clientCode,i)=>({email,clientCode,binding:String(i+1).repeat(64)})),sent=[];
const mail={ready:async()=>true,license:async()=>null,licenseFor:async(e,c,b)=>e===email?ids.find(i=>(c||b)&&(!c||i.clientCode===c)&&(!b||i.binding===b)):null,sendCodeFor:async(e,code,id,c,b)=>sent.push({code,id,c,b})};
const dos=new Map(),env={AUTH_ENABLED:'true',MAIL:mail,ACCOUNTS:{idFromName:n=>n,get:n=>{if(!dos.has(n)){let state={};const ctx={storage:{get:async()=>structuredClone(state),transaction:async f=>f({get:async()=>structuredClone(state),put:async(k,s)=>{state=structuredClone(s)}})}};dos.set(n,new ApkAccount(ctx,env));}return {fetch:(url,opts)=>dos.get(n).fetch(new Request(url,opts))}}}};
async function req(c,a,body={}){
 const r=await worker.fetch(new Request('https://test/auth/v3/'+a,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'testip'},body:JSON.stringify({email,clientCode:c,...body})}),env);return {status:r.status,body:await r.json()};
}
test('actual Worker and DurableObject route isolate three credentials and reject cross-license',async()=>{
 for(const [i,c] of codes.entries()){
  const start=await req(c,'start',{mode:'create'});assert.equal(start.status,200);
  const verified=await req(c,'verify',{challenge:start.body.challenge,code:sent.at(-1).code});assert.equal(verified.status,200);
  assert.equal((await req(c,'password',{grant:verified.body.grant,password:String(i+1).repeat(4),confirm:String(i+1).repeat(4)})).status,200);
 }
 let tokens=[];for(const [i,c] of codes.entries()){let r=await req(c,'login',{password:String(i+1).repeat(4)});assert.equal(r.status,200);assert.equal(r.body.clientCode,c);tokens.push(r.body.token)}
 assert.equal((await req('010','session',{token:tokens[0]})).status,401);
 assert.equal((await req('010','session',{token:tokens[2],binding:ids[0].binding})).status,401);
 assert.equal((await req('010','session',{token:tokens[2]})).body.clientCode,'010');
 assert.equal((await req('003','login',{password:'3333'})).status,401);
 assert.equal((await req('007','session',{token:tokens[1]})).body.clientCode,'007');
});
