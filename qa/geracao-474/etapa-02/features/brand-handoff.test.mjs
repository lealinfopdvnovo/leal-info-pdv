import test from 'node:test';
import assert from 'node:assert/strict';
import {brandHandoff,fileTool} from './brand-handoff.mjs';
const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/dHsAAAAASUVORK5CYII=','base64');
const s=(company,activation,user,device,plan='plus',role='owner')=>({company,activation,user,device,plan,role,generation:'474',active:true});
const A='fictional-company-A',B='fictional-company-B',X='fictional-license-A',Y='fictional-license-B',U='fictional-owner-AAAA',V='fictional-owner-BBBB',P='fictional-plugin-user';
const sessions={a:s(A,X,U,'desktop'),ap:s(A,X,U,'apk'),b:s(B,Y,V,'desktop'),bp:s(B,Y,V,'apk'),op:s(A,X,'fictional-operator','desktop','plus','operator'),standard:s(A,X,U,'apk','standard')};
function setup(){
 const rows=new Map(),brands=new Map();let now=1_000_000;
 const store={
  create:async row=>{for(const r of rows.values())if(r.scope===row.scope&&r.user===row.user&&r.state!=='applied')r.state='superseded';rows.set(row.codeHash,{...row,state:'new'});},
  claim:async(h,p,t)=>{const r=rows.get(h);if(!r||r.state!=='new'||r.expires<=t)return null;r.state='claimed';r.plugin=p;return r;},
  stage:async(h,data)=>{const r=rows.get(h);if(r.state!=='claimed')throw Error('state');Object.assign(r,data,{state:'staged'});},
  fail:async h=>{rows.get(h).state='failed';},
  pending:async(k,u)=>[...rows.values()].find(r=>r.scope===k&&r.user===u&&r.state==='staged')?.digest??null,
  apply:async(k,u,d)=>{const r=[...rows.values()].find(r=>r.scope===k&&r.user===u&&r.state==='staged'&&r.digest===d);if(!r)throw Error('denied');r.state='applied';brands.set(k,{sha256:d,bytes:r.bytes});return {sha256:d};},
  brand:async k=>brands.get(k)??null
 };
 const api=brandHandoff({auth:async c=>sessions[c],store,clock:()=>now,readTrustedFile:async f=>f.file_id==='valid'?image:Buffer.from('wrong type')});
 return {api,advance:()=>{now+=601000;}};
}
test('one-time transfer bound to company, preview before save, correct APK only; simulated file resolver',async()=>{
 const {api}=setup(),a=await api.begin('a'),b=await api.begin('b');
 assert.deepEqual(Object.keys(a),['handoff']);assert.notEqual(a.handoff,b.handoff);
 const result=await api.receive({...a,file:{file_id:'valid'}},P);
 assert.equal(await api.preview('b'),null);
 assert.equal(await api.preview('a'),result.sha256);
 assert.equal(await api.read('ap','apk'),null);
 await assert.rejects(api.save('b',result.sha256));
 await api.save('a',result.sha256);
 assert.equal((await api.read('ap','apk')).sha256,result.sha256);
 assert.equal(await api.read('bp','apk'),null);
 await assert.rejects(api.receive({...a,file:{file_id:'valid'}},P));
 await assert.rejects(api.read('standard','apk'));
});
test('expired, invalid image, operator and overlapping attempts denied',async()=>{
 const {api,advance}=setup(),a=await api.begin('a');
 await assert.rejects(api.begin('op'));
 advance();await assert.rejects(api.receive({...a,file:{file_id:'valid'}},P));
 const b=await api.begin('a');await assert.rejects(api.receive({...b,file:{file_id:'invalid'}},P));
 await assert.rejects(api.receive({...b,file:{file_id:'valid'}},P));
 assert.equal(await api.preview('a'),null);
 assert.deepEqual(fileTool._meta['openai/fileParams'],['file']);
});
