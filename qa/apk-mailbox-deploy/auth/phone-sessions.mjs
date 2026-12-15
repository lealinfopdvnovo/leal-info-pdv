import {AuthError,sha,random,equal,code4} from './core.mjs';

// Internal policy only. Callers must verify mailbox session AND the host's
// signed license before supplying identity. Never expose this class directly.
export class PhoneSessions {
 constructor(store,mail,clock=Date.now){this.store=store;this.mail=mail;this.clock=clock;}
 fail(status,code){throw new AuthError(status,code);}
 async handle(action,b,identity){
  const {clientCode,binding,email}=identity||{};
  if(!/^[0-9]{3,9}$/.test(clientCode||'')||!/^[a-f0-9]{64}$/.test(binding||'')||email!==b.email||!/^[a-f0-9]{32}$/.test(b.deviceId||''))this.fail(403,'wrong_pdv');
  const scope=clientCode+':'+binding,now=this.clock(),device=b.deviceId;
  const change=fn=>this.store.change(s=>{
   s.pdvPhones??={};const p=s.pdvPhones[scope]??={devices:[],epoch:0};
   p.pending??={};for(const [id,c] of Object.entries(p.pending))if(c.expires<=now)delete p.pending[id];
   if(p.lease?.expires<=now)delete p.lease;
   return fn(p,s);
  });
  if(action==='enroll'){
   const id=random(),code=code4(),digest=await sha(id+':'+code),grant=random(),hash=await sha(grant);
   const result=await change((p,s)=>{
    const registered=p.devices.find(d=>d.id===device);
    if(registered)return {registered:true,number:registered.number};
    if(p.devices.length>=2)this.fail(403,'two_phones_limit');
    let previous=p.pending[device];
    if(previous?.verified&&!previous.otpVerified&&p.devices.length>0){delete p.pending[device];previous=null;}
    if(previous&&previous.expires>now){
     if(previous.verified){previous.hash=hash;return {grant};}
     return {codeRequired:true,challenge:previous.id};
    }
    if(Object.keys(p.pending).length>=4)this.fail(429,'try_later');
    if(p.devices.length===0){p.pending[device]={id,hash,verified:true,expires:now+300000};return {grant};}
    if(s.phoneLastSend!=null&&now-s.phoneLastSend<60000)this.fail(429,'try_later');
    if(!s.phoneSends||now-s.phoneSends.at>=3600000)s.phoneSends={at:now,n:0};
    if(s.phoneSends.n>=5)this.fail(429,'try_later');s.phoneSends.n++;s.phoneLastSend=now;
    p.pending[device]={id,digest,verified:false,tries:0,expires:now+300000};
    return {codeRequired:true,challenge:id,send:true};
   });
   if(result.send){
    try{await this.mail.sendMailboxCode(email,code,id);}catch{
     await change(p=>{if(p.pending[device]?.id===id)delete p.pending[device];});this.fail(503,'mail_unavailable');
    }
    delete result.send;
   }
   return result;
  }
  if(action==='verify'){
   if(!/^\d{4}$/.test(b.code||''))this.fail(400,'invalid_code');
   const digest=await sha(String(b.challenge||'')+':'+b.code),grant=random(),hash=await sha(grant);
   const ok=await change(p=>{
    const c=p.pending[device];if(!c||c.id!==b.challenge||c.verified||c.tries>=5)return false;
    c.tries++;if(!equal(c.digest,digest))return false;
    delete c.digest;c.verified=true;c.otpVerified=true;c.hash=hash;return true;
   });
   if(!ok)this.fail(400,'invalid_code');return {grant};
  }
  if(action==='commit'){
   const hash=await sha(String(b.grant||''));
   return change(p=>{
    const old=p.devices.find(d=>d.id===device);if(old)return {ok:true,number:old.number};
    const c=p.pending[device];
    if(!c?.verified||!equal(c.hash,hash))this.fail(403,'phone_not_authorized');
    if(p.devices.length>=2)this.fail(403,'two_phones_limit');
    if(p.devices.length>0&&!c.otpVerified)this.fail(403,'second_phone_code_required');
    const number=p.devices.some(d=>d.number===1)?2:1;
    p.devices.push({id:device,number});delete p.pending[device];return {ok:true,number};
   });
  }
  if(action==='forget'){
   return change(p=>{
    if(!p.devices.some(d=>d.id===device))this.fail(403,'phone_not_authorized');
    p.devices=p.devices.filter(d=>d.id!==device);delete p.pending[device];
    if(p.lease?.device===device)delete p.lease;
    return {ok:true};
   });
  }
  if(action==='claim'){
   const lease=random(),hash=await sha(lease);
   const result=await change(p=>{
    const registered=p.devices.find(d=>d.id===device);if(!registered)this.fail(403,'phone_not_authorized');
    if(p.lease&&p.lease.device!==device){
     if(b.replaceEpoch!==p.lease.epoch)return {busy:true,number:p.devices.find(d=>d.id===p.lease.device).number,epoch:p.lease.epoch};
    }else if(b.replaceEpoch!=null&&b.replaceEpoch!==p.lease?.epoch)return {retry:true};
    p.lease={device,hash,epoch:++p.epoch,expires:now+45000};
    return {lease,epoch:p.epoch,number:registered.number};
   });return result;
  }
  if(action==='authorize'||action==='release'){
   const hash=await sha(String(b.lease||''));
   return change(p=>{
    const l=p.lease;
    if(!l||l.device!==device||!equal(l.hash,hash))this.fail(409,'phone_session_replaced');
    if(action==='release')delete p.lease;else l.expires=now+45000;
    return {ok:true};
   });
  }
  this.fail(404,'not_found');
 }
}
