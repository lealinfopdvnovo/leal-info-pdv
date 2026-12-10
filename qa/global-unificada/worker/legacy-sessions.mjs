import { createHash, createPublicKey, randomBytes, verify, constants } from 'node:crypto';

const codePattern = /^[0-9]{3,9}$/;
const hex = bytes => randomBytes(bytes).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const seconds = value => Math.floor(value / 1000);

function publicFingerprint(pem) {
  if (typeof pem !== 'string' || pem.length > 4096) return null;
  const key = createPublicKey(pem);
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048) return null;
  return hash(key.export({ format: 'der', type: 'spki' }));
}

export function legacyActivationId(code, serial) {
  return hash('LEAL-PET-LEGACY-V1\n' + code + '\n' + serial);
}

// Adapters use the approved production licence/device registry and durable storage.
// takeChallenge must atomically return and delete the challenge in a single operation.
export function legacySessions({ approvedDevice, verifyLicense, putChallenge, takeChallenge, putSession, getSession, clock = Date.now }) {
  async function entitlement(code, signedLicense, fingerprint, now) {
    const terms = await verifyLicense(signedLicense);
    if (terms?.code !== code || terms.active !== true || terms.activationBinding ||
        typeof terms.serial !== 'string' || !terms.serial || !Number.isSafeInteger(terms.revision) ||
        terms.revision < 1 || (terms.expiresAt != null && terms.expiresAt <= now))
      return null;
    const record = await approvedDevice(code, fingerprint);
    if (!record || record.active !== true || record.serial !== terms.serial ||
        record.licenseRevision !== terms.revision) return null;
    return { terms, record };
  }

  return {
    async challenge(code, body) {
      if (typeof code !== 'string' || !codePattern.test(code) || typeof body?.signedLicense !== 'string' || body.signedLicense.length > 16000)
        return null;
      let fingerprint;
      try { fingerprint = publicFingerprint(body.publicKey); } catch { return null; }
      if (!fingerprint) return null;
      const now = clock();
      const allowed = await entitlement(code, body.signedLicense, fingerprint, now);
      if (!allowed || publicFingerprint(allowed.record.publicKey) !== fingerprint) return null;

      const id = hex(16);
      const nonce = hex(32);
      const activationId = legacyActivationId(code, allowed.terms.serial);
      await putChallenge(id, {
        code, nonce, activationId, fingerprint, revision: allowed.terms.revision, licenseExpiresAt: allowed.terms.expiresAt ?? null,
        expiresAt: Math.min(now + 60_000, allowed.terms.expiresAt ?? Infinity)
      });
      return { id, nonce };
    },

    async authorize(code, bearer) {
      if (typeof code !== 'string' || !codePattern.test(code) || typeof bearer !== 'string')
        return null;
      const [boundCode, token, extra] = bearer.split('.');
      if (boundCode !== code || extra !== undefined || !/^[A-Za-z0-9_-]{43}$/.test(token ?? ''))
        return null;
      const session = await getSession(code, hash(token));
      const now = clock();
      if (!session || !Number.isSafeInteger(session.expiresAt) || session.expiresAt <= seconds(now))
        return null;
      const record = await approvedDevice(code, session.fingerprint);
      if (!record || record.active !== true || record.licenseRevision !== session.revision ||
          (record.expiresAt != null && record.expiresAt <= now) ||
          publicFingerprint(record.publicKey) !== session.fingerprint ||
          legacyActivationId(code, record.serial) !== session.activationId)
        return null;
      return { clientCode: code, activationId: session.activationId };
    },

    async complete(code, body) {
      if (typeof code !== 'string' || !codePattern.test(code) || !/^[a-f0-9]{32}$/.test(body?.challengeId) ||
          typeof body?.signature !== 'string' || !/^[A-Za-z0-9+/]{300,1400}={0,2}$/.test(body.signature))
        return null;
      const now = clock();
      const challenge = await takeChallenge(code, body.challengeId);
      if (!challenge || challenge.code !== code || challenge.expiresAt <= now) return null;
      const record = await approvedDevice(code, challenge.fingerprint);
      if (!record || record.active !== true || record.licenseRevision !== challenge.revision ||
          (record.expiresAt != null && record.expiresAt <= now) ||
          publicFingerprint(record.publicKey) !== challenge.fingerprint ||
          legacyActivationId(code, record.serial) !== challenge.activationId)
        return null;

      const proof = ['LEAL-PET-LEGACY-PROOF-V1', code, challenge.activationId, body.challengeId, challenge.nonce].join('\n');
      const valid = verify('sha256', Buffer.from(proof), {
        key: record.publicKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32
      }, Buffer.from(body.signature, 'base64'));
      if (!valid) return null;
      const token = randomBytes(32).toString('base64url');
      const expiresAt = seconds(Math.min(now + 5 * 60_000, challenge.licenseExpiresAt ?? Infinity, record.expiresAt ?? Infinity));
      await putSession(code, hash(token), {
        activationId: challenge.activationId, fingerprint: challenge.fingerprint,
        revision: challenge.revision, expiresAt
      });
      return { clientCode: code, activationId: challenge.activationId, token, expiresAt };
    }
  };
}

export async function handleLegacySession(request, service) {
  const match = /^\/clients\/([0-9]{3,9})\/pet\/session\/(challenge|complete)$/.exec(new URL(request.url).pathname);
  if (!match) return null;
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '') || !request.body)
    return new Response(null, { status: 400, headers });
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let json = '';
  let body;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 24576) {
        await reader.cancel();
        return new Response(null, { status: 413, headers });
      }
      json += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(json + decoder.decode());
  } catch {
    return new Response(null, { status: 400, headers });
  } finally {
    reader.releaseLock();
  }
  const result = await service[match[2]](match[1], body);
  return result ? Response.json(result, { headers }) : new Response(null, { status: 403, headers });
}
