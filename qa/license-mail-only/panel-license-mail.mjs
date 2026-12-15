// Email-only route: a signed seller request authorizes one published revision, never a recipient supplied by the caller.
const ORIGIN = 'https://novo-91da7436.web.app';
const SCHEMA = 'LEAL-LICENSE-EMAIL-V1';
const plans = {standard:'Standard',plus:'Plus',pro:'Pro'};
const bytes = x => new TextEncoder().encode(x);
const from64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
const hex = x => Array.from(new Uint8Array(x), v=>v.toString(16).padStart(2,'0')).join('');
const hash = async x => hex(await crypto.subtle.digest('SHA-256',bytes(x)));
const validCode = x => typeof x === 'string' && /^\d{3,9}$/.test(x);
const signedText = ({code,revision,issuedAt}) => [SCHEMA,code,revision,issuedAt].join('\n');
const reply = (status,body) => new Response(body===null?null:JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':ORIGIN,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'Content-Type','vary':'Origin'}});
async function getJSON(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')) return null;
  const reader=req.body?.getReader(); if(!reader)return null;
  let length=0; const chunks=[]; const decoder=new TextDecoder('utf-8',{fatal:true});
  try { for(;;){ const {done,value}=await reader.read(); if(done)break; length+=value.byteLength; if(length>4096){await reader.cancel();return null;} chunks.push(decoder.decode(value,{stream:true})); }
    return JSON.parse(chunks.join('')+decoder.decode());
  }catch{return null;}finally{reader.releaseLock();}
}
export async function handlePanelMail(req, deps, {clock=Date.now}={}) {
  if(req.headers.get('origin')!==ORIGIN)return reply(403,{error:'origin_denied'});
  if(req.method==='OPTIONS')return reply(204,null);
  if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
  const b=await getJSON(req);
  if(!b || Object.keys(b).sort().join(',')!=='code,issuedAt,revision,signature' || !validCode(b.code) || !Number.isSafeInteger(b.revision) || b.revision<=0 || !Number.isSafeInteger(b.issuedAt) || Math.abs(clock()-b.issuedAt)>300000 || typeof b.signature!=='string' || !/^[A-Za-z0-9+/]{100,1000}={0,2}$/.test(b.signature))return reply(400,{error:'invalid_request'});
  try {
    const key=await deps.verificationKey();
    if(!await crypto.subtle.verify({name:'RSA-PSS',saltLength:32},key,from64(b.signature),bytes(signedText(b))))return reply(403,{error:'signature_denied'});
    const {db,mail,manifest,deliveryMessage}=await deps.load();
    const id=await hash('manual-license-email-v1\n'+b.code+'\n'+b.revision);
    const doc=db.doc('manualLicenseMail/'+id);
    const claimed=await db.runTransaction(async tx=>{
      const client=(await tx.get(db.doc('clients/'+b.code))).data();
      if(!client || client.active!==true || client.lastRevision!==b.revision ||
        !plans[client.plan] || client.activationBinding!=='email-serial-v1' ||
        typeof client.email!=='string' || !/^LEAL-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(client.activationSerial||'') ||
        !/^[a-f0-9]{64}$/.test(client.publishedActivationId||''))return {status:'denied'};
      const activationId=await hash('LEAL-EMAIL-SERIAL-V1\n'+client.email.trim().toLowerCase()+'\n'+client.activationSerial);
      if(activationId!==client.publishedActivationId)return {status:'denied'};
      const activation=(await tx.get(db.doc('activationKeys/'+activationId))).data();
      const history=(await tx.get(db.doc('clients/'+b.code+'/licenses/'+b.revision))).data();
      const receipt=(await tx.get(doc)).data();
      if(activation?.enabled!==true || !history?.signedLicense || history.signedLicense!==activation.signedLicense)return {status:'denied'};
      let terms;
      try {
        const envelope=JSON.parse(activation.signedLicense);
        const payload=from64(envelope.Payload);
        if(!await crypto.subtle.verify({name:'RSA-PSS',saltLength:32},key,from64(envelope.Signature),payload))return {status:'denied'};
        terms=JSON.parse(new TextDecoder().decode(payload));
      }catch{return {status:'denied'};}
      if(terms.Active!==true || terms.ActivationBinding!=='email-serial-v1' || terms.ServerSerial!=='EMAIL1-'+activationId ||
        terms.ClientCode!==b.code || terms.LicensedEmail!==client.email || terms.Revision!==b.revision || terms.Plan!==client.plan ||
        (terms.ExpiresUtc!=null && !(Date.parse(terms.ExpiresUtc)>clock())))return {status:'denied'};
      if(receipt?.status==='sent')return {status:'sent'};
      if(receipt?.status==='sending'||receipt?.status==='uncertain')return {status:'uncertain'};
      const lease=crypto.randomUUID();
      tx.set(doc,{status:'sending',lease,code:b.code,revision:b.revision,updatedAt:new Date(clock())});
      return {status:'claimed',lease,email:client.email,serial:client.activationSerial,plan:client.plan};
    });
    if(claimed.status==='denied')return reply(403,{error:'license_denied'});
    if(claimed.status==='sent')return reply(200,{sent:true,duplicate:true});
    if(claimed.status==='uncertain')return reply(409,{error:'delivery_pending_verification'});
    const finish=async(status,receipt)=>db.runTransaction(async tx=>{
      const previous=(await tx.get(doc)).data();
      if(previous?.lease!==claimed.lease||previous?.status!=='sending')throw Error('stale_mail_lease');
      tx.set(doc,{status,code:b.code,revision:b.revision,updatedAt:new Date(clock()),...(receipt?{receipt}:{})});
    });
    try {
      const message=deliveryMessage({email:claimed.email,serial:claimed.serial},{...manifest,plan:claimed.plan});
      const plan=plans[claimed.plan];
      message.subject='LEAL INFO PDV - Plano '+plan+' ativo';
      message.text='Plano atual: '+plan+'\n\n'+message.text;
      message.html=message.html.replace('<h1>LEAL INFO PDV</h1>','<h1>LEAL INFO PDV</h1><p><strong>Plano atual: '+plan+'</strong></p>');
      const sent=await mail.send(message,{idempotencyKey:'leal-license-'+id});
      if(!sent?.id)throw Error('mail_receipt_uncertain');
      await finish('sent',sent.id);
      return reply(200,{sent:true,duplicate:false});
    } catch(error) {
      // A response lost after Gmail accepted must never result in a second automatic send.
      await finish(error?.definitelyNotSent===true?'retryable':'uncertain').catch(()=>{});
      return reply(503,{error:'delivery_not_confirmed'});
    }
  } catch {return reply(503,{error:'mail_unavailable'});}
}
