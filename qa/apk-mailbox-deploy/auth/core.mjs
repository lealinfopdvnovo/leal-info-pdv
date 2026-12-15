const enc=new TextEncoder();
export const sha=async text=>hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
export const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export function code4(){let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=4294960000);return String(n%10000).padStart(4,'0');}
export const emailOf=v=>typeof v==='string'&&v.length<=254&&/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(v.trim())?v.trim().toLowerCase():null;
export const pinOk=v=>typeof v==='string'&&/^\d{4,12}$/.test(v);
export async function pinHash(pin,salt){const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
export const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;};
export class AuthError extends Error{constructor(status,code){super(code);this.status=status;}}
const bad=(code='invalid_code')=>{throw new AuthError(400,code);};
const limited=()=>{throw new AuthError(429,'try_later');};
// Each mutation executes inside one Durable Object storage transaction. External I/O stays outside.
export class Accounts{
 constructor(store,mail,clock=Date.now){this.store=store;this.mail=mail;this.clock=clock;}
 async rate(limit=40){return this.store.change(s=>{const now=this.clock();if(!s.rate||now-s.rate.at>=900000)s.rate={at:now,n:0};if(s.rate.n>=limit)limited();s.rate.n++;});}
 async handle(action,b){
  const email=emailOf(b.email);if(!email)bad('invalid_email');
  const identity=await this.mail.license(email);
  if(action==='start')return this.start(b,email,identity);
  if(!identity)throw new AuthError(401,'unauthorized');
  const binding=identity.binding;
  if(action==='verify'){
   if(!/^\d{4}$/.test(b.code||'')||typeof b.challenge!=='string')bad();
   const digest=await sha(b.challenge+':'+b.code),grant=random(),grantHash=await sha(grant);
   const ok=await this.store.change(s=>{const c=s.challenge;if(!c||c.id!==b.challenge||c.binding!==binding||c.expires<=this.clock()||c.tries>=5||c.used)return false;c.tries++;if(!equal(c.digest,digest))return false;c.used=true;s.grant={hash:grantHash,expires:this.clock()+300000,binding,mode:c.mode};return true;});
   if(!ok)bad();return {grant};
  }
  if(action==='password'){
   if(!pinOk(b.password)||b.password!==b.confirm)bad('password_format');
   const gh=await sha(String(b.grant||''));
   const initial=await this.store.read();if(!this.validGrant(initial.grant,gh,binding))bad('expired_confirmation');
   const salt=random(),digest=await pinHash(b.password,salt);
   await this.store.change(s=>{if(!this.validGrant(s.grant,gh,binding))bad('expired_confirmation');if(s.grant.mode==='create'&&s.account?.binding===binding)bad('already_registered');s.account={binding,salt,digest,revision:(s.account?.revision||0)+1};delete s.grant;delete s.challenge;s.sessions=[];s.login={at:this.clock(),n:0};});
   return {ok:true};
  }
  if(action==='login'){
   if(!pinOk(b.password))throw new AuthError(401,'invalid_login');
   const account=await this.store.change(s=>{const now=this.clock();if(!s.login||now-s.login.at>=900000)s.login={at:now,n:0};if(s.login.n>=5)limited();s.login.n++;return s.account;});
   const digest=await pinHash(b.password,account?.salt||'no-account-fixed-work-factor');
   if(!account||account.binding!==binding||!equal(account.digest,digest))throw new AuthError(401,'invalid_login');
   const token=random(),h=await sha(token),expires=this.clock()+28800000;
   await this.store.change(s=>{if(s.account?.revision!==account.revision||s.account?.binding!==binding)throw new AuthError(401,'invalid_login');s.login={at:this.clock(),n:0};s.sessions=(s.sessions||[]).filter(x=>x.expires>this.clock()).slice(-9);s.sessions.push({hash:h,expires,revision:account.revision});});
   return {token,expires,clientCode:identity.clientCode,binding:identity.binding};
  }
  if(action==='session'||action==='logout'){
   const h=await sha(String(b.token||''));
   const valid=await this.store.change(s=>{s.sessions=(s.sessions||[]).filter(x=>x.expires>this.clock());const found=s.account?.binding===binding&&s.sessions.some(x=>equal(x.hash,h)&&x.revision===s.account.revision);if(action==='logout')s.sessions=s.sessions.filter(x=>!equal(x.hash,h));return found;});
   if(!valid)throw new AuthError(401,'session_expired');return {ok:true,clientCode:identity.clientCode,binding:identity.binding};
  }
  throw new AuthError(404,'not_found');
 }
 validGrant(g,h,binding){return g&&equal(g.hash,h)&&g.binding===binding&&g.expires>this.clock();}
 async start(b,email,identity){
  if(!['create','reset'].includes(b.mode))bad('invalid_mode');
  const challenge=random(),code=code4(),digest=await sha(challenge+':'+code),now=this.clock();
  const send=await this.store.change(s=>{if(s.lastSend&&now-s.lastSend<60000)limited();if(!s.sends||now-s.sends.at>=3600000)s.sends={at:now,n:0};if(s.sends.n>=5)limited();s.sends.n++;s.lastSend=now;delete s.grant;delete s.challenge;
   const registered=s.account?.binding===identity?.binding&&!!identity;
   if(!identity||(b.mode==='create'&&registered)||(b.mode==='reset'&&!registered))return false;
   s.challenge={id:challenge,digest,expires:now+300000,tries:0,used:false,binding:identity.binding,mode:b.mode};return true;});
  if(send){try{await this.mail.sendCode(email,code,challenge);}catch{await this.store.change(s=>{if(s.challenge?.id===challenge)delete s.challenge;});throw new AuthError(503,'mail_unavailable');}}
  return {challenge,expiresIn:300,resendAfter:60};
 }
}


