import assert from 'node:assert/strict';
import test from 'node:test';
import { constants, createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { Miniflare, Response as MockResponse } from 'miniflare';

test('workerd reserves a signed Hotmart licence outside the pilot through the real REST adapter with a streamed body', async () => {
  const config = JSON.parse(readFileSync('cloudflare/wrangler.jsonc', 'utf8'));
  const licence = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const service = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const email = 'pilot@example.invalid';
  const serial = 'LEAL-11111111-22222222-33333333-44444444';
  const fingerprint = createHash('sha256').update('LEAL-EMAIL-SERIAL-V1\n' + email + '\n' + serial).digest('hex');
  const payload = Buffer.from(JSON.stringify({ ClientCode:'008', LicensedEmail:email, Plan:'standard',
    Revision:1, Active:true, ActivationBinding:'email-serial-v1',
    ServerSerial:'EMAIL1-' + fingerprint, DistributionProfile:'universal-v1' }));
  const signature = sign('sha256', payload, { key:licence.privateKey, padding:constants.RSA_PKCS1_PSS_PADDING, saltLength:32 });
  const signed = JSON.stringify({ Payload:payload.toString('base64'), Signature:signature.toString('base64') });
  const documents = new Map();
  const calls = [];
  const root = 'projects/novo-91da7436/databases/(default)/documents/';
  documents.set(root + 'activationKeys/' + fingerprint, { enabled:{ booleanValue:true }, signedLicense:{ stringValue:signed } });
  documents.set(root + 'clients/008', { active:{ booleanValue:true }, source:{ stringValue:'hotmart' },
    email:{ stringValue:email }, lastRevision:{ integerValue:'1' }, plan:{ stringValue:'standard' },
    name:{ stringValue:'Cliente Hotmart 008' }, publishedActivationId:{ stringValue:fingerprint } });
  const bundle = await build({
    stdin:{ contents:`import {workerFor} from './worker.mjs';
      export default {fetch(request, env) { return workerFor().fetch(request, {
        ...env, PHASE2A_SYNC_LIMITER: {limit: async () => ({success:true})}
      }); }};`, resolveDir:process.cwd() + '/cloudflare' },
    write:false, bundle:true, format:'esm', platform:'node', external:['node:*'],
    loader:{'.pem':'text','.html':'text'},
    plugins:[{ name:'synthetic-licence-key', setup(builder) {
      builder.onLoad({ filter:/original-seller-public\.pem$/ }, () => ({
        contents:licence.publicKey.export({type:'spki',format:'pem'}), loader:'text'
      }));
    }}]
  });
  const mf = new Miniflare({ modules:true, script:bundle.outputFiles[0].text,
    compatibilityDate:config.compatibility_date, compatibilityFlags:config.compatibility_flags,
    bindings:{ ...config.vars, PHASE2A_SYNC_ENABLED:'1', GOOGLE_SERVICE_ACCOUNT_JSON:JSON.stringify({
      project_id:'novo-91da7436', client_email:'hotmart-delivery-37@novo-91da7436.iam.gserviceaccount.com',
      private_key:service.privateKey.export({ type:'pkcs8', format:'pem' })
    }) },
    outboundService:async request => {
      const url = new URL(request.url);
      if(url.hostname === 'oauth2.googleapis.com' && url.pathname === '/token') {
        calls.push('token');
        return MockResponse.json({ access_token:'synthetic', expires_in:3600 });
      }
      assert.equal(url.hostname, 'firestore.googleapis.com');
      assert.equal(request.headers.get('authorization'), 'Bearer synthetic');
      const op = url.pathname.split(':').at(-1);
      calls.push(op);
      const body = await request.json();
      if(op === 'beginTransaction') return MockResponse.json({transaction:'synthetic'});
      assert.equal(body.transaction, 'synthetic');
      if(op === 'batchGet') {
        const [name] = body.documents;
        const fields = documents.get(name);
        return MockResponse.json([fields ? {found:{name,fields}} : {missing:name}]);
      }
      if(op === 'commit') {
        for(const {update,updateMask} of body.writes)
          documents.set(update.name, updateMask ? {...documents.get(update.name),...update.fields} : update.fields);
        return MockResponse.json({});
      }
      assert.fail('Unexpected Firestore operation');
    } });
  try {
    const bytes = new TextEncoder().encode(JSON.stringify({email,serial}));
    const body = new ReadableStream({start(controller) {
      controller.enqueue(bytes.slice(0, 17));
      controller.enqueue(bytes.slice(17));
      controller.close();
    }});
    const response = await mf.dispatchFetch('https://worker.test/v1/company-sync/reserve', {
      method:'POST', headers:{'CF-Connecting-IP':'192.0.2.7','Content-Type':'application/json; charset=utf-8'},
      body, duplex:'half'
    });
    assert.equal(response.status, 200, JSON.stringify(calls));
    const reservation = await response.json();
    assert.equal(reservation.clientCode,'008');
    assert.match(reservation.token,/^[a-f0-9]{64}$/);
    assert.deepEqual(calls,['token','beginTransaction','batchGet','batchGet','batchGet','commit']);
    assert.equal(documents.get(root + 'clients/008/pet/channel').state.stringValue, 'reserved');
    assert.equal(documents.get(root + 'companySyncSessions/008').revision.integerValue, '1');
    const company = await mf.dispatchFetch('https://worker.test/v1/company-sync/company', {
      method:'POST', headers:{'CF-Connecting-IP':'192.0.2.7','Content-Type':'application/json',
        authorization:'Bearer 008.' + reservation.token }, body:JSON.stringify({companyName:'Loja Piloto'})
    });
    assert.equal(company.status, 204);
    assert.equal(documents.get(root + 'clients/008').companyName.stringValue,'Loja Piloto');
    assert.equal(documents.get(root + 'petProvisioning/008').state.stringValue,'pending');
  } finally { await mf.dispose(); }
});
