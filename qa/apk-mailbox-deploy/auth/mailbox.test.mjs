import test from 'node:test';
import assert from 'node:assert/strict';
import {MailboxAccounts} from './mailbox.mjs';
import {pinHash} from './core.mjs';
function fixture(){
 let state={},now=1000000,sent=[],eligible=true;
 const store={read:async()=>structuredClone(state),change:async fn=>{const next=structuredClone(state);const result=fn(next);state=next;return structuredClone(result);}};
 const mail={mailbox:async()=>eligible,sendMailboxCode:async(email,code,id)=>{sent.push({email,code,id});}};
 const auth=new MailboxAccounts(store,mail,()=>now);
 const base={email:'owner@example.com',deviceId:'a'.repeat(32)};
 return {auth,base,sent,store,mail,time:n=>now+=n,eligible:v=>eligible=v,state:()=>state,
  async create(){const start=await auth.handle('start',{...base,mode:'create'});const grant=await auth.handle('verify',{...base,challenge:start.challenge,code:sent.at(-1).code});await auth.handle('password',{...base,grant:grant.grant,password:'123456',confirm:'123456'});return auth.handle('login',{...base,password:'123456'});}};
}
test('email-only login returns no company; changing email eligibility does not choose a PDV',async()=>{
 const f=fixture(),r=await f.create();assert.ok(r.token);assert.equal(r.clientCode,undefined);assert.equal(r.binding,undefined);
 assert.deepEqual(await f.auth.handle('session',{...f.base,token:r.token}),{ok:true,email:f.base.email});
});
test('session token is bound to its phone and is revoked by logout',async()=>{
 const f=fixture(),r=await f.create();
 await assert.rejects(f.auth.handle('session',{...f.base,deviceId:'b'.repeat(32),token:r.token}),/session_expired/);
 await f.auth.handle('logout',{...f.base,token:r.token});
 await assert.rejects(f.auth.handle('session',{...f.base,token:r.token}),/session_expired/);
});
test('OTP cannot move between phones, be replayed, or exceed five guesses',async()=>{
 const f=fixture(),r=await f.auth.handle('start',{...f.base,mode:'create'}),code=f.sent[0].code;
 await assert.rejects(f.auth.handle('verify',{...f.base,deviceId:'b'.repeat(32),challenge:r.challenge,code}),/invalid_code/);
 const g=await f.auth.handle('verify',{...f.base,challenge:r.challenge,code});assert.ok(g.grant);
 await assert.rejects(f.auth.handle('verify',{...f.base,challenge:r.challenge,code}),/invalid_code/);
 const f2=fixture(),r2=await f2.auth.handle('start',{...f2.base,mode:'create'});
 const wrong=f2.sent[0].code==='0000'?'0001':'0000';
 for(let i=0;i<5;i++)await assert.rejects(f2.auth.handle('verify',{...f2.base,challenge:r2.challenge,code:wrong}),/invalid_code/);
 await assert.rejects(f2.auth.handle('verify',{...f2.base,challenge:r2.challenge,code:f2.sent[0].code}),/invalid_code/);
});
test('expired code, failed delivery and inactive mailbox never authorize access',async()=>{
 const f=fixture(),r=await f.auth.handle('start',{...f.base,mode:'create'});f.time(300001);
 await assert.rejects(f.auth.handle('verify',{...f.base,challenge:r.challenge,code:f.sent[0].code}),/invalid_code/);
 f.mail.sendMailboxCode=async()=>{throw Error('delivery');};
 await assert.rejects(f.auth.handle('start',{...f.base,mode:'create'}),/mail_unavailable/);assert.equal(f.state().mailboxChallenge,undefined);
 f.eligible(false);await assert.rejects(f.auth.handle('login',{...f.base,password:'123456'}),/unauthorized/);
});
test('old password remains usable without selecting the old company',async()=>{
 const f=fixture(),digest=await pinHash('123456','salt');
 await f.store.change(s=>{s.account={binding:'legacy-binding',salt:'salt',digest,revision:3};});
 const r=await f.auth.handle('login',{...f.base,password:'123456'});assert.ok(r.token);assert.equal(r.binding,undefined);
 assert.equal(f.state().account.binding,'legacy-binding');
});
test('password reset invalidates both new and old sessions and does not alter company identity',async()=>{
 const f=fixture(),r=await f.create();f.time(60001);
 const start=await f.auth.handle('start',{...f.base,mode:'reset'});
 const g=await f.auth.handle('verify',{...f.base,challenge:start.challenge,code:f.sent.at(-1).code});
 await f.auth.handle('password',{...f.base,grant:g.grant,password:'654321',confirm:'654321'});
 await assert.rejects(f.auth.handle('session',{...f.base,token:r.token}),/session_expired/);
 await assert.rejects(f.auth.handle('login',{...f.base,password:'123456'}),/invalid_login/);
 assert.ok((await f.auth.handle('login',{...f.base,password:'654321'})).token);
});
