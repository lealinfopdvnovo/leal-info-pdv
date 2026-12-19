import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{eligible} from './worker-474-probe.mjs';
const scheduledTime = Date.parse('2026-12-18T17:00:00.000Z');
const event={scheduledTime};
const base={GENERATION:'474',PROBE_ENABLED:'true',PROBE_SLOT_UTC:new Date(scheduledTime).toISOString()};
test('ordinary fetch always closed even with fully configured env', async()=>{
  let calls=0;
  const r=await worker.fetch(new Request('https://example.invalid'),{...base,GCP_474:{fetch(){calls++;}}});
  assert.equal(r.status,404);assert.equal(calls,0);
});
test('wrong generation, disabled or outside exact slot never reach GCP',async()=>{
  let calls=0; const binding={fetch(){calls++;throw Error('unexpected');}};
  for(const [e,env] of [[event,{...base,GENERATION:'37',GCP_474:binding}],[event,{...base,PROBE_ENABLED:'false',GCP_474:binding}],[{scheduledTime:scheduledTime+60000},{...base,GCP_474:binding}],[{}, {...base,GCP_474:binding}]]){
    assert.equal(eligible(e,env),false); await worker.scheduled(e,env);
  }
  assert.equal(calls,0);
});
test('exact slot makes only two fixed read-only calls, no secrets or fallback',async()=>{
  const calls=[];
  const env={...base,GCP_474:{async fetch(url,opts){calls.push([url,opts]);return calls.length===1?Response.json({permissions:['datastore.entities.get']}):new Response(null,{status:404});}}};
  await worker.scheduled(event,env);
  assert.equal(calls.length,2);assert.equal(calls[0][0],'https://cloudresourcemanager.googleapis.com/v1/projects/leal-info-pdv-474:testIamPermissions');
  assert.equal(calls[0][1].headers.authorization,undefined);assert.equal(calls[1][1].method,'GET');
});
test('excess privilege fails closed, no document call',async()=>{
  let calls=0;
  await assert.rejects(worker.scheduled(event,{...base,GCP_474:{async fetch(){calls++;return Response.json({permissions:['datastore.entities.get','datastore.entities.create']});}}}),/474 federation test failed/);
  assert.equal(calls,1);
});

test('exact QA slot with missing binding explicitly fails closed',async()=>{
  assert.equal(eligible(event,base),false);
  await assert.rejects(worker.scheduled(event,base),/missing binding/);
});

test('authorized minute accepts milliseconds at start, observed offset and last millisecond',async()=>{
  for (const offset of [0,22_293,59_999]) {
    let calls=0;
    const env={...base,GCP_474:{async fetch(){calls++;return calls===1?Response.json({permissions:['datastore.entities.get']}):new Response(null,{status:404});}}};
    const e={scheduledTime:scheduledTime+offset};
    assert.equal(eligible(e,env),true);
    await worker.scheduled(e,env);
    assert.equal(calls,2);
  }
});
test('previous and next minutes and malformed timestamp never access Google',async()=>{
  let calls=0;
  const env={...base,GCP_474:{fetch(){calls++;throw Error('unexpected');}}};
  for(const timestamp of [scheduledTime-1,scheduledTime+60_000,scheduledTime+60_001,scheduledTime/1000,scheduledTime+0.5,NaN,Infinity,1e20,String(scheduledTime),undefined,null]){
    const e={scheduledTime:timestamp};
    assert.equal(eligible(e,env),false);
    await worker.scheduled(e,env);
  }
  assert.equal(calls,0);
});
test('only canonical UTC minute configuration can authorize calls',async()=>{
  let calls=0;
  const binding={fetch(){calls++;throw Error('unexpected');}};
  for(const slot of ['invalid','2026-12-18T17:00:00Z','2026-12-18T17:00:22.000Z','2026-12-18T17:00:00+00:00',undefined]){
    const env={...base,PROBE_SLOT_UTC:slot,GCP_474:binding};
    assert.equal(eligible(event,env),false);
    await worker.scheduled(event,env);
  }
  assert.equal(calls,0);
});
test('missing binding inside minute explicitly fails rather than passing or skipping',async()=>{
  await assert.rejects(worker.scheduled({scheduledTime:scheduledTime+22_293},base),/missing binding/);
});
