// 474 private bridge contract, not deployed. A real MCP fileParams call and
// authenticated 474 PDV/APK transport are REQUIRED before acceptance.
import {createHash,randomBytes} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const valid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(s);
const deny=()=>{throw Error('denied');};
const scope=s=>JSON.stringify([s.company,s.activation]);
function png(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<33||bytes.length>2*1024*1024||
 !bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
 bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR')throw Error('invalid image');
 const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
 if(w<1||h<1||w>4096||h>4096||w*h>8000000)throw Error('image bounds');
 // Caller must additionally decode/re-encode in an image sandbox before
 // provisioning real brands. The proof never renders untrusted file bytes.
}
export const fileTool={
 name:'return_approved_logo_474',description:'Only after explicit image approval, transfer the approved PNG using the one-time PDV handoff code. Do not send licence, CPF/CNPJ, credentials or other images.',
 inputSchema:{type:'object',properties:{handoff:{type:'string'},file:{type:'object',properties:{download_url:{type:'string'},file_id:{type:'string'},mime_type:{type:'string'},file_name:{type:'string'}},required:['download_url','file_id'],additionalProperties:false}},required:['handoff','file'],additionalProperties:false},
 annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:true},
 _meta:{'openai/fileParams':['file']}
};
export function brandHandoff({auth,store,readTrustedFile,clock=Date.now}){
 async function actor(credential,device,owner=false){
  const s=await auth(credential);
  if(!s||s.generation!=='474'||!s.active||!valid(s.company)||!valid(s.activation)||!valid(s.user)||
    s.device!==device||!['standard','plus','pro'].includes(s.plan)||!['owner','operator'].includes(s.role))deny();
  if(device==='apk'&&s.plan==='standard'||owner&&s.role!=='owner')deny();
  return s;
 }
 return {
  async begin(credential){
   const s=await actor(credential,'desktop',true),code=randomBytes(24).toString('base64url');
   await store.create({codeHash:sha(code),scope:scope(s),user:s.user,expires:clock()+10*60*1000});
   return {handoff:code}; // no company ID, document, email, serial or login token
  },
  async receive({handoff,file},pluginIdentity){
   if(!valid(handoff)||!valid(pluginIdentity)||!file||typeof file.file_id!=='string')deny();
   const hash=sha(handoff);
   // Atomically claim the ticket once; no retry loops, no caller-chosen scope.
   const ticket=await store.claim(hash,pluginIdentity,clock());
   if(!ticket)deny();
   try{
    // Resolver must accept only host-authorized fileParams and enforce HTTPS,
    // allowlisted origin, no redirect, bounds and expiry. No arbitrary fetch.
    const bytes=await readTrustedFile(file,pluginIdentity);
    png(bytes);
    const digest=sha(bytes);
    await store.stage(hash,{bytes,digest});
    return {received:true,sha256:digest};
   }catch(e){await store.fail(hash);throw e;}
  },
  async preview(credential){
   const s=await actor(credential,'desktop',true);
   return store.pending(scope(s),s.user);
  },
  async save(credential,digest){
   const s=await actor(credential,'desktop',true);
   if(!/^[a-f0-9]{64}$/.test(digest))deny();
   return store.apply(scope(s),s.user,digest);
  },
  async read(credential,device){
   const s=await actor(credential,device);
   return store.brand(scope(s));
  }
 };
}
