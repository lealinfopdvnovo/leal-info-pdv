import {randomUUID} from 'node:crypto';
const FROM='lealinfopdvnovo@gmail.com';
function notSent(code){const e=Error(code);e.definitelyNotSent=true;return e;}
const oauthErrors=new Set(['invalid_grant','invalid_client','unauthorized_client','invalid_scope','invalid_request','unsupported_grant_type','temporarily_unavailable','server_error']);
const authorizationErrors=new Set([...oauthErrors,'gmail_authorization_failed','gmail_authorization_unavailable','gmail_access_token_missing']);
export function safeGmailAuthorizationError(error){
  return authorizationErrors.has(error?.message)?error.message:null;
}
export class GmailSender {
  deliverySemantics='at-most-once';
  constructor({clientId,clientSecret,refreshToken,fetcher=(url,options)=>fetch(url,options)}){
    if(!clientId||!clientSecret||!refreshToken)throw Error('gmail_oauth_not_configured');
    this.credentials={clientId,clientSecret,refreshToken};this.fetcher=fetcher;
  }
  async accessToken(){
    const c=this.credentials;
    let token;
    try{
      const r=await this.fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,refresh_token:c.refreshToken,grant_type:'refresh_token'}),signal:AbortSignal.timeout(20000)});
      if(!r.ok){
        const {error}=await r.json().catch(()=>({}));
        throw notSent(oauthErrors.has(error)?error:'gmail_authorization_failed');
      }
      token=(await r.json()).access_token;if(!token)throw notSent('gmail_access_token_missing');
    }catch(e){throw notSent(e.definitelyNotSent?e.message:'gmail_authorization_unavailable');}
    return token;
  }
  async send(message,{idempotencyKey}){
    const token=await this.accessToken();
    if(!/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(message.to)||!/^leal-license-[a-f0-9]{64}$/.test(idempotencyKey))throw notSent('invalid_mail_headers');
    const boundary='leal_'+randomUUID().replaceAll('-','');
    const b64=s=>Buffer.from(s).toString('base64').match(/.{1,76}/g)?.join('\r\n')||'';
    const raw=[`From: LEAL INFO PDV <${FROM}>`,`To: ${message.to}`,`Subject: =?UTF-8?B?${Buffer.from(message.subject).toString('base64')}?=`,`Message-ID: <${idempotencyKey}@leal-info-pdv.invalid>`,'MIME-Version: 1.0',`Content-Type: multipart/alternative; boundary="${boundary}"`,'',`--${boundary}`,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',b64(message.text),`--${boundary}`,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',b64(message.html),`--${boundary}--`,''].join('\r\n');
    // Gmail does not provide an idempotency key. The durable outbox quarantines
    // ambiguous sends; a timeout/crash must NOT trigger another automatic send.
    const response=await this.fetcher(`https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(FROM)}/messages/send`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({raw:Buffer.from(raw).toString('base64url')}),signal:AbortSignal.timeout(20000)});
    if(!response.ok){
      if([400,401,403,404,429].includes(response.status))throw notSent('gmail_send_rejected');
      throw Error('gmail_send_uncertain');
    }
    const receipt=await response.json();if(!receipt.id)throw Error('gmail_receipt_uncertain');
    return {id:receipt.id};
  }
}
