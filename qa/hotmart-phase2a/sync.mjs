import { createHash, randomBytes, verify, constants } from 'node:crypto';

const binding = 'email-serial-v1';
const digest = value => createHash('sha256').update(value).digest('hex');
const codePattern = /^\d{3,9}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
const failure = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
const json = value => Response.json(value, { headers: { 'Cache-Control': 'no-store' } });
const hasOnly = (value, keys) =>
  value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let bytes = 0;
  let text = '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 2048) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function activationProof(body) {
  if (!hasOnly(body, ['email', 'serial']) ||
      typeof body.email !== 'string' || typeof body.serial !== 'string') return null;
  const email = body.email.trim().toLowerCase();
  const serial = body.serial.trim().toUpperCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^LEAL-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(serial)) return null;
  return { email, id: digest('LEAL-EMAIL-SERIAL-V1\n' + email + '\n' + serial) };
}

function licenseTerms(record, activationId, publicKey, now) {
  if (record?.enabled !== true) return null;
  try {
    const envelope = JSON.parse(record.signedLicense);
    const payload = Buffer.from(envelope.Payload, 'base64');
    const signature = Buffer.from(envelope.Signature, 'base64');
    if (!verify('sha256', payload, {
      key: publicKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32
    }, signature)) return null;
    const terms = JSON.parse(payload);
    if (terms.ActivationBinding !== binding || terms.ServerSerial !== 'EMAIL1-' + activationId ||
        terms.Active !== true || terms.DistributionProfile !== 'universal-v1' ||
        typeof terms.ClientCode !== 'string' || !codePattern.test(terms.ClientCode) ||
        !['standard', 'plus', 'pro'].includes(terms.Plan) ||
        !Number.isSafeInteger(terms.Revision) || terms.Revision <= 0 ||
        (terms.ExpiresUtc != null && !(Date.parse(terms.ExpiresUtc) > now))) return null;
    return terms;
  } catch { return null; }
}

const validClient = (client, id, terms) => client?.active === true &&
  client.source === 'hotmart' && client.publishedActivationId === id &&
  client.lastRevision === terms.Revision && client.email === terms.LicensedEmail &&
  client.plan === terms.Plan;

// Store contract: get(path), set(path, fields, merge), transaction(callback).
// The staging host supplies its own key and datastore; there is no production binding.
export function companySync({ store, publicKey, clock = Date.now }) {
  return async request => {
    const path = new URL(request.url).pathname;
    if (path !== '/qa/phase2a/reserve' && path !== '/qa/phase2a/company') return failure(404);
    if (request.method !== 'POST') return failure(405);
    const body = await readBody(request);
    if (!body) return failure(400);

    try {
      if (path.endsWith('/reserve')) {
        const proof = activationProof(body);
        if (!proof) return failure(400);
        const token = randomBytes(32).toString('hex');
        const result = await store.transaction(async tx => {
          const terms = licenseTerms(await tx.get('activationKeys/' + proof.id), proof.id, publicKey, clock());
          if (!terms || terms.LicensedEmail !== proof.email) return null;
          const code = terms.ClientCode;
          const client = await tx.get('clients/' + code);
          const channelPath = 'clients/' + code + '/pet/channel';
          const channel = await tx.get(channelPath);
          if (!validClient(client, proof.id, terms)) return null;
          if (!channel) {
            tx.set(channelPath, { clientCode: code, state: 'reserved', createdAt: clock() }, false);
            tx.set('clients/' + code, { petProvisioning: 'reserved' }, true);
          }
          tx.set('companySyncSessions/' + digest(token), {
            clientCode: code, activationId: proof.id, revision: terms.Revision,
            expiresAt: clock() + 30 * 24 * 60 * 60 * 1000
          }, false);
          return { clientCode: code, token };
        });
        return result ? json(result) : failure(403);
      }

      const match = /^Bearer (\d{3,9})\.([a-f0-9]{64})$/.exec(request.headers.get('Authorization') ?? '');
      if (!match) return failure(401);
      if (!hasOnly(body, ['companyName']) || typeof body.companyName !== 'string') return failure(400);
      const companyName = body.companyName.normalize('NFC').trim();
      if (!companyName || [...companyName].length > 120 || /\p{C}/u.test(companyName)) return failure(400);
      const [, code, token] = match;
      const accepted = await store.transaction(async tx => {
        const session = await tx.get('companySyncSessions/' + digest(token));
        if (!session || session.clientCode !== code || !(session.expiresAt > clock()) ||
            !tokenPattern.test(session.activationId)) return false;
        const terms = licenseTerms(await tx.get('activationKeys/' + session.activationId),
          session.activationId, publicKey, clock());
        if (!terms || terms.ClientCode !== code || terms.Revision !== session.revision) return false;
        const client = await tx.get('clients/' + code);
        const pending = await tx.get('petProvisioning/' + code);
        if (!validClient(client, session.activationId, terms)) return false;
        const name = 'PET ' + companyName;
        if (client.name === companyName && pending?.displayName === name) return true;
        const stamp = clock();
        tx.set('clients/' + code, {
          name: companyName, companyConfirmedAt: stamp,
          petProvisioning: pending?.state ?? 'pending'
        }, true);
        tx.set('petProvisioning/' + code, {
          clientCode: code, displayName: name, state: pending?.state ?? 'pending', updatedAt: stamp
        }, true);
        return true;
      });
      return accepted ? new Response(null, { status: 204 }) : failure(403);
    } catch {
      return failure(503);
    }
  };
}
