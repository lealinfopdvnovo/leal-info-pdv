import { QaFailure } from './qa-diagnostics.mjs';
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';

export const clientCode = '007';
export const maxPackageBytes = 100 * 1024 * 1024;
const states = new Set(['reservado', 'aguardando', 'disponível', 'instalado', 'falhou']);
const failureCodes = new Set(['download_failed', 'integrity_failed', 'install_failed', 'recovered']);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const versionParts = value => {
  if (typeof value !== 'string' || !/^\d{1,8}(\.\d{1,8}){1,3}$/.test(value))
    throw new Error('invalid_version');
  return value.split('.').map(Number);
};
export function compareVersions(left, right) {
  const a = versionParts(left), b = versionParts(right);
  for (let i = 0; i < 4; i++) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0);
    if (delta) return Math.sign(delta);
  }
  return 0;
}
function canonical(m) {
  if (m.schemaVersion !== 2 || m.clientCode !== clientCode ||
      !/^[a-f0-9]{64}$/.test(m.activationId) || !/^[a-f0-9]{64}$/.test(m.sha256) ||
      !Number.isSafeInteger(m.size) || m.size < 1 || m.size > maxPackageBytes ||
      !Number.isSafeInteger(m.petApiVersion) || m.petApiVersion < 1 ||
      compareVersions(m.minCoreVersion, m.maxCoreVersion) > 0)
    throw new Error('invalid_manifest');
  versionParts(m.petVersion);
  return { schemaVersion:2, clientCode, activationId:m.activationId, petVersion:m.petVersion,
    sha256:m.sha256, size:m.size, minCoreVersion:m.minCoreVersion,
    maxCoreVersion:m.maxCoreVersion, petApiVersion:m.petApiVersion };
}
function signatureKey(key) {
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
    throw new Error('invalid_pet_signing_key_type');
  return { key, dsaEncoding:'ieee-p1363' };
}
export function createManifest(metadata, bytes, privateKey) {
  const manifest = canonical({ ...metadata, schemaVersion:2, clientCode, size:bytes.length, sha256:hash(bytes) });
  return { manifest, signature:sign('sha256', Buffer.from(JSON.stringify(manifest)), signatureKey(privateKey.type === 'private' ? privateKey : createPrivateKey(privateKey))).toString('base64') };
}
export function readManifest(envelope, publicKey, activationId) {
  let manifest;
  try {
    manifest = canonical(envelope.manifest);
    if (Object.keys(envelope.manifest).length !== Object.keys(manifest).length) throw new Error();
  } catch { throw new QaFailure('payload_mismatch'); }
  if (manifest.activationId !== activationId) throw new QaFailure('identity_mismatch');
  if (typeof envelope.signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(envelope.signature))
    throw new QaFailure('signature_format');
  const signature = Buffer.from(envelope.signature,'base64');
  if (signature.length !== 64 || signature.toString('base64') !== envelope.signature)
    throw new QaFailure('signature_format');

  let pem;
  try {
    const key = publicKey?.type === 'public' ? publicKey : createPublicKey(publicKey);
    signatureKey(key); // Validate P-256 without passing the KeyObject to workerd's verify.
    pem = typeof publicKey === 'string' ? publicKey : key.export({type:'spki',format:'pem'});
  } catch { throw new QaFailure('key_mismatch'); }
  let verified;
  try {
    verified = verify('sha256', Buffer.from(JSON.stringify(manifest)),
      {key:pem,dsaEncoding:'ieee-p1363'},signature);
  } catch { throw new QaFailure('manifest_crypto_failed'); }
  if (!verified) throw new QaFailure('payload_mismatch');
  return manifest;
}
export function validatePackage(manifest, bytes) {
  if (bytes.length !== manifest.size || hash(bytes) !== manifest.sha256) throw new Error('integrity_failed');
}
export const compatible = (m, coreVersion, petApiVersion) =>
  m.petApiVersion === petApiVersion && compareVersions(coreVersion,m.minCoreVersion) >= 0 &&
  compareVersions(coreVersion,m.maxCoreVersion) <= 0;

