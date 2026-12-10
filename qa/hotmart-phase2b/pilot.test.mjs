import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createManifest, readManifest, panelStatus, pilot, validatePackage } from './pilot.mjs';
import { githubAssets, githubTokenHealth } from './github-assets.mjs';

test('QA 007: assinatura, identidade, painel, suspensão e adiamento GLOBAL', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve:'prime256v1' });
  const activationId = 'a'.repeat(64);
  const identity = { code:'007', active:true, source:'hotmart', activationId, plan:'standard' };
  const bytes = Buffer.from('synthetic QA payload');
  const envelope = createManifest({ activationId, petVersion:'1.1', minCoreVersion:'10.469',
    maxCoreVersion:'10.470', petApiVersion:2 },bytes,privateKey);
  assert.throws(() => readManifest({...envelope, manifest:{...envelope.manifest, plan:'plus'}},publicKey,activationId));
  assert.throws(() => readManifest(envelope,publicKey,'b'.repeat(64)));
  assert.throws(() => validatePackage(envelope.manifest,Buffer.from('alterado')), /integrity_failed/);
  let record = {state:'aguardando'};
  const api = pilot({ publicKey,
    authorize:async credential => ({...identity,code:credential}),
    store:{getIdentity:async () => identity, get:async () => record,
      change:async (code,update) => {assert.equal(code,'007');record=update(record);} },
    assets:{open:(id,m) => {assert.equal(id,'123');assert.equal(m.petVersion,'1.1');return bytes;}} });
  await assert.rejects(api.publish(null,envelope,'123'),/forbidden/);
  await api.publish({owner:true},envelope,'123');
  await assert.rejects(api.publish({owner:true},envelope,'123'),/version_not_newer/);
  await assert.rejects(api.query('005','0.0','10.469',2),/forbidden/);
  assert.equal(await api.query('007','0.0','10.469',2),envelope);
  assert.equal(await api.query('007','1.1','10.469',2),null);
  assert.equal(await api.download('007','1.1','0.0','10.469',2),bytes);
  await api.report('007','1.1','instalado');
  assert.equal(panelStatus(record).pet,'instalado');
  assert.equal(await api.checkGlobal('007',envelope,'10.471',3),false);
  assert.equal(panelStatus(record).global,'GLOBAL adiada: PET incompatível');
  assert.equal(panelStatus(record).globalVersion,'10.471');
  await api.suspend({owner:true});
  assert.equal(await api.query('007','0.0','10.469',2),null);
  await assert.rejects(api.download('007','1.1','0.0','10.469',2),/not_available/);
});

test('relay performs private download without passing GitHub token to the redirected host', async () => {
  const adapter = githubAssets({repository:'qa/private-artifacts',token:'mock-token',expiresAt:'2027-01-01T00:00:00Z',clock:() => Date.UTC(2026,11,1),
    fetcher:async (url, options) => {
      if (String(url).startsWith('https://api.github.com/')) {
        assert.equal(options.headers.Authorization,'Bearer mock-token');
        assert.equal(options.headers['User-Agent'],'leal-pdv-pet-qa-007');
        assert.equal(options.headers['X-GitHub-Api-Version'],'2022-11-28');
        assert.equal(options.headers.Accept,'application/octet-stream');
        return new Response(null,{status:302,headers:{location:'https://release-assets.githubusercontent.com/blob'}});
      }
      assert.equal(options.headers,undefined);
      assert.equal(options.redirect,'manual');
      return new Response('abc');
    } });
  assert.equal(await (await adapter.open('123',{size:3})).text(),'abc');
  await assert.rejects((await adapter.open('123',{size:2})).text(),/integrity_failed/);
});

test('vencimento do token fino avisa abaixo de 30 dias e bloqueia se expirado', async () => {
  const date = '2027-01-01T00:00:00Z';
  assert.equal(githubTokenHealth(date,() => Date.UTC(2026,11,2)).status,'ok');
  assert.equal(githubTokenHealth(date,() => Date.UTC(2026,11,3)).status,'expires_soon');
  assert.equal(githubTokenHealth('2026-02-30T00:00:00Z').status,'expiration_unconfigured');
  const expired = githubAssets({repository:'qa/private-artifacts',token:'fixture',
    expiresAt:date,clock:() => Date.UTC(2027,0,1),fetcher:() => assert.fail('unexpected fetch')});
  assert.equal(expired.health().status,'expired');
  await assert.rejects(expired.open('123',{size:3}),/github_token_unavailable/);
});

