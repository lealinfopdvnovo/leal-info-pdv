import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
import { companySync } from './sync.mjs';
import { qaFeed } from './feeds.mjs';
import { appendPetState } from './panel.mjs';

test('compra simulada, reserva idempotente, nome/backup, revogação e isolamento', async () => {
  const qa = fixture();
  const invoke = companySync(qa);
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
  await call('reserve', { email, serial });
  assert.deepEqual(qa.db.read(pet), channel);
  const auth = 'Bearer ' + clientCode + '.' + session.token;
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
  assert.equal(qa.db.read(path).name, 'Nome do backup QA');
  assert.equal(qa.db.read(path).activationSerial, serial);
  await qa.db.runTransaction(tx => tx.update(qa.db.doc('activationKeys/' + fingerprint), { enabled: false }));
  assert.equal((await call('company', { companyName: 'Revogado' }, auth)).status, 403);
  assert.equal((await call('reserve', { email, serial })).status, 403);
  assert.equal(qa.db.read(path).name, 'Nome do backup QA');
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
