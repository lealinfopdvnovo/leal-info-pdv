import {MailboxAccounts} from './mailbox.mjs';
import {PhoneSessions} from './phone-sessions.mjs';
import {Accounts,AuthError,emailOf,sha} from './core.mjs';
let readyUntil=0, readiness;
async function ready(mail){if(!readiness||Date.now()>readyUntil){readyUntil=Date.now()+300000;readiness=mail.ready().catch(()=>false);}return readiness;}
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function read(request){if(!request.headers.get('content-type')?.startsWith('application/json'))throw new AuthError(400,'invalid_request');let n=0;const chunks=[];for await(const chunk of request.body||[]){n+=chunk.length;if(n>4096)throw new AuthError(413,'too_large');chunks.push(chunk);}const bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new AuthError(400,'invalid_request');}}
export default {async fetch(request,env){try{
 const path=new URL(request.url).pathname;
 if(path==='/health'&&request.method==='GET'){const enabled=env.AUTH_ENABLED==='true';const isReady=enabled&&await ready(env.MAIL);return json({service:'leal-pdv-apk-auth-006',enabled,ready:isReady},enabled&&!isReady?503:200);}
 if(env.AUTH_ENABLED!=='true')return json({error:'not_found'},404);
 const v2=/^\/auth\/v2\/(start|verify|password|login|session|logout|pdv)$/.exec(path);
 const match=v2||/^\/auth\/(start|verify|password|login|session|logout)$/.exec(path);
 if(!match||request.method!=='POST')return json({error:'not_found'},404);
 const b=await read(request),email=emailOf(b.email);if(!email)throw new AuthError(400,'invalid_email');
 const ip=request.headers.get('CF-Connecting-IP');if(!ip)throw new AuthError(403,'unauthorized');
 const rate=env.ACCOUNTS.get(env.ACCOUNTS.idFromName((v2?.[1]==='pdv'?'host-rate:':'rate:')+await sha(ip)));
 const rr=await rate.fetch('https://internal/'+(v2?.[1]==='pdv'?'host-rate':'rate'),{method:'POST'});if(!rr.ok)return rr;
 const account=env.ACCOUNTS.get(env.ACCOUNTS.idFromName('email:'+await sha(email)));
 let identity;
 if(v2?.[1]==='pdv'){
  identity=await env.MAIL.phoneHost(b.hostBearer);
  if(!identity||identity.email!==email||identity.clientCode!==b.clientCode||identity.binding!==b.binding)throw new AuthError(403,'wrong_pdv');
 }
 const {hostBearer,...body}=b;
 return await account.fetch('https://internal/'+(v2?'v2/':'')+match[1],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,email,identity})});
 }catch(e){return json({error:e instanceof AuthError?e.message:'service_unavailable'},e.status||503);}}};
export class ApkAccount{
 constructor(ctx,env){this.ctx=ctx;const store={read:async()=>await ctx.storage.get('state')||{},change:fn=>ctx.storage.transaction(async tx=>{const s=await tx.get('state')||{};const result=fn(s);await tx.put('state',s);return result;})};this.auth=new Accounts(store,env.MAIL);this.mailbox=new MailboxAccounts(store,env.MAIL);this.phones=new PhoneSessions(store,env.MAIL);}
 async fetch(request){try{const action=new URL(request.url).pathname.slice(1);if(action==='rate'||action==='host-rate'){await this.auth.rate(action==='host-rate'?1200:40);return json({ok:true});}
 const body=await request.json();let result;
 if(action==='v2/pdv'){
  await this.mailbox.handle('session',body);
  result=await this.phones.handle(body.phoneAction,body,body.identity);
 }else if(action.startsWith('v2/'))result=await this.mailbox.handle(action.slice(3),body);
 else result=await this.auth.handle(action,body);return json(result);}catch(e){return json({error:e instanceof AuthError?e.message:'service_unavailable'},e.status||503);}}
}

