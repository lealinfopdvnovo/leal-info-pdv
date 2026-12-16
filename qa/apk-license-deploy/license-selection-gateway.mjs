import {emailOf,sha,random,equal} from './core.mjs';
const codeOk=v=>typeof v==='string'&&/^[0-9]{3,9}$/.test(v);
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function createGateway({read,findClients,findMailboxClients=findClients,write,send,publicKey,clock=Date.now}){
 let key;
 async function byCode(code,syncPlan=true){
  if(!codeOk(code)||["004","006","008"].includes(code))return null;
  const client=await read('clients/'+code);
  if(!client||client.active!==true||!(syncPlan?['plus','pro']:['standard','plus','pro']).includes(client.plan)||!idOk(client.publishedActivationId))return null;
  const email=emailOf(client.email);if(!email)return null;
  const activation=await read('activationKeys/'+client.publishedActivationId);
  if(!activation||activation.enabled!==true)return null;
  try{
   const envelope=JSON.parse(activation.signedLicense),payload=Uint8Array.from(atob(envelope.Payload),c=>c.charCodeAt(0));
   if(!key){const der=Uint8Array.from(atob(publicKey.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));key=await crypto.subtle.importKey('spki',der,{name:'RSA-PSS',hash:'SHA-256'},false,['verify']);}
   if(!await crypto.subtle.verify({name:'RSA-PSS',saltLength:32},key,Uint8Array.from(atob(envelope.Signature),c=>c.charCodeAt(0)),payload))return null;
   const t=JSON.parse(new TextDecoder().decode(payload));
   if(t.ClientCode!==code||t.Active!==true||emailOf(t.LicensedEmail)!==email||t.ServerSerial!=='EMAIL1-'+client.publishedActivationId||t.ActivationBinding!=='email-serial-v1'||!Number.isSafeInteger(t.Revision)||t.Revision<1||t.Revision!==client.lastRevision||t.Plan!==client.plan||(t.ExpiresUtc!=null&&!(Date.parse(t.ExpiresUtc)>clock())))return null;
   return {clientCode:code,binding:client.publishedActivationId,email,revision:t.Revision,expires:t.ExpiresUtc?Date.parse(t.ExpiresUtc):null};
  }catch{return null;}
 }
 async function license(email){
  if(emailOf(email)!==email)return null;
  // Exact indexed lookup; never select a different customer or guess on duplicates.
  const matches=await findClients(email);
  if(!Array.isArray(matches)||matches.length!==1||!codeOk(matches[0]))return null;
  const identity=await byCode(matches[0]);
  return identity?.email===email?identity:null;
 }
 async function licenseFor(email,code,binding){
  if(emailOf(email)!==email||code&&!codeOk(code)||binding&&!idOk(binding))return null;
  if(!code&&!binding)return license(email);
  if(!code){
   try{
    const activation=await read('activationKeys/'+binding);
    if(!activation||activation.enabled!==true)return null;
    const envelope=JSON.parse(activation.signedLicense);
    code=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(envelope.Payload),c=>c.charCodeAt(0)))).ClientCode;
   }catch{return null;}
  }
  const identity=await byCode(code);
  return identity?.email===email&&(!binding||equal(identity.binding,binding))?identity:null;
 }
 async function sendCodeFor(email,code,id,clientCode,binding){
  if(!/^\d{4}$/.test(code)||!idOk(id)||!await licenseFor(email,clientCode,binding))throw Error('unauthorized_mail');
  await send({to:email,subject:'Seu código de acesso ao aplicativo Leal Info PDV',text:'Seu código para o PDV '+clientCode+' é '+code+'. Use em até 5 minutos. Se não solicitou, ignore.',html:'<p>Seu código para o PDV '+clientCode+':</p><p style="font-size:32px"><strong>'+code+'</strong></p><p>Use em até 5 minutos. Não compartilhe este código.</p>'},{idempotencyKey:'leal-license-'+id});
  return {ok:true};
 }
 async function mailbox(email){
  if(emailOf(email)!==email)return null;
  const matches=await findMailboxClients(email);
  if(!Array.isArray(matches))return null;
  for(const code of matches){
   const identity=await byCode(code,false);
   if(identity?.email===email)return {email};
  }
  return null;
 }
 async function phoneHost(bearer){
  const session=await authorizeHost(bearer);if(!session)return null;
  const identity=await byCode(session.clientCode);
  return identity&&identity.binding===session.activationId?identity:null;
 }
 async function sendMailboxCode(email,code,id){
  if(!/^\d{4}$/.test(code)||!idOk(id)||!await mailbox(email))throw Error('unauthorized_mail');
  await send({to:email,subject:'Seu código de acesso ao aplicativo Leal Info PDV',text:'Seu código é '+code+'.\n\nUse em até 5 minutos. Se você não solicitou, ignore esta mensagem.',html:'<p>Seu código de acesso ao aplicativo Leal Info PDV:</p><p style="font-size:32px;letter-spacing:8px"><strong>'+code+'</strong></p><p>Use em até 5 minutos. Não compartilhe este código.</p>'},{idempotencyKey:'leal-license-'+id});
  return {ok:true};
 }
 async function hostSession(email,serial,clientCode){
  email=emailOf(email);
  if(!email||typeof serial!=='string'||serial.length>40||!codeOk(clientCode))return null;
  serial=serial.trim().toUpperCase();
  if(!/^LEAL-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(serial))return null;
  const binding=await sha('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial);
  const identity=await byCode(clientCode);
  if(!identity||identity.email!==email||identity.clientCode!==clientCode||!equal(identity.binding,binding))return null;
  const token=random(),expiresAt=Math.floor(Math.min(clock()+300000,identity.expires??Infinity)/1000);
  await write('mobileHostSessions/'+clientCode,{tokenHash:await sha(token),binding,revision:identity.revision,expiresAt});
  return {clientCode,activationId:binding,token:clientCode+'.'+token,expiresAt};
 }
 async function authorizeHost(bearer){
  if(typeof bearer!=='string')return null;
  const match=/^Bearer ([0-9]{3,9})\.([a-f0-9]{64})$/.exec(bearer);if(!match)return null;
  const [,code,token]=match;
  const s=await read('mobileHostSessions/'+code);
  if(!s||!equal(s.tokenHash,await sha(token)))return null;
  if(!s||!Number.isSafeInteger(s.expiresAt)||s.expiresAt<=Math.floor(clock()/1000))return null;
  const identity=await byCode(code);
  return identity&&s.binding===identity.binding&&s.revision===identity.revision?{clientCode:code,activationId:identity.binding}:null;
 }
 return {license,licenseFor,sendCodeFor,hostSession,authorizeHost,mailbox,phoneHost,sendMailboxCode,async sendCode(email,code,id){
  if(!/^\d{4}$/.test(code)||!idOk(id)||!await license(email))throw Error('unauthorized_mail');
  await send({to:email,subject:'Seu código de acesso ao aplicativo Leal Info PDV',text:'Seu código é '+code+'.\n\nUse em até 5 minutos para confirmar o e-mail e criar sua senha do aplicativo.\nSe você não solicitou, ignore esta mensagem. Sua senha não foi alterada.',html:'<p>Seu código de acesso ao aplicativo Leal Info PDV:</p><p style="font-size:32px;letter-spacing:8px"><strong>'+code+'</strong></p><p>Use em até 5 minutos. Se você não solicitou, ignore esta mensagem. Sua senha não foi alterada.</p>'},{idempotencyKey:'leal-license-'+id});
  return {ok:true};
 }};
}


