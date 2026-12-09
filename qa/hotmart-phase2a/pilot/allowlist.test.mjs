import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash, generateKeyPairSync, sign, constants } from 'node:crypto';
import { companySync } from '../sync.mjs';

test('Hotmart outside the pilot can sync; legacy and PET customers remain isolated', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const records = new Map();
  const store = { transaction: async action => action({
    get: async path => records.get(path),
    set: (path, data, merge) => records.set(path, merge ? { ...records.get(path), ...data } : data),
    delete: path => records.delete(path)
  }) };
  const invoke = companySync({ store, publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
    prefix: '/v1/company-sync' });
  const call = (route, body, token) => invoke(new Request('https://worker.invalid/v1/company-sync/' + route, {
    method: 'POST', body: JSON.stringify(body), headers: token ? { authorization: 'Bearer ' + token } : {}
  }));
  const serial = 'LEAL-11111111-22222222-33333333-44444444';
  for (const code of ['001', '003', '005', '006', '007', '008']) {
    const isHotmart = ['006', '007', '008'].includes(code);
    const email = code + '@example.invalid';
    const id = createHash('sha256').update('LEAL-EMAIL-SERIAL-V1\n' + email + '\n' + serial).digest('hex');
    const payload = Buffer.from(JSON.stringify({ ClientCode: code, LicensedEmail: email,
      Plan: 'standard', Revision: 1, Active: true, ActivationBinding: 'email-serial-v1',
      ServerSerial: 'EMAIL1-' + id, DistributionProfile: 'universal-v1' }));
    const signature = sign('sha256', payload, { key: privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 });
    records.set('activationKeys/' + id, { enabled: true, signedLicense: JSON.stringify({
      Payload: payload.toString('base64'), Signature: signature.toString('base64')
    }) });
    const client = { active: true, source: isHotmart ? 'hotmart' : 'manual', publishedActivationId: id,
      lastRevision: 1, email, plan: 'standard', name: 'Cliente Hotmart ' + code };
    records.set('clients/' + code, client);
    const reserved = await call('reserve', { email, serial });
    if (!isHotmart) {
      assert.equal(reserved.status, 403);
      assert.equal(records.has('companySyncSessions/' + code), false);
      const token = 'a'.repeat(64);
      records.set('companySyncSessions/' + code, { tokenHash: createHash('sha256').update(token).digest('hex'),
        activationId: id, revision: 1, expiresAt: Date.now() + 100000 });
      assert.equal((await call('company', { companyName: 'Fora do piloto' }, code + '.' + token)).status, 403);
      assert.deepEqual(records.get('clients/' + code), client);
      assert.equal(records.has('clients/' + code + '/pet/channel'), false);
      assert.equal(records.has('petProvisioning/' + code), false);
      continue;
    }
    assert.equal(reserved.status, 200);
    const { token } = await reserved.json();
    const session = records.get('companySyncSessions/' + code);
    assert.equal(Object.hasOwn(session, 'expireAfter'), false);
    assert.equal((await call('company', { companyName: 'Loja QA' }, code + '.' + token)).status, 204);
    assert.equal(records.get('petProvisioning/' + code).displayName, 'PET Loja QA');
    records.set('companySyncSessions/' + code, { ...session, expiresAt: 0 });
    assert.equal((await call('company', { companyName: 'Vencida' }, code + '.' + token)).status, 403);
    assert.equal(records.has('companySyncSessions/' + code), false);
  }
});
