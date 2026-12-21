// 474 candidate composition. No live deployment, no secrets in repository.
// Existing stage01 worker is unchanged; this is an independent entrypoint.
import {createPublicKey} from 'node:crypto';
import {makeGateway} from '../gateway.mjs';
import {makeKvArtifacts} from '../kv-artifacts.mjs';
import {makeFirestoreStorage} from '../firestore-adapter.mjs';
import {segmentedGateway} from './segmented.mjs';
import {makeFeatureHttp} from './features/feature-http.mjs';
import {makeFirestoreFeatureAuth,makeFirestoreFeatureStore,makeFirestoreTerminalRegistry,makeFirestorePushRegistry,makeQaTerminalEnrollment} from './features/firestore-features.mjs';
import {makeCloseReceipt} from './features/close-receipt.mjs';
import {makeOwnerPush} from './features/owner-push.mjs';
import {makeBrandQaHttp} from './features/brand-qa-http.mjs';
const unavailable=()=>Response.json({error:'unavailable'},{status:503,headers:{'cache-control':'no-store'}});
export default {async fetch(request,env){
 if(env?.GENERATION!=='474'||env?.PROBE_ENABLED!=='false')return unavailable();
 // Brand proof has its own closed-by-default gate. Never reopen alert/gateway.
 if(new URL(request.url).pathname.startsWith('/474/v1/brand-qa/')){
  if(env.BRAND_QA_ENABLED!=='true'||env.GATEWAY_ENABLED!=='false')return unavailable();
  try{
   const auth=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(env.PUBLIC_KEY_LICENCE_474)});
   return await makeBrandQaHttp({auth,binding:env.GCP_474,expected:env.BRAND_QA_SHA256})(request);
  }catch{return unavailable();}
 }
 if(env.GATEWAY_ENABLED!=='true')return unavailable();
 try{
  if(typeof env.GCP_474?.fetch!=='function'||typeof env.ARTIFACTS_KV_474?.get!=='function')return unavailable();
  const path=new URL(request.url).pathname;
  if(path.startsWith('/474/v1/features/')){
   if(env.FEATURES_ENABLED!=='true')return unavailable();
   const auth=makeFirestoreFeatureAuth({binding:env.GCP_474,licenceKey:createPublicKey(env.PUBLIC_KEY_LICENCE_474)});
   const store=makeFirestoreFeatureStore(env.GCP_474);
   const closeReceipt=env.CLOSE_RECEIPT_ENABLED==='true'?makeCloseReceipt({auth,store,enrolledTerminal:makeFirestoreTerminalRegistry(env.GCP_474)}):undefined;
   const ownerPush=env.OWNER_PUSH_ENABLED==='true'&&closeReceipt?makeOwnerPush({auth,registry:makeFirestorePushRegistry(env.GCP_474),binding:env.FCM_474}):undefined;
   const qaEnrollment=env.QA474_DEVICE_ENROLLMENT==='true'&&ownerPush?makeQaTerminalEnrollment(env.GCP_474):undefined;
   return await makeFeatureHttp({auth,store,closeReceipt,ownerPush,qaEnrollment})(request);
  }
  const keys=Object.fromEntries(['licence','PET','GLOBAL','APK'].map(k=>[k,createPublicKey(env['PUBLIC_KEY_'+k.toUpperCase()+'_474'])]));
  const config={storage:makeFirestoreStorage({federatedBinding:env.GCP_474,artifactBinding:makeKvArtifacts(env.ARTIFACTS_KV_474)}),keys,expectedPackage:env.APK_PACKAGE_474,expectedCert:env.APK_CERT_SHA256_474};
  if(path.startsWith('/474/v2/part/')){
   if(env.SEGMENTED_ENABLED!=='true')return unavailable();return await segmentedGateway(config,env.ARTIFACTS_KV_474)(request);
  }
  return await makeGateway(config)(request);
 }catch{return unavailable();}
}};
