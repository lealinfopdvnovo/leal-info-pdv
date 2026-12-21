import test from 'node:test';import assert from 'node:assert/strict';import worker from './worker-stage02.mjs';
const req=path=>new Request('https://qa-474.internal'+path,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
test('candidate composition stays closed with missing gates, wrong generation, no secrets or binding',async()=>{
 let access=0;const guard={fetch(){access++;throw Error();},get(){access++;throw Error();}};
 const e={GENERATION:'474',GATEWAY_ENABLED:'false',PROBE_ENABLED:'false',FEATURES_ENABLED:'true',SEGMENTED_ENABLED:'true',GCP_474:guard,ARTIFACTS_KV_474:guard};
 for(const path of ['/474/v1/features/apk/missing/list','/474/v2/part/APK','/474/v1/catalog/GLOBAL']){
  for(const env of [e,{...e,GENERATION:'37',GATEWAY_ENABLED:'true'},{...e,GATEWAY_ENABLED:'true',PROBE_ENABLED:'true'},{...e,GATEWAY_ENABLED:'true',FEATURES_ENABLED:'false',SEGMENTED_ENABLED:'false'}])assert.equal((await worker.fetch(req(path),env)).status,503);
 }assert.equal(access,0);
});
