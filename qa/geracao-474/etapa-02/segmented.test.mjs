import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { segmentedGateway, PART_BYTES, partKey, sha } from './segmented.mjs';
import { downloadVerified } from './segmented-client.mjs';
const now=1700000000000,expires=now+60000,pkg='br.example.qa474',cert='a'.repeat(64),token='b'.repeat(64);
const pairs=Object.fromEntries(['licence','PET','GLOBAL','APK'].map(k=>[k,generateKeyPairSync('ec',{namedCurve:'prime256v1'})]));
const keys=Object.fromEntries(Object.entries(pairs).map(([k,v])=>[k,v.publicKey]));
const seal=(k,v)=>{const bytes=Buffer.from(JSON.stringify(v));return {payload:bytes.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:'+k+'\0'),bytes]),pairs[k].privateKey).toString('base64')}};
function fixture(component='GLOBAL',size=33*PART_BYTES+17){
 const bytes=Buffer.alloc(size);for(let i=0;i<size;i+=4096)bytes.writeUInt32LE(i,i);
 const hash=sha(bytes),parts=[],kv=new Map();
 for(let i=0;i<size;i+=PART_BYTES){const p=bytes.subarray(i,i+PART_BYTES),h=sha(p);kv.set(partKey(component,hash,parts.length,h),Uint8Array.from(p).buffer);parts.push(h);}
 const activation='fictional-activation-02',client='900001',serialHash=sha('fictional');
 const session={generation:'474',revoked:false,expires,client,activation,serialHash,role:component==='APK'?'apk':'desktop'};
 const l={generation:'474',profile:'universal-474-v1',active:true,binding:'email-serial-v1',client,activation,serialHash,plan:'plus',expires};
 const manifest={generation:'474',component,sha256:hash,expires,artifactLayout:{size,partBytes:PART_BYTES,parts},...(component==='GLOBAL'?{client:null,activation:null,version:'10.474.0.1'}:{package:pkg,certSha256:cert,versionCode:38})};
 let reads=0;const storage={session:async h=>h===sha(token)?session:null,activeLicence:async()=>seal('licence',l),catalog:async()=>seal(component,manifest),blob:async()=>{throw Error('full buffer forbidden');}};
 const handle=segmentedGateway({storage,keys,expectedPackage:pkg,expectedCert:cert,clock:()=>now},{get:async k=>{reads++;return kv.get(k)??null;}});
 const version=component==='APK'?37:'10.474',body={sha256:hash,index:0,[component==='APK'?'versionCode':'core']:version};
 const call=(b=body,t=token)=>handle(new Request('https://qa.invalid/474/v2/part/'+component,{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify(b)}));
 return {bytes,hash,kv,manifest,session,l,handle,call,body,version,reads:()=>reads};
}
for(const component of ['GLOBAL','APK'])test(component+' >32 MiB transferred and reconstructed exactly (synthetic)',async()=>{
 const x=fixture(component),dir=await mkdtemp(join(tmpdir(),'qa474-')),destination=join(dir,'candidate.bin');
 try{const result=await downloadVerified({manifest:x.manifest,expectedSha256:x.hash,component,version:x.version,origin:'https://qa.invalid/',token,destination,request:x.handle});
 assert.equal(result.bytes,34603025);assert.equal(result.parts,34);assert.equal(sha(await readFile(destination)),x.hash);assert.equal(x.reads(),34);}finally{await rm(dir,{recursive:true,force:true});}
});
test('wrong session, role, plan, digest, index and caller identity fail before KV',async()=>{
 const x=fixture('APK',20);assert.equal((await x.call(x.body,'c'.repeat(64))).status,401);
 x.session.role='desktop';assert.equal((await x.call()).status,401);x.session.role='apk';
 x.l.plan='standard';assert.equal((await x.call()).status,403);x.l.plan='plus';
 assert.equal((await x.call({...x.body,sha256:sha('bad')})).status,403);
 assert.equal((await x.call({...x.body,index:1})).status,403);
 assert.equal((await x.call({...x.body,client:'015'})).status,400);
 assert.equal(x.reads(),0);
});
test('corrupt part denied; no partial output or retry',async()=>{
 const x=fixture('GLOBAL',PART_BYTES+9),dir=await mkdtemp(join(tmpdir(),'qa474-')),destination=join(dir,'candidate.bin');
 x.kv.set(partKey('GLOBAL',x.hash,1,x.manifest.artifactLayout.parts[1]),new ArrayBuffer(9));
 try{await assert.rejects(downloadVerified({manifest:x.manifest,expectedSha256:x.hash,component:'GLOBAL',version:x.version,origin:'https://qa.invalid/',token,destination,request:x.handle}));assert.deepEqual(await readdir(dir),[]);assert.equal(x.reads(),2);}finally{await rm(dir,{recursive:true,force:true});}
});
test('revoke session between chunks',async()=>{
 const x=fixture('GLOBAL',PART_BYTES+7),dir=await mkdtemp(join(tmpdir(),'qa474-')),destination=join(dir,'candidate.bin');
 try{await assert.rejects(downloadVerified({manifest:x.manifest,expectedSha256:x.hash,component:'GLOBAL',version:x.version,origin:'https://qa.invalid/',token,destination,request:async r=>{const result=await x.handle(r);x.session.revoked=true;return result;}}));assert.deepEqual(await readdir(dir),[]);assert.equal(x.reads(),1);}finally{await rm(dir,{recursive:true,force:true});}
});
test('existing destination never overwritten',async()=>{
 const x=fixture('GLOBAL',23),dir=await mkdtemp(join(tmpdir(),'qa474-')),destination=join(dir,'candidate.bin');
 try{const args={manifest:x.manifest,expectedSha256:x.hash,component:'GLOBAL',version:x.version,origin:'https://qa.invalid/',token,destination,request:x.handle};await downloadVerified(args);
 await assert.rejects(downloadVerified(args));assert.equal(sha(await readFile(destination)),x.hash);assert.deepEqual(await readdir(dir),['candidate.bin']);}finally{await rm(dir,{recursive:true,force:true});}
});
