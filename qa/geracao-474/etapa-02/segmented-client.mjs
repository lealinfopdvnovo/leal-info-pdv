// QA evidence downloader. No automatic retries, no execution, no overwriting.
import { createHash, randomUUID } from 'node:crypto';
import { open, link, unlink } from 'node:fs/promises';
import { layout, PART_BYTES, sha } from './segmented.mjs';
export async function downloadVerified({manifest,expectedSha256,component,version,origin,token,destination,request=fetch}){
 const m=manifest, a=layout(m);
 // expectedSha256 must come from independently verified frozen candidate evidence.
 if(m.generation!=='474'||m.component!==component||m.sha256!==expectedSha256||!['GLOBAL','APK'].includes(component))throw Error('candidate identity');
 const url=new URL(origin);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('origin');
 const field=component==='APK'?'versionCode':'core', temp=destination+'.'+randomUUID()+'.partial';
 const file=await open(temp,'wx',0o600), digest=createHash('sha256');
 let position=0;
 try{
  for(let index=0;index<a.parts.length;index++){
   const r=await request(new Request(url.origin+'/474/v2/part/'+component,{method:'POST',redirect:'error',headers:{authorization:'Bearer '+token},body:JSON.stringify({[field]:version,sha256:m.sha256,index})}));
   if(!r.ok||!r.body)throw Error('part unavailable');
   const expected=Math.min(PART_BYTES,a.size-position), reader=r.body.getReader(), chunks=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>expected){await reader.cancel();throw Error('oversize');}chunks.push(value);}}finally{reader.releaseLock();}
   const b=Buffer.concat(chunks);
   if(b.length!==expected||sha(b)!==a.parts[index])throw Error('part integrity');
   let offset=0;while(offset<b.length){const {bytesWritten}=await file.write(b,offset,b.length-offset,position+offset);if(!bytesWritten)throw Error('write');offset+=bytesWritten;}
   position+=b.length;digest.update(b);
  }
  if(position!==a.size||digest.digest('hex')!==expectedSha256)throw Error('full integrity');
  await file.sync();await file.close();
  await link(temp,destination); // atomic, refuses existing destination
  return {bytes:position,sha256:expectedSha256,parts:a.parts.length};
 }finally{await file.close();await unlink(temp);}
}
