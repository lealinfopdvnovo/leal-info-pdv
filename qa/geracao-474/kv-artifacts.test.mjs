import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeKvArtifacts,CHUNK_BYTES,MAX_ARTIFACT_BYTES} from './kv-artifacts.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixture(scope='GLOBAL', size=CHUNK_BYTES+13){
 const bytes=Buffer.alloc(size,81);bytes[size-1]=12;
 const digest=sha(bytes), key=`474/${scope}/${digest}`, entries=new Map(), chunks=[];
 for(let i=0,off=0;off<size;i++,off+=CHUNK_BYTES){const b=bytes.subarray(off,off+CHUNK_BYTES);const h=sha(b);chunks.push(h);entries.set(key+'/part/'+i+'/'+h,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
 const manifest={generation:'474',sha256:digest,size,chunks};
 entries.set(key+'/manifest',JSON.stringify(manifest));
 const calls=[]; const storage=makeKvArtifacts({async get(k,opts){calls.push(k);assert.ok(['text','arrayBuffer'].includes(opts.type));return entries.get(k)??null;}});
 return {bytes,key,entries,manifest,storage,calls};
}
test('reassembles two parts and verifies exact bytes',async()=>{const f=fixture();const o=await f.storage.get(f.key);assert.deepEqual(Buffer.from(await o.arrayBuffer()),f.bytes);assert.equal(f.calls.length,3);});
test('unknown key returns null, other generation rejected without KV access',async()=>{const f=fixture();await assert.rejects(f.storage.get(f.key.replace('474/','015/')));assert.equal(f.calls.length,0);assert.equal(await f.storage.get(f.key.replace('GLOBAL','APK')),null);});
test('PET scope cannot resolve another activation or client',async()=>{const scope='PET-900000001-'+sha('activation-a');const f=fixture(scope,16);assert.equal(await f.storage.get(f.key.replace('900000001','900000002')),null);assert.equal(await f.storage.get(f.key.replace(sha('activation-a'),sha('activation-b'))),null);assert.deepEqual(Buffer.from(await (await f.storage.get(f.key)).arrayBuffer()),f.bytes);});
test('rejects corrupted or missing parts and never falls back',async()=>{for(const missing of [true,false]){const f=fixture('GLOBAL',16);const k=f.key+'/part/0/'+f.manifest.chunks[0];if(missing)f.entries.delete(k);else f.entries.set(k,new ArrayBuffer(16));await assert.rejects((await f.storage.get(f.key)).arrayBuffer());assert.equal(f.calls.length,2);}});
test('rejects malicious or excessive manifest before reading any part',async()=>{for(const patch of [{generation:'015'},{sha256:'0'.repeat(64)},{size:MAX_ARTIFACT_BYTES+1},{chunks:[]},{chunks:['../evil']}]){const f=fixture('GLOBAL',16);f.entries.set(f.key+'/manifest',JSON.stringify({...f.manifest,...patch}));await assert.rejects(f.storage.get(f.key));assert.equal(f.calls.length,1);}});
test('rejects a manifest with valid chunk hashes but wrong final digest',async()=>{const f=fixture('GLOBAL',16);const b=Buffer.alloc(16,99);const h=sha(b);f.manifest.chunks=[h];f.entries.set(f.key+'/manifest',JSON.stringify(f.manifest));f.entries.set(f.key+'/part/0/'+h,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));await assert.rejects((await f.storage.get(f.key)).arrayBuffer());});