test('sessão 007 e Firestore: nenhum outro cliente ou documento pode ser escrito', async () => {
  const { sessionResolver } = await import('./session.mjs');
  const { qaFirestore } = await import('./qa-firestore.mjs');
  const { qaRoutes } = await import('./qa-routes.mjs');
  const { createHash } = await import('node:crypto');
  const token = 'b'.repeat(64);
  const aid = 'a'.repeat(64);
  const records = new Map([
    ['companySyncSessions/007',{tokenHash:createHash('sha256').update(token).digest('hex'),
      activationId:aid,revision:1,expiresAt:2000}],
    ['activationKeys/'+aid,{enabled:true}]
  ]);
  const reads = [];
  const store = {get:async path => {
    reads.push(path);
    assert.ok(records.has(path),'Unexpected document: '+path);
    return records.get(path);
  }};
  const authorize = sessionResolver({store,clock:()=>1000,
    licenseTerms:async item=>item?.enabled ? { ClientCode:'007', Active:true,
      ActivationBinding:'email-serial-v1',DistributionProfile:'universal-v1',Revision:1,
      LicensedEmail:'fixture@example.invalid',Plan:'standard' } : null});
  const auth = 'Bearer 007.'+token;
  assert.equal((await authorize(auth)).code,'007');
  assert.deepEqual(reads,['companySyncSessions/007','activationKeys/'+aid]);
  assert.equal(await authorize('Bearer 006.'+token),null);
  assert.equal(await authorize('Bearer 007.'+'c'.repeat(64)),null);
  const written = [];
  const adapter = qaFirestore({resolveOwnerIdentity:()=>authorize(auth),db:{
    doc:path=>({path,get:async()=>({data:()=>records.get(path)})}),
    request:async (path,body,method) => {
      assert.equal(path.split('?')[0],'/petQaPhase2B/007');
      if (method === 'GET') throw Object.assign(new Error('missing'),{status:404});
      assert.equal(method,'PATCH');
      const params = new URLSearchParams(path.split('?')[1]);
      assert.equal(params.get('currentDocument.exists'),'false');
      written.push(path.split('?')[0].slice(1));
      records.set('petQaPhase2B/007',{state:body.fields.state.stringValue});
    }
  }});
  await adapter.change('007',()=>({state:'instalado'}));
  await assert.rejects(adapter.change('001',()=>({state:'instalado'})),/forbidden/);
  assert.deepEqual(written,['petQaPhase2B/007']);
  const routes = qaRoutes({store:adapter,ownerAuthorized:async value=>value==='Bearer owner',
    pilot:{download:async()=>{throw new Error('not_available');}}});
  const panel = await routes(new Request('https://example.invalid/qa/pet/007/panel',
    {headers:{authorization:'Bearer owner'}}));
  assert.equal((await panel.json()).pet,'instalado');
  const rejected = await routes(new Request('https://example.invalid/qa/pet/007/download',
    {method:'POST',body:'{}'}));
  assert.equal(rejected.status,404);
  records.get('companySyncSessions/007').revision = 2;
  assert.equal(await authorize(auth),null);
});

test('alteração de campo permitido no manifesto invalida a assinatura', () => {
  const {privateKey,publicKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const activationId = 'a'.repeat(64);
  const envelope = createManifest({activationId,petVersion:'1.0',minCoreVersion:'10.469',
    maxCoreVersion:'10.470',petApiVersion:2},Buffer.from('QA'),privateKey);
  const changed = {...envelope,manifest:{...envelope.manifest,maxCoreVersion:'99.99'}};
  assert.throws(()=>readManifest(changed,publicKey,activationId),/payload_mismatch/);
});

test('Firebase sends the fixed Referer and logs only the stage, code and HTTP status', async t => {
  const { exchangeFirebaseToken } = await import('./firebase-token.mjs');
  const { qaRoutes } = await import('./qa-routes.mjs');
  const { firestoreStep } = await import('./qa-diagnostics.mjs');
  const failures = [
    () => exchangeFirebaseToken('private-fixture','refresh-fixture',async (url,options) => {
      assert.equal(new URL(url).hostname,'securetoken.googleapis.com');
      assert.equal(options.headers.Referer,'https://novo-91da7436.web.app/');
      assert.equal(options.redirect,'manual');
      return new Response('secret response details',{status:403});
    }),
    () => firestoreStep(async () => {throw Object.assign(new Error('sensitive data'),{status:403});},
      'firestore_session_failed','firestore_session_denied')
  ];
  const logs = t.mock.method(console,'error',() => {});
  for (const query of failures) {
    const invoke = qaRoutes({pilot:{query}});
    const response = await invoke(new Request('https://qa.invalid/qa/pet/007/query',{method:'POST',
      headers:{authorization:'Bearer 007.fixture'},body:'{}'}));
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:'pet_qa_unavailable'});
  }
  assert.deepEqual(logs.mock.calls.map(call=>call.arguments),[
    ['pet_qa_request_failed','query',{stage:'firebase_token',code:'firebase_token_exchange_failed',upstreamStatus:403}],
    ['pet_qa_request_failed','query',{stage:'firestore_session',code:'firestore_session_denied',upstreamStatus:403}]
  ]);
});

