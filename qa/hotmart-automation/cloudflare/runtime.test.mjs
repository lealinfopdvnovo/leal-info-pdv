import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {mkdirSync} from 'node:fs';
import {generateKeyPairSync,verify,sign,constants} from 'node:crypto';
mkdirSync('cloudflare/build',{recursive:true});
await build({entryPoints:['cloudflare/worker.mjs'],outfile:'cloudflare/build/worker.js',bundle:true,format:'esm',platform:'node',loader:{'.pem':'text','.html':'text'},external:['node:*']});
const mf=new Miniflare({modules:true,scriptPath:'cloudflare/build/worker.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat'],bindings:{GOOGLE_CLOUD_PROJECT:'novo-91da7436',HOTMART_HOTTOK:'synthetic-worker-token',LEAL_DRAIN_TOKEN:'synthetic-drain-token'}});
test.after(()=>mf.dispose());
test('public product and privacy pages work without credentials or buyer data',async()=>{
  const home=await mf.dispatchFetch('https://example.invalid/');
  assert.equal(home.status,200);
  assert.match(home.headers.get('content-type'),/^text\/html; charset=utf-8$/);
  const html=await home.text();
  assert.match(html,/<h1>LEAL INFO PDV<\/h1>/);
  assert.match(html,/mailto:lealinfopdvnovo@gmail.com/);
  assert.match(html,/href="\/privacidade"/);

  const privacy=await mf.dispatchFetch('https://example.invalid/privacidade');
  assert.equal(privacy.status,200);
  assert.match(privacy.headers.get('content-type'),/^text\/html; charset=utf-8$/);
  assert.match(await privacy.text(),/enviar a licença e o link de download/);
  for(const path of ['/','/privacidade']){
    assert.equal((await mf.dispatchFetch('https://example.invalid'+path,{method:'POST'})).status,404);
  }
});

test('actual Workers runtime loads validated bundle but needs production bindings',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/healthz');assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{ready:false,configured:true,error:'signing_key_secret_invalid'});
});
test('actual Workers runtime refuses forged token before secret initialization',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/hotmart',{method:'POST',headers:{'x-hotmart-hottok':'forged','content-type':'application/json'},body:'{}'});
  assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:'unauthorized'});
});
test('actual Workers runtime ignores non-purchase notifications',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/hotmart',{method:'POST',headers:{'x-hotmart-hottok':'synthetic-worker-token','content-type':'application/json'},body:'{}'});
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{ignored:true});
});
test('actual Workers runtime protects drain and unknown endpoints',async()=>{
  const r=await mf.dispatchFetch('https://example.invalid/internal/drain',{method:'POST'});assert.equal(r.status,401);
  const x=await mf.dispatchFetch('https://example.invalid/other');assert.equal(x.status,404);
});

