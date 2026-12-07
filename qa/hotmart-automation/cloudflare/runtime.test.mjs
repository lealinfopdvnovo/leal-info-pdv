import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {mkdirSync} from 'node:fs';
mkdirSync('cloudflare/build',{recursive:true});
await build({entryPoints:['cloudflare/worker.mjs'],outfile:'cloudflare/build/worker.js',bundle:true,format:'esm',platform:'node',loader:{'.pem':'text'},external:['node:*']});
const mf=new Miniflare({modules:true,scriptPath:'cloudflare/build/worker.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat'],bindings:{GOOGLE_CLOUD_PROJECT:'novo-91da7436',HOTMART_HOTTOK:'synthetic-worker-token',LEAL_DRAIN_TOKEN:'synthetic-drain-token'}});
test.after(()=>mf.dispose());
test('actual Workers runtime loads bundle and keeps release gate closed',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/healthz');assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{ready:false,configured:false});
});
test('actual Workers runtime refuses forged token before secret initialization',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/hotmart',{method:'POST',headers:{'x-hotmart-hottok':'forged','content-type':'application/json'},body:'{}'});
  assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:'unauthorized'});
});
test('actual Workers runtime cannot bypass gate through environment',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/hotmart',{method:'POST',headers:{'x-hotmart-hottok':'synthetic-worker-token','content-type':'application/json'},body:'{}'});
  assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'fulfillment_not_ready'});
});
test('actual Workers runtime protects drain and unknown endpoints',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/internal/drain',{method:'POST'});assert.equal(r.status,401);
  const x=await mf.dispatchFetch('https://example.invalid/other');assert.equal(x.status,404);
});
