// Candidate gateway; QA only. No live storage, deployment or credentials.
import { createHash, verify } from 'node:crypto';
import { authorize, authorizeApk, verifyDownload } from './policy.mjs';
const hex = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const codes = v => typeof v === 'string' && /^(?:[0-9]{3}|[1-9][0-9]{3,8})$/.test(v) && Number(v) >= 15;
const fail = () => { throw Error('denied'); };
const hash = v => createHash('sha256').update(v).digest('hex');
const response = (status, body) => Response.json(body,{status,headers:{'cache-control':'no-store'}});
function licence(envelope,key,now) {
  if (!envelope || typeof envelope.payload !== 'string' || envelope.payload.length > 65536 ||
    typeof envelope.signature !== 'string' || envelope.signature.length > 4096) fail();
  const bytes = Buffer.from(envelope.payload,'base64');
  if(bytes.toString('base64')!==envelope.payload ||
    !verify('sha256',Buffer.concat([Buffer.from('474:licence\0'),bytes]),key,Buffer.from(envelope.signature,'base64'))) fail();
  const l = JSON.parse(bytes.toString('utf8'));
  if(l.generation!=='474'||l.profile!=='universal-474-v1'||l.active!==true||l.binding!=='email-serial-v1'||
    !codes(l.client)||typeof l.activation!=='string'||l.activation.length<16||!hex(l.serialHash)||
    !['standard','plus','pro'].includes(l.plan)||!Number.isSafeInteger(l.expires)||l.expires<=now) fail();
  return l;
}
// Adapter contract: session lookup by hash, authoritative active-licence lookup,
// immutable catalogue and immutable blob access. All adapters must be 474-only.
// No client-controlled identity is accepted; versions are reported by the local
// updater, which MUST independently enforce actual installed versions.
export function makeGateway({storage,keys,expectedPackage,expectedCert,clock=Date.now}) {
  if(!storage||!keys?.licence||!keys?.PET||!keys?.GLOBAL||!keys?.APK||!expectedPackage||!hex(expectedCert)) throw Error('configuration');
  return async function handle(req) {
    try {
      const url=new URL(req.url), match=url.pathname.match(/^\/474\/v1\/(catalog|download)\/(GLOBAL|PET|APK)$/);
      if(!match||url.search||req.method!=='POST') return response(404,{error:'not_found'});
      const [,action,component]=match;
      const token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];
      if(!token) return response(401,{error:'unauthorized'});
      const now=clock(), session=await storage.session(hash(token));
      if(!session||session.generation!=='474'||session.revoked!==false||!Number.isSafeInteger(session.expires)||session.expires<=now||
         !codes(session.client)||!hex(session.serialHash)||typeof session.activation!=='string'||
         session.role!==(component==='APK'?'apk':'desktop')) return response(401,{error:'unauthorized'});
      const envelope=await storage.activeLicence(session.activation);
      const l=licence(envelope,keys.licence,now);
      if(l.client!==session.client||l.activation!==session.activation||l.serialHash!==session.serialHash) fail();
      if(component==='APK'&&!['plus','pro'].includes(l.plan)) fail();
      // This boundary is not a public upload endpoint. Limit body before decoding.
      const max=4096; if(Number(req.headers.get('content-length')||0)>max) return response(400,{error:'invalid_request'});
      if(!req.body) return response(400,{error:'invalid_request'});
      const reader=req.body.getReader(); let size=0;const chunks=[];
      try { while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();return response(400,{error:'invalid_request'});}chunks.push(value);} } finally {reader.releaseLock();}
      const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!b||Array.isArray(b)||typeof b!=='object')fail();
      const allowed=component==='APK'?['versionCode']:component==='PET'?['core','pet']:['core'];
      if(action==='download')allowed.push('sha256');
      if(Object.keys(b).some(k=>!allowed.includes(k))||allowed.some(k=>!Object.hasOwn(b,k)))fail();
      if(component==='APK' && (!Number.isSafeInteger(b.versionCode)||b.versionCode<1))fail();
      if(component!=='APK' && (typeof b.core!=='string'||!/^10\.474(?:\.0){0,2}$/.test(b.core)))fail();
      if(component==='PET' && b.pet!==null && (typeof b.pet!=='string'||!/^1\.\d+(?:\.\d+){0,2}$/.test(b.pet)))fail();
      // GLOBAL and APK are shared channels, PET is keyed by both client and activation.
      const scope=component==='PET'?{client:l.client,activation:l.activation}:null;
      const offer=await storage.catalog(component,scope,component==='APK'?{versionCode:b.versionCode}:component==='PET'?{core:b.core,pet:b.pet}:{core:b.core});
      if(!offer) return response(200,{available:false});
      const decision=component==='APK'
        ?authorizeApk({offer,key:keys.APK,installed:b.versionCode,expectedPackage,expectedCert,now})
        :authorize({licence:envelope,offer,install:{generation:'474',client:l.client,activation:l.activation,serialHash:l.serialHash,core:b.core,pet:component==='PET'?b.pet:null,component},keys,now});
      if(action==='catalog')return response(200,{available:true,offer});
      if(!hex(b.sha256)||b.sha256!==decision.sha256)fail();
      const bytes=await storage.blob(component,scope,decision.sha256);
      if(!Buffer.isBuffer(bytes)||!verifyDownload(decision,bytes))fail();
      return new Response(bytes,{status:200,headers:{'content-type':'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff'}});
    }catch { return response(403,{error:'denied'}); }
  };
}