test('actual Workers runtime signs with the existing-key binding and rejects a different key',async()=>{
  await build({stdin:{contents:`import {signerFromSecret} from './worker.mjs';export default {async fetch(r){const x=await r.json();try{const signer=signerFromSecret(x.pem,x.config,x.publicKey);const license=await signer({email:'test@example.invalid'},{fingerprint:'a'.repeat(64)},{clientCode:'999',revision:1});return Response.json({ok:true,signed:license.signedLicense});}catch(e){return Response.json({ok:false,code:e.message});}}};`,resolveDir:process.cwd()+'/cloudflare'},outfile:'cloudflare/build/crypto-probe.js',bundle:true,format:'esm',platform:'node',loader:{'.pem':'text','.html':'text'},external:['node:*']});
  const probe=new Miniflare({modules:true,scriptPath:'cloudflare/build/crypto-probe.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat']});
  try{
    const keys=()=>generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
    const pair=keys();
    const config={plan:'standard',computerLimit:2,sellerContact:'test@example.invalid'};
    const call=async(pem,publicKey)=>(await probe.dispatchFetch('https://example.invalid/',{method:'POST',body:JSON.stringify({pem,publicKey,config})})).json();
    const signed=await call(pair.privateKey,pair.publicKey);
    assert.equal(signed.ok,true);
    const envelope=JSON.parse(signed.signed);
    const payload=Buffer.from(envelope.Payload,'base64');
    const pss={key:pair.publicKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32};
    assert.equal(verify('sha256',payload,pss,Buffer.from(envelope.Signature,'base64')),true);
    const v15=sign('sha256',payload,{key:pair.privateKey,padding:constants.RSA_PKCS1_PADDING});
    assert.equal(verify('sha256',payload,pss,v15),false);
    assert.deepEqual(await call(pair.privateKey,keys().publicKey),{ok:false,code:'wrong_signing_key'});
    assert.deepEqual(await call('',pair.publicKey),{ok:false,code:'signing_key_secret_invalid'});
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

test('health initializes a cold Worker with valid bindings and respects the release gate',async()=>{
  await build({stdin:{contents:`import {workerFor} from './worker.mjs';
    export default {fetch(request, env) {
      const configured = new URL(request.url).searchParams.get('blocked') !== 'true';
      const failure = new URL(request.url).searchParams.get('failure');
      const load = async () => { if(failure)throw Error(failure); return {}; };
      return workerFor({manifest:{releaseValidated:configured},load}).fetch(request, env);
    }};`,resolveDir:process.cwd()+'/cloudflare'},outfile:'cloudflare/build/health-probe.js',bundle:true,format:'esm',platform:'node',loader:{'.pem':'text','.html':'text'},external:['node:*']});
  const probe=new Miniflare({modules:true,scriptPath:'cloudflare/build/health-probe.js',compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat']});
  try{
    for(const path of ['/health','/healthz']){
      assert.deepEqual(await (await probe.dispatchFetch('https://example.invalid'+path)).json(),{ready:true,configured:true});
    }
    assert.deepEqual(await (await probe.dispatchFetch('https://example.invalid/healthz?blocked=true')).json(),{ready:false,configured:false});
    for(const [failure,error] of [['wrong_signing_key','wrong_signing_key'],['unexpected-private-detail','health_init_unknown']]){
      const response=await probe.dispatchFetch('https://example.invalid/health?failure='+failure);
      assert.equal(response.status,200);
      assert.deepEqual(await response.json(),{ready:false,configured:true,error});
    }
  }finally{await probe.dispose();}
});


test('Phase 2A disabled never calls the limiter or initializes Firestore', async () => {
  const response = await mf.dispatchFetch('https://worker.test/v1/company-sync/reserve', {
    method:'POST', headers:{'CF-Connecting-IP':'192.0.2.1'}, body:'{}'
  });
  assert.equal(response.status, 404);
});
test('Phase 2A Worker route checks its limit before Firestore', async () => {
  await build({stdin:{contents:`import {workerFor} from './worker.mjs';
    export default {fetch(request) { return workerFor().fetch(request, {
      PHASE2A_SYNC_ENABLED: '1', GOOGLE_CLOUD_PROJECT: 'novo-91da7436',
      PHASE2A_SYNC_LIMITER: { limit: async ({key}) => ({success: key === '192.0.2.2'}) }
    }); }};`,resolveDir:process.cwd()+'/cloudflare'},outfile:'cloudflare/build/phase2a-probe.js',
    bundle:true,format:'esm',platform:'node',loader:{'.pem':'text','.html':'text'},external:['node:*']});
  const probe = new Miniflare({modules:true,scriptPath:'cloudflare/build/phase2a-probe.js',
    compatibilityDate:'2025-09-01',compatibilityFlags:['nodejs_compat']});
  try {
    const invoke = ip => probe.dispatchFetch('https://worker.test/v1/company-sync/reserve', {
      method:'POST',headers:{'CF-Connecting-IP':ip},body:'{}'
    });
    assert.equal((await invoke('192.0.2.1')).status, 429);
    assert.equal((await invoke('192.0.2.2')).status, 503);
  } finally { await probe.dispose(); }
});
