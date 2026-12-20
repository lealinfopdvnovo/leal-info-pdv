// Candidate Cloudflare entrypoint. NOT deployed; default disabled.
// Federated Cloudflare GCP binding, proposed for isolated QA only.
// No static credential or fallback provider.
import { createPublicKey } from 'node:crypto';
import { makeGateway } from './gateway.mjs';
import { makeKvArtifacts } from './kv-artifacts.mjs';
import { makeFirestoreStorage } from './firestore-adapter.mjs';
export default {
 async fetch(request,env){
  if(env?.GENERATION!=='474'||env?.GATEWAY_ENABLED!=='true')return new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}});
  try{
   if(typeof env.GCP_474?.fetch!=='function'||!env.ARTIFACTS_KV_474)throw Error('missing isolated binding');
   const keys=Object.fromEntries(['licence','PET','GLOBAL','APK'].map(k=>[k,createPublicKey(env['PUBLIC_KEY_'+k.toUpperCase()+'_474'])]));
   const storage=makeFirestoreStorage({
    federatedBinding:env.GCP_474,
    artifactBinding:makeKvArtifacts(env.ARTIFACTS_KV_474)
   });
   return await makeGateway({storage,keys,expectedPackage:env.APK_PACKAGE_474,expectedCert:env.APK_CERT_SHA256_474})(request);
  }catch{return new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}});}
 }
};

