import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {mkdirSync} from 'node:fs';
import {generateKeyPairSync,webcrypto} from 'node:crypto';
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

test('actual Workers runtime decrypts protected signer at original work factors',async()=>{
  await build({stdin:{contents:`import {unlockForWorker} from './worker.mjs';export default {async fetch(r){const x=await r.json();try{await unlockForWorker(x.record,x.phrase,x.config,x.publicKey);return Response.json({ok:true});}catch(e){return Response.json({ok:false,code:e.name,message:e.message});}}};`,resolveDir:process.cwd()+'/cloudflare'},outfile:'cloudflare/build/crypto-probe.js',bundle:true,format:'esm',platform:'node',loader:{'.pem':'text'},external:['node:*']});
  const probe=new Miniflare({modules:true,scriptPath:'cloudflare/build/crypto-probe.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat']});
  try{
    const pair=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
    for(const iterations of [100000,250000,600000]){
      const phrase='synthetic-private-test-passphrase',salt=webcrypto.getRandomValues(new Uint8Array(16)),iv=webcrypto.getRandomValues(new Uint8Array(12));
      const seed=await webcrypto.subtle.importKey('raw',Buffer.from(phrase),'PBKDF2',false,['deriveKey']);
      const aes=await webcrypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},seed,{name:'AES-GCM',length:256},false,['encrypt']);
      const cipher=await webcrypto.subtle.encrypt({name:'AES-GCM',iv},aes,Buffer.from(pair.privateKey));
      const record={iterations,salt:Buffer.from(salt).toString('base64'),iv:Buffer.from(iv).toString('base64'),cipher:Buffer.from(cipher).toString('base64')};
      const r=await probe.dispatchFetch('https://example.invalid/',{method:'POST',body:JSON.stringify({record,phrase,publicKey:pair.publicKey,config:{plan:'standard',computerLimit:2,sellerContact:'test@example.invalid'}})});
      assert.deepEqual(await r.json(),{ok:true},'signer iteration count '+iterations);
    }
  }finally{await probe.dispose();}
});

test('actual Workers runtime authenticates a restricted service identity with a signed JWT',async()=>{
  await build({stdin:{contents:`import {tokenProvider} from './firestore-rest.mjs';import {verify} from 'node:crypto';export default {async fetch(r){const x=await r.json();let checked=false;const token=tokenProvider(x.secret,async(url,o)=>{const jwt=o.body.get('assertion').split('.');if(!verify('RSA-SHA256',Buffer.from(jwt[0]+'.'+jwt[1]),x.publicKey,Buffer.from(jwt[2],'base64url')))throw Error('invalid_signature');const p=JSON.parse(Buffer.from(jwt[1],'base64url'));if(p.scope!=='https://www.googleapis.com/auth/datastore')throw Error('invalid_scope');checked=true;return Response.json({access_token:'synthetic-token',expires_in:3600});});return Response.json({ok:(await token())==='synthetic-token'&&checked});}};`,resolveDir:process.cwd()+'/cloudflare'},outfile:'cloudflare/build/token-probe.js',bundle:true,format:'esm',platform:'node',external:['node:*']});
  const probe=new Miniflare({modules:true,scriptPath:'cloudflare/build/token-probe.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat']});
  try{
    const pair=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
    const secret=JSON.stringify({project_id:'novo-91da7436',client_email:'hotmart-delivery-37@novo-91da7436.iam.gserviceaccount.com',private_key:pair.privateKey});
    const r=await probe.dispatchFetch('https://example.invalid/',{method:'POST',body:JSON.stringify({secret,publicKey:pair.publicKey})});
    assert.deepEqual(await r.json(),{ok:true});
  }finally{await probe.dispose();}
});
