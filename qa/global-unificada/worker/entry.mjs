import { createHash, createPublicKey, timingSafeEqual, verify, randomBytes, constants } from 'node:crypto';
import { legacySessions, handleLegacySession } from './legacy-sessions.mjs';
import { RestFirestore } from './reuse/firestore-rest.mjs';
import { exchangeFirebaseToken } from './reuse/firebase-token.mjs';
import { githubAssets } from './reuse/github-assets.mjs';
import sellerPem from './reuse/original-seller-public.pem';
import petPem from '../pet-prod-public/pet-prod-public.pem';

const codePattern = /^[0-9]{3,9}$/;
const hex = /^[a-f0-9]{64}$/;
const digest = value => createHash('sha256').update(value).digest('hex');
const headers = { 'Cache-Control': 'private, no-store' };
const pet = createPublicKey(petPem);
const fingerprint = digest(pet.export({ type: 'spki', format: 'der' }));
const fail = status => new Response(null, { status, headers });
const json = value => Response.json(value, { headers });

let sellerKey;
async function sellerVerifyKey() {
  if (!sellerKey) {
    const der = Buffer.from(sellerPem.replace(/-----[^-]+-----/g,'').replace(/\s+/g,''), 'base64');
    sellerKey = await crypto.subtle.importKey('spki', der, {name:'RSA-PSS', hash:'SHA-256'}, false, ['verify']);
  }
  return sellerKey;
}

async function readLicense(value, now) {
  try {
    const e = JSON.parse(value);
    const bytes = Buffer.from(e.Payload, 'base64');
    const ok = await crypto.subtle.verify({name:'RSA-PSS', saltLength:32}, await sellerVerifyKey(),
      Buffer.from(e.Signature, 'base64'), bytes);
    if (!ok) return null;
    const t = JSON.parse(bytes);
    if (!codePattern.test(t.ClientCode) || t.Active !== true || !Number.isSafeInteger(t.Revision) ||
        t.Revision < 1 || !['standard','plus','pro'].includes(t.Plan) ||
        (t.ExpiresUtc != null && !(Date.parse(t.ExpiresUtc) > now))) return null;
    return t;
  } catch { return null; }
}

function version(value) {
  if (typeof value !== 'string' || !/^\d{1,8}(?:\.\d{1,8}){1,3}$/.test(value)) return null;
  const v = value.split('.').map(Number);
  while (v.length < 4) v.push(0);
  return v;
}

function compare(a, b) {
  for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return Math.sign(a[i] - b[i]);
  return 0;
}

function manifest(envelope, identity) {
  const m = envelope?.manifest;
  if (!m || Object.keys(m).length !== 9 || m.schemaVersion !== 2 || m.clientCode !== identity.clientCode ||
      m.activationId !== identity.activationId || !hex.test(m.sha256) ||
      !Number.isSafeInteger(m.size) || m.size < 1 || m.size > 100 * 1024 * 1024 ||
      !Number.isSafeInteger(m.petApiVersion) || m.petApiVersion < 1 ||
      !version(m.petVersion) || !version(m.minCoreVersion) || !version(m.maxCoreVersion))
    return null;
  const canonical = {
    schemaVersion:2, clientCode:m.clientCode, activationId:m.activationId, petVersion:m.petVersion,
    sha256:m.sha256, size:m.size, minCoreVersion:m.minCoreVersion, maxCoreVersion:m.maxCoreVersion,
    petApiVersion:m.petApiVersion
  };
  if (!version(canonical.maxCoreVersion) || compare(version(m.minCoreVersion), version(canonical.maxCoreVersion)) > 0 ||
      typeof envelope.signature !== 'string') return null;
  const signature = Buffer.from(envelope.signature, 'base64');
  return signature.length === 64 && verify('sha256', Buffer.from(JSON.stringify(canonical)),
    { key:petPem, dsaEncoding:'ieee-p1363' }, signature) ? canonical : null;
}

async function readBody(request) {
  if (!request.body || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 24576) { await reader.cancel(); return null; }
      text += decoder.decode(value, {stream:true});
    }
    return JSON.parse(text + decoder.decode());
  } catch { return null; }
  finally { reader.releaseLock(); }
}

