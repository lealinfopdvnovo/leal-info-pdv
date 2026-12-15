import test from 'node:test';import assert from 'node:assert/strict';
import {PhoneSessions} from './phone-sessions.mjs';
function fixture(){let state={},now=1000000;const sent=[];
 const store={change:async fn=>{const s=structuredClone(state),r=fn(s);state=s;return structuredClone(r);}};
 const identity={clientCode:'009',binding:'a'.repeat(64),email:'owner@example.com'};
 const policy=new PhoneSessions(store,{sendMailboxCode:async(email,code,id)=>sent.push({email,code,id})},()=>now);
 const call=(action,phone,body={},scope=identity)=>policy.handle(action,{email:identity.email,deviceId:String(phone).repeat(32),...body},scope);
 return {call,sent,identity,time:n=>now+=n,state:()=>state,async enroll(phone){let r=await call('enroll',phone);if(r.codeRequired)r=await call('verify',phone,{challenge:r.challenge,code:sent.at(-1).code});return call('commit',phone,{grant:r.grant});}};
}
test('two authorized phones keep their bindings; second needs email code; third rejected',async()=>{
 const f=fixture();await f.enroll(1);assert.equal(f.sent.length,0);await f.enroll(2);assert.equal(f.sent.length,1);
 await assert.rejects(f.call('enroll',3),/two_phones_limit/);assert.equal((await f.call('enroll',1)).registered,true);
});
test('takeover requires the observed epoch and invalidates old lease without removing phone',async()=>{
 const f=fixture();await f.enroll(1);await f.enroll(2);const one=await f.call('claim',1),busy=await f.call('claim',2);
 assert.equal(busy.busy,true);assert.equal(busy.number,1);
 assert.equal((await f.call('claim',2,{replaceEpoch:busy.epoch-1})).busy,true);
 const two=await f.call('claim',2,{replaceEpoch:busy.epoch});assert.ok(two.lease);
 await assert.rejects(f.call('authorize',1,{lease:one.lease}),/phone_session_replaced/);
 await f.call('authorize',2,{lease:two.lease});
 await f.call('release',2,{lease:two.lease});assert.ok((await f.call('claim',1)).lease);
 assert.equal((await f.call('enroll',2)).registered,true);
});
test('closed or disconnected phone lease expires; old delayed requests cannot take over',async()=>{
 const f=fixture();await f.enroll(1);await f.enroll(2);const old=await f.call('claim',1);f.time(45001);
 const next=await f.call('claim',2);assert.ok(next.lease);
 await assert.rejects(f.call('authorize',1,{lease:old.lease}),/phone_session_replaced/);
 await assert.rejects(f.call('release',1,{lease:old.lease}),/phone_session_replaced/);
 await f.call('authorize',2,{lease:next.lease});
});
test('email sharing does not share PDV enrollments, codes, or active sessions',async()=>{
 const f=fixture();await f.enroll(1);const lease=await f.call('claim',1);
 await assert.rejects(f.call('authorize',1,{lease:lease.lease},{...f.identity,clientCode:'010',binding:'b'.repeat(64)}),/phone_session_replaced/);
 await assert.rejects(f.call('enroll',2,{email:'someone@example.com'}),/wrong_pdv/);
 const start=await f.call('enroll',2);
 await assert.rejects(f.call('verify',2,{challenge:start.challenge,code:f.sent.at(-1).code},{...f.identity,clientCode:'010'}),/invalid_code/);
});

test('concurrent first enrollments cannot bypass the second-phone email challenge',async()=>{
 const f=fixture(),one=await f.call('enroll',1),two=await f.call('enroll',2);
 await f.call('commit',1,{grant:one.grant});
 await assert.rejects(f.call('commit',2,{grant:two.grant}),/second_phone_code_required/);
 const retry=await f.call('enroll',2);assert.equal(retry.codeRequired,true);assert.equal(f.sent.length,1);
 const verified=await f.call('verify',2,{challenge:retry.challenge,code:f.sent[0].code});
 await f.call('commit',2,{grant:verified.grant});
});

test('unlinking an idle phone preserves the other phone and its active lease',async()=>{
 const f=fixture();await f.enroll(1);await f.enroll(2);
 const two=await f.call('claim',2);
 await f.call('forget',1);
 await f.call('authorize',2,{lease:two.lease});
 assert.equal((await f.call('enroll',2)).registered,true);
 await assert.rejects(f.call('claim',1),/phone_not_authorized/);
 f.time(60001);const replacement=await f.call('enroll',3);assert.equal(replacement.codeRequired,true);
});

test('unlinking the active phone releases access without removing the owner pairing',async()=>{
 const f=fixture();await f.enroll(1);await f.enroll(2);
 const two=await f.call('claim',2);await f.call('forget',2);
 await assert.rejects(f.call('authorize',2,{lease:two.lease}),/phone_session_replaced/);
 const one=await f.call('claim',1);assert.ok(one.lease);
 assert.equal((await f.call('enroll',1)).registered,true);
});