test('Firebase trims credentials and only emits recognized Google messages', async () => {
  const { exchangeFirebaseToken } = await import('./firebase-token.mjs');
  const { safeDiagnostic } = await import('./qa-diagnostics.mjs');
  for(const message of ['INVALID_REFRESH_TOKEN','USER_DISABLED','TOKEN_EXPIRED','secret at user@example.invalid']) {
    await assert.rejects(exchangeFirebaseToken(' fixture-key \n',' fixture-token \r\n',async (url,options) => {
      assert.equal(new URL(url).searchParams.get('key'),'fixture-key');
      assert.equal(new URLSearchParams(options.body).get('refresh_token'),'fixture-token');
      return Response.json({error:{message}},{status:400});
    }), error => {
      const expected = { stage:'firebase_token', code:'firebase_token_exchange_failed', upstreamStatus:400 };
      if (!message.includes(' ')) expected.googleMessage = message;
      assert.deepEqual(safeDiagnostic(error),expected);
      return true;
    });
  }
});

test('POST receipt retries a compare-and-set conflict and duplicate success needs no write', async () => {
  const {qaFirestore} = await import('./qa-firestore.mjs');
  const {qaRoutes} = await import('./qa-routes.mjs');
  const {encode} = await import('../hotmart-automation/cloudflare/firestore-rest.mjs');
  const {privateKey,publicKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const activationId='a'.repeat(64);
  const envelope=createManifest({activationId,petVersion:'1.1',minCoreVersion:'10.469',
    maxCoreVersion:'10.470',petApiVersion:2},Buffer.from('test'),privateKey);
  const fields = {envelope:encode(envelope),state:encode('disponível')};
  const stamp = '2026-12-10T03:47:25.000000Z';
  let patches=0;
  const storage = qaFirestore({db:{request:async (path,body,method)=>{
    assert.equal(path.split('?')[0],'/petQaPhase2B/007');
    if(method==='GET') return {fields,updateTime:stamp};
    assert.equal(method,'PATCH');
    const query=new URLSearchParams(path.split('?')[1]);
    assert.equal(query.get('currentDocument.updateTime'),stamp);
    assert.deepEqual(query.getAll('updateMask.fieldPaths'),['state','lastReport']);
    patches++;
    if(patches===1)throw Object.assign(new Error('conflict'),{status:412});
    Object.assign(fields,body.fields);
    return {};
  }}});
  const service=pilot({authorize:async () => ({code:'007',active:true,source:'hotmart',activationId}),
    store:storage,publicKey});
  const route=qaRoutes({pilot:service});
  const receipt=()=>route(new Request('https://qa.invalid/qa/pet/007/report',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({version:'1.1',outcome:'instalado'})}));
  assert.equal((await receipt()).status,204);
  assert.equal(fields.state.stringValue,'instalado');
  assert.equal(patches,2);
  assert.equal((await receipt()).status,204);
  assert.equal(patches,2);
});

test('authenticated schema v2 feed exists only for DLL pilot 007', async () => {
  const {qaRoutes} = await import('./qa-routes.mjs');
  const envelope={manifest:{clientCode:'007',petVersion:'1.3',sha256:'a'.repeat(64),
    petApiVersion:1,minCoreVersion:'10.469',maxCoreVersion:'10.469'},signature:'fixture'};
  const route=qaRoutes({pilot:{query:async (auth,installed,core,api)=>{
    assert.equal(auth,'Bearer 007.fixture');
    assert.deepEqual([installed,core,api],['1.0','10.469',1]);
    return envelope;
  }}});
  const options={headers:{authorization:'Bearer 007.fixture'}};
  const r=await route(new Request('https://qa.invalid/clients/007/pet/version.json?installed=1.0&core=10.469&api=1',options));
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{SchemaVersion:2,Component:'PET',TargetClientCode:'007',Version:'1.3',
    Sha256:'a'.repeat(64),PetApiVersion:1,MinGlobalVersion:'10.469',MaxGlobalVersionExclusive:'10.470',
    PackageUrl:'https://qa.invalid/qa/pet/007/download',SignedManifest:envelope});
  assert.equal((await route(new Request('https://qa.invalid/clients/006/pet/version.json',options))).status,404);
});