function datastore(env) {
  let token, expiresAt = 0, pending;
  const db = new RestFirestore({project:env.PET_PROD_FIREBASE_PROJECT_ID, token:async () => {
    if (token && expiresAt > Date.now()) return token;
    pending ??= exchangeFirebaseToken(env.PET_PROD_FIREBASE_WEB_API_KEY,env.PET_PROD_FIREBASE_REFRESH_TOKEN)
      .then(data => {
        token = data.id_token;
        expiresAt = Date.now() + Math.max(0, Number(data.expires_in) - 90) * 1000;
        return token;
      }).finally(() => { pending = null; });
    return pending;
  }});
  const original = db.request.bind(db);
  db.request = async (suffix, body, method) => {
    try { return await original(suffix, body, method); }
    catch (e) {
      console.log('pet_firestore_fail', method ?? 'POST', String(suffix).split('?')[0].replace(/[A-Za-z0-9_-]{32,}/g,'<id>'),
        e?.status ?? '', body?.writes ? body.writes.map(w => (w.update?.name ?? '').split('/documents/')[1]?.replace(/[A-Za-z0-9_-]{32,}/g,'<id>') + ':' + Object.keys(w.update?.fields ?? {}).join('+')).join(';') : '');
      throw e;
    }
  };
  return db;
}

