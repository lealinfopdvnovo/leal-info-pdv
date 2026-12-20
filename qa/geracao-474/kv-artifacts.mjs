// Private, read-only, generation-474 KV adapter. No list/write/delete path.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
export const CHUNK_BYTES=8*1024*1024;
export const MAX_ARTIFACT_BYTES=32*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const validKey=k=>typeof k==='string'&&/^474\/(?:GLOBAL|APK|PET-(?:[0-9]{3}|[1-9][0-9]{3,8})-[a-f0-9]{64})\/[a-f0-9]{64}$/.test(k);
const deny=()=>{throw Error('invalid 474 KV artifact');};
export function makeKvArtifacts(kv){
 if(typeof kv?.get!=='function')deny();
 return {async get(key){
  if(!validKey(key))deny();
  const digest=key.slice(-64);
  const raw=await kv.get(key+'/manifest',{type:'text'});
  if(raw===null)return null;
  if(typeof raw!=='string'||raw.length>4096)deny();
  const m=JSON.parse(raw);
  if(!m||m.generation!=='474'||m.sha256!==digest||!Number.isSafeInteger(m.size)||m.size<1||m.size>MAX_ARTIFACT_BYTES||
    !Array.isArray(m.chunks)||m.chunks.length!==Math.ceil(m.size/CHUNK_BYTES)||m.chunks.some(h=>!hex(h)))deny();
  return {key,size:m.size,async arrayBuffer(){
    const out=new Uint8Array(m.size);let offset=0;
    for(let i=0;i<m.chunks.length;i++){
      const b=await kv.get(key+'/part/'+i+'/'+m.chunks[i],{type:'arrayBuffer'});
      if(!(b instanceof ArrayBuffer)||b.byteLength!==Math.min(CHUNK_BYTES,m.size-offset)||sha(Buffer.from(b))!==m.chunks[i])deny();
      out.set(new Uint8Array(b),offset);offset+=b.byteLength;
    }
    if(offset!==m.size||sha(out)!==digest)deny();
    return out.buffer;
  }};
 }};
}
