import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeBrandQaHttp} from './brand-qa-http.mjs';
if(!process.argv[2])throw new Error('Provide approved QA PNG path for local contract only (never commit image)');
const bytes=readFileSync(process.argv[2]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const expected=sha(bytes);
const docs=new Map(), sessions=new Map();let ver=0;
const DB='projects/leal-info-pdv-474/databases/(default)';
const doc=DB+'/documents/';
const field=v=>typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:v};
for(const name of ['A','B'])for(const device of ['desktop','apk']){
 const token=(name+device).repeat(20).slice(0,64);
 const s={generation:'474',active:true,company:'QA474_COMPANY_'+name.repeat(20),activation:'QA474_ACTIVATION_'+name.repeat(20),user:'QA474_OWNER_'+name.repeat(20),plan:'pro',role:'owner',device,expires:Date.now()+3600000};
 s.ownerUser=s.user;sessions.set(token,s);
 const path=doc+'generations/474/sessions474/'+sha(token);docs.set(path,{name:path,updateTime:'init',fields:Object.fromEntries(Object.entries({...s,role:device,actorRole:'owner',revoked:false}).map(([k,v])=>[k,field(v)]))});
}
const binding={async fetch(url,o={}){
 if(o.method==='POST'){
 const w=JSON.parse(o.body).writes;
 for(const x of w){const old=docs.get(x.update.name),c=x.currentDocument;if(c.exists===false?!!old:old?.updateTime!==c.updateTime)return Response.json({}, {status:409});}
 for(const x of w)docs.set(x.update.name,{...x.update,updateTime:String(++ver)});
 return Response.json({writeResults:w.map(()=>({}))});
 }
 const key=url.slice('https://firestore.googleapis.com/v1/'.length);
 return docs.has(key)?Response.json(docs.get(key)):Response.json({}, {status:404});
}};
const fn=makeBrandQaHttp({auth:async token=>sessions.get(token),binding,expected});
const tok=(name,device)=>(name+device).repeat(20).slice(0,64);
async function call(token,path,data={},png=false){return fn(new Request('https://qa.invalid/474/v1/brand-qa/'+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':png?'image/png':'application/json'},body:png?data:JSON.stringify(data)}))}
const a=tok('A','desktop'),b=tok('B','desktop'),apk=tok('A','apk'),apkB=tok('B','apk');
const initial=await(await call(b,'desktop/state')).json();
const ticket=(await(await call(a,'desktop/begin')).json()).handoff;
assert.equal((await call(ticket,'receive',bytes,true)).status,200);
assert.equal((await call(ticket,'receive',bytes,true)).status,403);
assert.equal((await call(apk,'apk/preview')).status,403);
assert.equal((await call(apk,'apk/current')).status,404);
assert.equal((await call(b,'desktop/preview')).status,404);
assert.equal(sha(Buffer.from(await(await call(a,'desktop/preview')).arrayBuffer())),expected);
assert.equal((await call(b,'desktop/save',{sha256:expected})).status,403);
assert.equal((await call(a,'desktop/save',{sha256:'0'.repeat(64)})).status,403);
assert.equal((await call(a,'desktop/save',{sha256:expected})).status,200);
assert.equal(sha(Buffer.from(await(await call(apk,'apk/current')).arrayBuffer())),expected);
assert.equal((await call(apkB,'apk/current')).status,404);
assert.deepEqual(await(await call(b,'desktop/state')).json(),initial);
console.log('PASS: new brand route local contract, approved PNG digest, ticket reuse denied, active image unchanged before Save, company B isolated. NOT live proof.');