export function panelStatus(record) {
  return {
    pet: states.has(record?.state) ? record.state : 'reservado',
    suspended: record?.suspended === true,
    global: record?.globalDeferred ? 'GLOBAL adiada: PET incompatível' : null,
    globalVersion: record?.globalDeferred?.version ?? null
  };
}

// QA only. Session resolver must revalidate the current signed licence and its client record.
export function pilot({ authorize, store, assets, publicKey, clock = Date.now }) {
  function requirePilot(identity) {
    if (identity?.code !== clientCode || identity.active !== true || identity.source !== 'hotmart' ||
        !/^[a-f0-9]{64}$/.test(identity.activationId)) throw new Error('forbidden');
    return identity;
  }
  const current = async credential => requirePilot(await authorize(credential));
  return {
    async publish(owner, envelope, assetId) {
      if (owner?.owner !== true) throw new Error('forbidden');
      if (typeof assetId !== 'string' || !/^[1-9]\d{0,19}$/.test(assetId)) throw new Error('invalid_asset');
      const identity = requirePilot(await store.getIdentity(clientCode));
      const manifest = readManifest(envelope, publicKey, identity.activationId);
      await store.change(clientCode, record => {
        if (record?.envelope && compareVersions(manifest.petVersion,record.envelope.manifest.petVersion) <= 0)
          throw new Error('version_not_newer');
        return { ...record, state:'disponível', suspended:false, envelope, assetId };
      });
    },
    async suspend(owner) {
      if (owner?.owner !== true) throw new Error('forbidden');
      await store.change(clientCode, record => ({ ...record, suspended:true }));
    },
    async query(credential, installedVersion, currentCore, currentApi) {
      const identity = await current(credential);
      const record = await store.get(clientCode);
      if (record?.suspended || !record?.envelope) return null;
      const m = readManifest(record.envelope, publicKey, identity.activationId);
      return compatible(m,currentCore,currentApi) && compareVersions(m.petVersion,installedVersion) > 0
        ? record.envelope : null;
    },
    async download(credential, petVersion, installedVersion, currentCore, currentApi) {
      const identity = await current(credential);
      const record = await store.get(clientCode);
      if (record?.suspended || !record?.envelope) throw new Error('not_available');
      const m = readManifest(record.envelope,publicKey,identity.activationId);
      if (m.petVersion !== petVersion || compareVersions(petVersion,installedVersion) <= 0 ||
          !compatible(m,currentCore,currentApi)) throw new Error('not_available');
      try { return await assets.open(record.assetId, m); }
      catch (error) {
        if (error instanceof QaFailure) throw error;
        throw new QaFailure('github_release_failed',error?.status);
      }
    },
    async report(credential, petVersion, outcome, code) {
      const identity = await current(credential);
      if (!['instalado','falhou'].includes(outcome) || (outcome === 'falhou' && !failureCodes.has(code)))
        throw new Error('invalid_report');
      await store.change(clientCode, record => {
        if (!record?.envelope) throw new Error('not_available');
        const m = readManifest(record.envelope,publicKey,identity.activationId);
        if (m.petVersion !== petVersion) throw new Error('invalid_report');
        if (record.state === 'instalado' &&
            (outcome === 'falhou' || record.lastReport?.version === petVersion)) return record;
        return { ...record, state:outcome, lastReport:{ version:petVersion, at:clock(),
          ...(outcome === 'falhou' ? { code } : {}) } };
      });
    },
    async checkGlobal(credential, installedEnvelope, targetVersion, targetApi) {
      const identity = await current(credential);
      versionParts(targetVersion);
      if (!Number.isSafeInteger(targetApi) || targetApi < 1) throw new Error('invalid_pet_api');
      const installed = readManifest(installedEnvelope,publicKey,identity.activationId);
      const allowed = compatible(installed,targetVersion,targetApi);
      await store.change(clientCode, record => {
        if (allowed) {
          if (record?.globalDeferred?.version !== targetVersion) return record;
          return { ...record, globalDeferred:null };
        }
        if (record?.globalDeferred?.version === targetVersion &&
            record.globalDeferred.petVersion === installed.petVersion) return record;
        return { ...record, globalDeferred:{ version:targetVersion, petVersion:installed.petVersion,
          reason:'pet_incompatible', at:clock() } };
      });
      return allowed;
    }
  };
}
