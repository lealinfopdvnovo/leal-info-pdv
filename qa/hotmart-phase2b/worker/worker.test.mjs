import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { githubHealth } from './worker.mjs';

test('health boots without the GitHub token, even without datastore bindings', async () => {
  const response = await worker.fetch(new Request('https://qa.invalid/qa/health'),{});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{service:'leal-pdv-pet-qa-007',clientCode:'007',status:'online',
    firestoreWrites:'disabled',github:{status:'token_missing',message:'token ausente',daysRemaining:null}});
});
test('no production or mutation routes are exposed', async () => {
  for (const path of ['/hotmart','/health','/v1/company-sync/reserve','/qa/pet/007/report'])
    assert.equal((await worker.fetch(new Request('https://qa.invalid'+path,{method:'POST'}),{})).status,404);
  assert.equal((await worker.fetch(new Request('https://qa.invalid/qa/health',{method:'POST'}),{})).status,405);
});
test('credential expiration warns below 30 days, without exposing the value', () => {
  const env = {PET_QA_GITHUB_READ_TOKEN:'synthetic',PET_QA_GITHUB_TOKEN_EXPIRES_AT:'2027-01-01T00:00:00Z'};
  assert.equal(githubHealth(env,Date.UTC(2026,11,2)).status,'ok');
  assert.equal(githubHealth(env,Date.UTC(2026,11,3)).status,'expires_soon');
  assert.equal(githubHealth(env,Date.UTC(2027,0,1)).status,'expired');
  assert.equal(githubHealth({...env,PET_QA_GITHUB_TOKEN_EXPIRES_AT:'bad'}).status,'expiration_unconfigured');
});
