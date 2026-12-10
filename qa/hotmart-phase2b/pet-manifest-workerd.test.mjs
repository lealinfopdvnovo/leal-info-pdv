import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPairSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { createManifest } from './pilot.mjs';

test('workerd validates a Node-signed PET using text PEM and IEEE P1363', async () => {
  const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const id='a'.repeat(64);
  const envelope=createManifest({activationId:id,petVersion:'1.1',minCoreVersion:'10.469',
    maxCoreVersion:'10.470',petApiVersion:2},Buffer.from('test'),pair.privateKey);
  const key=pair.publicKey.export({type:'spki',format:'pem'});
  const result=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
    import {readManifest} from './pilot.mjs';
    import {safeDiagnostic} from './qa-diagnostics.mjs';
    export default { async fetch(request) {
      const {envelope,key,id}=await request.json();
      try { readManifest(envelope,key,id); return Response.json({ok:true}); }
      catch(error) { return Response.json(safeDiagnostic(error)); }
    }};`},write:false,bundle:true,format:'esm',platform:'node',external:['node:*']});
  const mf=new Miniflare({modules:true,script:result.outputFiles[0].text,compatibilityDate:'2026-12-07',
    compatibilityFlags:['nodejs_compat']});
  try {
    const invoke=async (candidate=envelope,pem=key,identity=id)=>(await mf.dispatchFetch('https://qa.invalid',{
      method:'POST',body:JSON.stringify({envelope:candidate,key:pem,id:identity})
    })).json();
    assert.deepEqual(await invoke(),{ok:true});
    assert.equal((await invoke(envelope,key,'b'.repeat(64))).code,'identity_mismatch');
    assert.equal((await invoke({...envelope,signature:'invalid'})).code,'signature_format');
    assert.equal((await invoke({...envelope,manifest:{...envelope.manifest,petVersion:'1.2'}})).code,'payload_mismatch');
    assert.equal((await invoke(envelope,'invalid pem')).code,'key_mismatch');
  } finally { await mf.dispose(); }
});