function createWorker(db, env) {
  const namespace = env.PET_PROD_MODE === "homologation" ? "petProdHomologation" : "petProd";
  const get = async path => (await db.doc(path).get()).data();
  // Firebase end-user tokens cannot open REST transactions (beginTransaction -> 403); write directly with preconditions.
  const commit = writes => db.request(':commit', {writes});
  const set = async (path, value) => commit([db.write(db.doc(path), value, 'create')]);
  const devicePath = (code, fp) => 'petProdDevices/' + code + '/keys/' + fp;
  const legacy = legacySessions({
    approvedDevice: (code, fp) => get(devicePath(code, fp)),
    verifyLicense: async raw => {
      const t = await readLicense(raw, Date.now());
      const customer = t ? await get('clients/' + t.ClientCode) : null;
      if (!customer || customer.active !== true || customer.retirementStatus === 'aposentado' || customer.lastRevision !== t.Revision) return null;
      return t && { code:t.ClientCode, active:t.Active, serial:t.ServerSerial, activationBinding:t.ActivationBinding,
        revision:t.Revision, expiresAt:t.ExpiresUtc ? Date.parse(t.ExpiresUtc) : null };
    },
    putChallenge: (id, item) => set((namespace + 'Challenges/') + id, item),
    takeChallenge: async (code,id) => {
      const ref = db.doc((namespace + 'Challenges/') + id);
      const challenge = await get((namespace + 'Challenges/') + id);
      if (challenge?.code !== code) return null;
      await commit([{delete: ref.name, currentDocument:{exists:true}}]);
      return challenge;
    },
    putSession: (code,hash,item) => set((namespace + 'LegacySessions/') + code + '/tokens/' + hash,item),
    getSession: (code,hash) => get((namespace + 'LegacySessions/') + code + '/tokens/' + hash)
  });
  async function emailLicense(code,id) {
    const [activation, customer] = await Promise.all([get('activationKeys/' + id), get('clients/' + code)]);
    const t = activation?.enabled === true ? await readLicense(activation.signedLicense,Date.now()) : null;
    const checks = { activation:!!activation, enabled:activation?.enabled === true, license:!!t,
      code:t?.ClientCode === code, serial:t?.ServerSerial === 'EMAIL1-' + id,
      binding:t?.ActivationBinding === 'email-serial-v1',
      customer:!!customer, active:customer?.active === true, notRetired:customer?.retirementStatus !== 'aposentado', plan:customer?.plan === t?.Plan, published:customer?.publishedActivationId === id,
      revision:customer?.lastRevision === t?.Revision, email:customer?.email === t?.LicensedEmail };
    const failed = Object.keys(checks).filter(k => !checks[k]);
    if (failed.length) { console.log('pet_email_license_rejected', code, failed.join(',')); return null; }
    return t;
  }
  async function authorize(code,raw) {
    if (!raw?.startsWith('Bearer ' + code + '.')) return null;
    const bearer = raw.slice(7);
    const token = bearer.slice(code.length + 1);
    if (hex.test(token)) {
      const s = await get('companySyncSessions/' + code);
      if (!s || !hex.test(s.activationId) || !hex.test(s.tokenHash) || s.expiresAt <= Date.now() ||
          !timingSafeEqual(Buffer.from(digest(token),'hex'),Buffer.from(s.tokenHash,'hex'))) return null;
      const t = await emailLicense(code,s.activationId);
      return t?.Revision === s.revision ? {clientCode:code,activationId:s.activationId} : null;
    }
    const old = await legacy.authorize(code,bearer);
    if (old) return old;
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const s = await get((namespace + 'EmailSessions/') + code + '/tokens/' + digest(token));
    if (!s || !hex.test(s.activationId) || !Number.isSafeInteger(s.expiresAt) ||
        s.expiresAt <= Math.floor(Date.now()/1000)) return null;
    const t = await emailLicense(code,s.activationId);
    return t?.Revision === s.revision ? {clientCode:code,activationId:s.activationId} : null;
  }

  async function emailSession(code,body) {
    if (typeof body?.email !== 'string' || typeof body.serial !== 'string' ||
        body.email.length > 254 || body.serial.length > 40) return fail(403);
    const email = body.email.trim().toLowerCase();
    const serial = body.serial.trim().toUpperCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(email) || !/^LEAL-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(serial)) {
      console.log('pet_email_session_rejected', code, 'formato'); return fail(403);
    }
    const activationId = digest('LEAL-EMAIL-SERIAL-V1\n' + email + '\n' + serial);
    const license = await emailLicense(code,activationId);
    if (!license || license.LicensedEmail !== email) {
      console.log('pet_email_session_rejected', code, license ? 'email' : 'licenca'); return fail(403);
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = Math.floor(Math.min(Date.now() + 300000, license.ExpiresUtc ? Date.parse(license.ExpiresUtc) : Infinity)/1000);
    await set((namespace + 'EmailSessions/') + code + '/tokens/' + digest(token),{activationId,revision:license.Revision,expiresAt});
    return json({clientCode:code,activationId,token,expiresAt});
  }

  return async request => {
    const url = new URL(request.url);
    const match = /^\/clients\/([0-9]{3,9})\/pet\/(version\.json|download|report|session\/email|session\/challenge|session\/complete)$/.exec(url.pathname);
    if (!match) return fail(404);
    const [,code,action] = match;
    if (request.method !== (action === 'version.json' ? 'GET' : 'POST')) return fail(405);
    if (action === 'session/email') return emailSession(code,await readBody(request));
    if (action.startsWith('session/')) return handleLegacySession(request,legacy);
    const identity = await authorize(code,request.headers.get('authorization'));
    if (!identity) return fail(403);

    const scope = env.PET_PROD_MODE === 'homologation' ? 'petProdHomologation' : 'petProdOffers';
    const record = await get(scope + '/' + code);
    const m = record?.suspended === false ? manifest(record.envelope,identity) : null;
    if (action === 'report') {
      const input = await readBody(request);
      if (!m || input?.version !== m.petVersion || input.outcome !== 'instalado') return fail(409);
      const receipt = { clientCode:code, activationId:identity.activationId, version:m.petVersion, digest:m.sha256 };
      const ref = db.doc(scope + 'Receipts/' + code + '/items/' + digest(JSON.stringify(receipt)));
      try { await commit([db.write(ref,{...receipt,installedAt:Date.now()},'create')]); }
      catch (e) { if (e?.status !== 409 && e?.status !== 400) throw e; }
      return json({ok:true});
    }
    const input = action === 'version.json'
      ? { installedVersion:url.searchParams.get('installed'),core:url.searchParams.get('core'),api:Number(url.searchParams.get('api')) }
      : await readBody(request);
    const current = version(input?.installedVersion), core = version(input?.core);
    const available = m && current && core && m.petApiVersion === input.api &&
      compare(version(m.petVersion),current)>0 && compare(core,version(m.minCoreVersion))>=0 &&
      compare(core,version(m.maxCoreVersion))<=0;
    if (action === 'version.json')
      return json(available ? {SchemaVersion:2,Component:'PET',TargetClientCode:code,SignedManifest:record.envelope} : null);
    if (!available || input.version !== m.petVersion || !/^[1-9][0-9]{0,19}$/.test(record.assetId)) return fail(409);
    return githubAssets({ repository:env.PET_PROD_ASSET_REPOSITORY, token:env.PET_PROD_GITHUB_READ_TOKEN,
      expiresAt:env.PET_PROD_GITHUB_TOKEN_EXPIRES_AT }).open(record.assetId,m);
  };
}

let worker;
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET')
      return json({service:'leal-pdv-pet-prod',enabled:env.PET_PROD_ENABLED === 'true'});
    if (env.PET_PROD_ENABLED !== 'true' || !['production','homologation'].includes(env.PET_PROD_MODE) ||
        env.PET_PROD_PUBLIC_KEY_SPKI_SHA256 !== fingerprint)
      return fail(404);
    try {
      worker ??= createWorker(datastore(env),env);
      return await worker(request);
    } catch (e) { console.log('pet_worker_error', new URL(request.url).pathname, e?.message, e?.status ?? ''); return fail(503); }
  }
};
