import {AuthError,emailOf,sha,random,equal,pinOk,pinHash,code4} from './core.mjs';

// Versioned email-only authentication. The legacy Accounts endpoint is unchanged.
// A mailbox session proves control of an email, never ownership of a PDV.
// PDV authorization is performed separately against its signed installation.
export class MailboxAccounts {
 constructor(store,mail,clock=Date.now){this.store=store;this.mail=mail;this.clock=clock;}
 fail(status,code){throw new AuthError(status,code);}
 async handle(action,b){
  const email=emailOf(b.email);
  if(!email||!(/^[a-f0-9]{32}$/).test(b.deviceId||''))this.fail(400,'invalid_request');
  if(!await this.mail.mailbox(email))this.fail(401,'unauthorized');
  const now=this.clock(),device=b.deviceId;
  if(action==='start'){
   if(!['create','reset'].includes(b.mode))this.fail(400,'invalid_mode');
   const challenge=random(),code=code4(),digest=await sha(challenge+':'+code);
   const send=await this.store.change(s=>{
    if(s.mailboxLastSend!=null&&now-s.mailboxLastSend<60000)this.fail(429,'try_later');
    if(!s.mailboxSends||now-s.mailboxSends.at>=3600000)s.mailboxSends={at:now,n:0};
    if(s.mailboxSends.n>=5)this.fail(429,'try_later');
    s.mailboxLastSend=now;s.mailboxSends.n++;
    delete s.mailboxGrant;delete s.mailboxChallenge;
    const registered=!!(s.mailboxAccount||s.account);
    if(b.mode==='create'?registered:!registered)return false;
    s.mailboxChallenge={id:challenge,digest,device,expires:now+300000,tries:0,used:false,mode:b.mode};return true;
   });
   if(send)try{await this.mail.sendMailboxCode(email,code,challenge);}catch{
    await this.store.change(s=>{if(s.mailboxChallenge?.id===challenge)delete s.mailboxChallenge;});
    this.fail(503,'mail_unavailable');
   }
   return {challenge,expiresIn:300,resendAfter:60};
  }
  if(action==='verify'){
   if(!/^\d{4}$/.test(b.code||'')||!(/^[a-f0-9]{64}$/).test(b.challenge||''))this.fail(400,'invalid_code');
   const digest=await sha(b.challenge+':'+b.code),grant=random(),hash=await sha(grant);
   const ok=await this.store.change(s=>{
    const c=s.mailboxChallenge;
    if(!c||c.id!==b.challenge||c.device!==device||c.used||c.expires<=now||c.tries>=5)return false;
    c.tries++;if(!equal(c.digest,digest))return false;
    c.used=true;s.mailboxGrant={hash,device,expires:now+300000,mode:c.mode};return true;
   });
   if(!ok)this.fail(400,'invalid_code');return {grant};
  }
  if(action==='password'){
   if(!pinOk(b.password)||b.password!==b.confirm)this.fail(400,'password_format');
   const hash=await sha(String(b.grant||'')),salt=random(),digest=await pinHash(b.password,salt);
   await this.store.change(s=>{
    const g=s.mailboxGrant;
    if(!g||g.device!==device||g.expires<=now||!equal(g.hash,hash))this.fail(400,'expired_confirmation');
    if(g.mode==='create'&&(s.mailboxAccount||s.account))this.fail(400,'already_registered');
    s.mailboxAccount={salt,digest,revision:(s.mailboxAccount?.revision||0)+1};
    // Explicit password recovery also invalidates legacy password sessions.
    if(s.account){s.account={...s.account,salt,digest,revision:(s.account.revision||0)+1};s.sessions=[];}
    s.mailboxSessions=[];s.mailboxLogin={at:now,n:0};delete s.mailboxGrant;delete s.mailboxChallenge;
   });return {ok:true};
  }
  if(action==='login'){
   if(!pinOk(b.password))this.fail(401,'invalid_login');
   const account=await this.store.change(s=>{
    if(!s.mailboxLogin||now-s.mailboxLogin.at>=900000)s.mailboxLogin={at:now,n:0};
    if(s.mailboxLogin.n>=5)this.fail(429,'try_later');s.mailboxLogin.n++;
    return s.mailboxAccount||s.account;
   });
   const digest=await pinHash(b.password,account?.salt||'no-account-fixed-work-factor');
   if(!account||!equal(account.digest,digest))this.fail(401,'invalid_login');
   const token=random(),hash=await sha(token),expires=now+28800000;
   await this.store.change(s=>{
    const current=s.mailboxAccount||s.account;
    if(!current||current.digest!==account.digest||current.revision!==account.revision)this.fail(401,'invalid_login');
    s.mailboxSessions=(s.mailboxSessions||[]).filter(x=>x.expires>now&&x.device!==device).slice(-9);
    s.mailboxSessions.push({hash,device,expires,revision:account.revision,digest:account.digest});
    s.mailboxLogin={at:now,n:0};
   });return {token,expires,email};
  }
  if(action==='session'||action==='logout'){
   const hash=await sha(String(b.token||''));
   const valid=await this.store.change(s=>{
    const account=s.mailboxAccount||s.account;
    s.mailboxSessions=(s.mailboxSessions||[]).filter(x=>x.expires>now);
    const found=!!account&&s.mailboxSessions.some(x=>x.device===device&&equal(x.hash,hash)&&x.revision===account.revision&&x.digest===account.digest);
    if(action==='logout')s.mailboxSessions=s.mailboxSessions.filter(x=>!equal(x.hash,hash));
    return found;
   });
   if(!valid)this.fail(401,'session_expired');return {ok:true,email};
  }
  this.fail(404,'not_found');
 }
}
