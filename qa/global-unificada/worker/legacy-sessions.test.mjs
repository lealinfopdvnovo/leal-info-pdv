import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign, constants } from 'node:crypto';
import { legacyActivationId, legacySessions, handleLegacySession } from './legacy-sessions.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = publicKey.export({ format: 'pem', type: 'spki' });
const fingerprint = createHash('sha256').update(publicKey.export({ format: 'der', type: 'spki' })).digest('hex');
const challenges = new Map();
const sessions = new Map();
let now = 1_800_000_000_000;
const record = { active: true, serial: '001-fixture', licenseRevision: 3, publicKey: pem };
const service = legacySessions({
  approvedDevice: async (code, fp) => code === '001' && fp === fingerprint ? record : null,
  verifyLicense: async value => value === 'verified-fixture' ? {
    code: '001', active: true, serial: record.serial, revision: 3, expiresAt: now + 60_000
  } : null,
  putChallenge: async (id, challenge) => challenges.set(id, challenge),
  takeChallenge: async (code, id) => {
    const challenge = challenges.get(id);
    if (challenge?.code !== code) return null;
    challenges.delete(id);
    return challenge;
  },
  putSession: async (code, tokenHash, session) => sessions.set(code + ':' + tokenHash, session),
  getSession: async (code, tokenHash) => sessions.get(code + ':' + tokenHash),
  clock: () => now
});
const payload = { signedLicense: 'verified-fixture', publicKey: pem };
assert.equal(await service.challenge('007', payload), null);
assert.equal(await service.challenge('001', { ...payload, signedLicense: 'unverified' }), null);
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'pem' });
assert.equal(await service.challenge('001', { ...payload, publicKey: stranger }), null);
const activationId = legacyActivationId('001', record.serial);
function proof({ id, nonce }) {
  const message = ['LEAL-PET-LEGACY-PROOF-V1','001',activationId,id,nonce].join('\n');
  return { challengeId: id, signature: sign('sha256', Buffer.from(message), {
    key: privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32
  }).toString('base64') };
}
const challenge = await service.challenge('001', payload);
assert.ok(challenge);
const request = proof(challenge);
assert.equal(await service.complete('007', request), null);
const issued = await service.complete('001', request);
assert.equal(issued.activationId, activationId);
assert.ok(sessions.has('001:' + createHash('sha256').update(issued.token).digest('hex')));
assert.equal(await service.complete('001', request), null);
assert.deepEqual(await service.authorize('001', '001.' + issued.token), { clientCode: '001', activationId });
assert.equal(await service.authorize('007', '001.' + issued.token), null);
const expired = proof(await service.challenge('001', payload));
now += 61_000;
assert.equal(await service.complete('001', expired), null);
const revoked = proof(await service.challenge('001', payload));
record.active = false;
assert.equal(await service.complete('001', revoked), null);
assert.equal(await service.authorize('001', '001.' + issued.token), null);
const route = 'https://pet.example/clients/001/pet/session/challenge';
assert.equal((await handleLegacySession(new Request(route), service)).status, 405);
assert.equal((await handleLegacySession(new Request(route,{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(24600)}),service)).status,413);
console.log('PASS legacy PET enrollment, proof, replay, expiry and revocation');
