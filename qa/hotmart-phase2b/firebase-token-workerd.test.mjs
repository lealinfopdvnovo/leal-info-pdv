import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Miniflare, Response as MockResponse } from 'miniflare';
import { build } from 'esbuild';

test('workerd Secure Token: POST form, Google string TTL and sanitized HTTP failures', async () => {
  const bundle = await build({
    stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
      import { exchangeFirebaseToken } from './firebase-token.mjs';
      import { safeDiagnostic } from './qa-diagnostics.mjs';
      export default {async fetch(request) {
        const scenario = new URL(request.url).pathname.slice(1);
        try {
          const result = await exchangeFirebaseToken(' synthetic-key ', scenario + '+/=');
          return Response.json({seconds:Number(result.expires_in),user:result.user_id,
            hasIdToken:typeof result.id_token === 'string'});
        } catch(error) { return Response.json(safeDiagnostic(error)); }
      }};`},write:false,bundle:true,format:'esm'
  });
  let requests = 0;
  let assertion;
  const mf = new Miniflare({ modules:true, script:bundle.outputFiles[0].text,
    compatibilityDate:'2026-12-07',compatibilityFlags:['nodejs_compat'],
    outboundService:async request => {
      requests++;
      const url = new URL(request.url);
      const data = new URLSearchParams(await request.text());
      try {
        assert.equal(url.origin + url.pathname,'https://securetoken.googleapis.com/v1/token');
        assert.equal(url.searchParams.get('key'),'synthetic-key');
        assert.equal(request.method,'POST');
        assert.equal(request.headers.get('content-type'),'application/x-www-form-urlencoded');
        assert.equal(data.get('grant_type'),'refresh_token');
        assert.match(data.get('refresh_token'),/^[a-z]+\+\/=$/);
      } catch(error) {
        assertion = error;
        return new MockResponse(null,{status:500});
      }
      const scenario = data.get('refresh_token').slice(0,-3);
      if (scenario === 'invalid') return MockResponse.json({error:{
        code:400,message:'INVALID_REFRESH_TOKEN',errors:[{message:'secret internal detail'}]}},{status:400});
      if (scenario === 'redirect') return new MockResponse(null,{status:302,headers:{location:'https://untrusted.invalid/'}});
      return MockResponse.json({expires_in:scenario === 'badttl' ? 'NaN' : '3600',
        token_type:'Bearer',refresh_token:'rotated-fixture',id_token:'id-fixture',
        user_id:'user-fixture',project_id:'123456789'});
    } });
  try {
    const call = async path => (await mf.dispatchFetch('https://worker.test/'+path)).json();
    assert.deepEqual(await call('valid'),{seconds:3600,user:'user-fixture',hasIdToken:true});
    assert.deepEqual(await call('invalid'),{stage:'firebase_token',code:'firebase_token_exchange_failed',
      googleMessage:'INVALID_REFRESH_TOKEN',upstreamStatus:400});
    assert.deepEqual(await call('badttl'),{stage:'firebase_token',code:'firebase_token_response_invalid',upstreamStatus:200});
    assert.deepEqual(await call('redirect'),{stage:'firebase_token',code:'firebase_token_exchange_failed',upstreamStatus:302});
    assert.equal(requests,4);
    if (assertion) throw assertion;
  } finally { await mf.dispose(); }
});
