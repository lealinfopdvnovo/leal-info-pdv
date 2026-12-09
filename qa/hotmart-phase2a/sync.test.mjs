import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
import { companySync } from './sync.mjs';
import { qaFeed } from './feeds.mjs';
import { appendPetState } from './panel.mjs';

test('compra simulada, reserva idempotente, nome/backup, revogação e isolamento', async () => {
  const qa = fixture();
  let clock = Date.now();
  const invoke = companySync({ ...qa, clock: () => clock });
  const email = 'empresa@example.invalid';
  const first = await qa.purchase('QA-FASE2A-001', email);
  const repeat = await qa.purchase('QA-FASE2A-001', email);
  assert.equal(repeat.duplicate, true);
  assert.equal(repeat.order.serial, first.order.serial);
  const { clientCode, serial, fingerprint } = first.order;
  const path = 'clients/' + clientCode;
  const pet = path + '/pet/channel';
  const call = (operation, body, authorization) => invoke(new Request('http://127.0.0.1/qa/phase2a/' + operation, {
    method: 'POST', body: JSON.stringify(body),
    headers: authorization ? { Authorization: authorization } : {}
  }));
  assert.equal(qa.db.read(pet), undefined);
  assert.equal((await call('reserve', { email, serial: 'errado' })).status, 400);
  assert.equal((await call('reserve', { email: 'outro@example.invalid', serial })).status, 403);
  const reserved = await call('reserve', { email, serial });
  assert.equal(reserved.status, 200);
  const session = await reserved.json();
  assert.equal(session.clientCode, clientCode);
  assert.equal(qa.db.read(pet).state, 'reserved');
  assert.equal(qa.db.read(path).petProvisioning, 'reserved');
  const channel = qa.db.read(pet);
  const replacement = await (await call('reserve', { email, serial })).json();
  assert.deepEqual(qa.db.read(pet), channel);
  assert.equal((await call('company', { companyName: 'Token antigo' },
    'Bearer ' + clientCode + '.' + session.token)).status, 403);
  const auth = 'Bearer ' + clientCode + '.' + replacement.token;
  const second = await qa.purchase('QA-FASE2A-002', 'outra@example.invalid');
  const otherPath = 'clients/' + second.order.clientCode;
  const otherBefore = qa.db.read(otherPath);
  assert.equal((await call('company', { companyName: 'Intruso' })).status, 401);
  assert.equal((await call('company', { companyName: 'Intruso' },
    'Bearer ' + second.order.clientCode + '.' + session.token)).status, 403);
  assert.deepEqual(qa.db.read(otherPath), otherBefore);
  assert.equal((await call('company', { companyName: 'Teste', plan: 'plus' }, auth)).status, 400);
  assert.equal((await call('company', { companyName: 'Teste', clientCode: second.order.clientCode }, auth)).status, 400);
  assert.equal((await call('company', { companyName: 'Empresa QA' }, auth)).status, 204);
  assert.equal(qa.db.read(path).name, 'Empresa QA');
  assert.equal(qa.db.read(path).plan, 'standard');
  assert.equal(qa.db.read('petProvisioning/' + clientCode).displayName, 'PET Empresa QA');
  const before = qa.db.read(path);
  assert.equal((await call('company', { companyName: 'Empresa QA' }, auth)).status, 204);
  assert.deepEqual(qa.db.read(path), before);
  // Recreate the endpoint with the same store to exercise retry after service restart.
  const rebooted = companySync(qa);
  assert.equal((await rebooted(new Request('http://127.0.0.1/qa/phase2a/company', {
    method: 'POST', headers: { Authorization: auth }, body: JSON.stringify({ companyName: 'Nome do backup QA' })
  }))).status, 204);
  assert.equal(qa.db.read(path).name, 'Empresa QA');
  assert.equal(qa.db.read(path).companyName, 'Nome do backup QA');
  await qa.db.runTransaction(tx => tx.update(qa.db.doc(path), { name: 'Nome do proprietário', nameEditedByOwner: true }));
  const { revision } = await qa.upgrade(clientCode);
  const upgraded = qa.db.read(path);
  assert.equal(upgraded.plan, 'plus');
  assert.equal(upgraded.lastRevision, revision);
  assert.equal(upgraded.activationSerial, serial);
  const issued = qa.db.read(path + '/licenses/' + revision);
  assert.equal(issued.terms.DistributionProfile, 'universal-v1');
  assert.equal(issued.terms.Plan, 'plus');
  assert.equal(issued.terms.LicenseId, first.order.terms.LicenseId);
  assert.equal(qa.db.read('activationKeys/' + fingerprint).signedLicense, issued.signedLicense);
  assert.equal((await call('company', { companyName: 'Fila do Plus' }, auth)).status, 403);
  const renewed = await (await call('reserve', { email, serial })).json();
  const newAuth = 'Bearer ' + clientCode + '.' + renewed.token;
  assert.equal((await call('company', { companyName: 'Fila do Plus' }, newAuth)).status, 204);
  assert.equal(qa.db.read(path).name, 'Nome do proprietário');
  assert.equal(qa.db.read(path).companyName, 'Fila do Plus');
  clock += 31 * 24 * 60 * 60 * 1000;
  assert.equal((await call('company', { companyName: 'Expirado' }, newAuth)).status, 403);
  assert.equal(qa.db.read('companySyncSessions/' + clientCode), undefined);
  await qa.db.runTransaction(tx => tx.update(qa.db.doc('activationKeys/' + fingerprint), { enabled: false }));
  assert.equal((await call('reserve', { email, serial })).status, 403);
  assert.equal(qa.db.read(path).companyName, 'Fila do Plus');
});

test('feed vazio, manifesto GLOBAL comum e PET exclusivo', () => {
  const state = { globalAvailable: true, petCode: '990' };
  assert.equal(qaFeed('/feeds/version.json', state).Component, 'GLOBAL');
  assert.equal(qaFeed('/feeds/clients/990/pet/version.json', {}), null);
  assert.equal(qaFeed('/feeds/clients/990/pet/version.json', state).TargetClientCode, '990');
  assert.equal(qaFeed('/feeds/clients/991/pet/version.json', state), null);
});
test('estado PET entra na carteira como texto', () => {
  const cell = {};
  appendPetState({ insertCell: () => cell }, { petProvisioning: 'pending' });
  assert.equal(cell.textContent, 'Aguardando provisionamento');
});
