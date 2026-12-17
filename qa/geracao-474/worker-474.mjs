// Candidate Cloudflare entrypoint. NOT deployed; default disabled.
// A dedicated short-lived OAuth token provider and private artifact binding
// must be provisioned, audited and authorized before enabling.
import { createPublicKey } from 'node:crypto';
import { makeGateway } from './gateway.mjs';
import { makeFirestoreStorage } from './firestore-adapter.mjs';
export default {
 async fetch(request,env){
  if(env?.GENERATION!=='474'||env?.GATEWAY_ENABLED!=='true')return new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}});
  try{
   if(!env.TOKEN_PROVIDER_474||!env.ARTIFACTS_474)throw Error('missing isolated binding');
   const keys=Object.fromEntries(['licence','PET','GLOBAL','APK'].map(k=>[k,createPublicKey(env['PUBLIC_KEY_'+k.toUpperCase()+'_474'])]));
   const storage=makeFirestoreStorage({
    tokenProvider:async()=>{
     const r=await env.TOKEN_PROVIDER_474.fetch('https://token-provider-474.internal/token',{method:'POST',redirect:'error'});
     if(!r.ok)throw Error('token unavailable');
     const j=await r.json();if(j.project!=='leal-info-pdv-474'||j.token_type!=='Bearer')throw Error('wrong token scope');
     return j.access_token;
    },
    artifactBinding:env.ARTIFACTS_474
   });
   return await makeGateway({storage,keys,expectedPackage:env.APK_PACKAGE_474,expectedCert:env.APK_CERT_SHA256_474})(request);
  }catch{return new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}});}
 }
};
