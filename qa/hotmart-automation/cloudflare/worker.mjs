import {webcrypto} from 'node:crypto';
import offer from '../offer.json' with {type:'json'};
import originalPublicKey from '../original-seller-public.pem';
import {authenticate, receive, deliver, deliveryMessage, signLicense, Rejected} from '../fulfillment.mjs';
import {GmailSender} from '../gmail-sender.mjs';
import {firestoreStoreClass} from '../firestore-store-core.mjs';
import {RestFirestore, FieldValue, tokenProvider, PROJECT} from './firestore-rest.mjs';

export async function unlockForWorker(record, passphrase, config, publicKey=originalPublicKey){
  if(typeof passphrase!=='string'||passphrase.length<12)throw Error('protected_signing_secret_required');
  if(!record||!Number.isInteger(record.iterations)||record.iterations<100000||record.iterations>2000000)throw Error('invalid_encrypted_signer');
  const iv=Buffer.from(record.iv,'base64');
  if(iv.length!==12)throw Error('invalid_encrypted_signer');
  const subtle=webcrypto.subtle;
  const seed=await subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);
  const aes=await subtle.deriveKey({name:'PBKDF2',salt:Buffer.from(record.salt,'base64'),iterations:record.iterations,hash:'SHA-256'},seed,{name:'AES-GCM',length:256},false,['decrypt']);
  const clear=new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv,tagLength:128},aes,Buffer.from(record.cipher,'base64')));
  try{
    const key=Buffer.from(clear).toString('utf8');
    signLicense({email:'signer-check@example.invalid'},{fingerprint:'a'.repeat(64)},{clientCode:'999',revision:1},key,publicKey,config);
    return (order,identity,allocation)=>signLicense(order,identity,allocation,key,publicKey,config);
  }finally{clear.fill(0);}
}

async function initialize(env, { preflight = false } = {}){
  const config={...offer,hottok:env.HOTMART_HOTTOK,workerToken:env.LEAL_DRAIN_TOKEN};
  if(!preflight && config.releaseValidated!==true)throw Error('release_not_configured');
  if(env.GOOGLE_CLOUD_PROJECT!==PROJECT)throw Error('wrong_project');
  if(!config.hottok||config.hottok.length<16||!config.workerToken||config.workerToken.length<16)throw Error('secrets_missing');
  deliveryMessage({email:'preflight@example.invalid',serial:'LEAL-00112233-44556677-8899AABB-CCDDEEFF'},{...config,releaseValidated:true});
  const db=new RestFirestore({token:tokenProvider(env.GOOGLE_SERVICE_ACCOUNT_JSON)});
  const record=await db.doc('system/signingKey').get();
  const signer=await unlockForWorker(record.data(),env.LEAL_SIGNING_PASSPHRASE,config);
  const mail=new GmailSender({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,refreshToken:env.GMAIL_REFRESH_TOKEN});
  const Store=firestoreStoreClass(FieldValue);
  return {config,signer,mail,store:new Store(db)};
}

async function verifyDelivery(env){
  const {mail}=await initialize(env,{preflight:true});
  const credentials=mail.credentials;
  const response=await fetch('https://oauth2.googleapis.com/token',{
    method:'POST',
    body:new URLSearchParams({
      client_id:credentials.clientId,
      client_secret:credentials.clientSecret,
      refresh_token:credentials.refreshToken,
      grant_type:'refresh_token',
    }),
    signal:AbortSignal.timeout(20000),
  });
  if(!response.ok || !(await response.json()).access_token)throw Error('gmail_authorization_failed');
}

// Dependency injection is only an exported code factory for tests, never a request/env bypass.
export function workerFor({load=initialize,check=verifyDelivery,manifest=offer}={}){
  let initialized,initEnv,ready=false;
  async function deps(env){
    if(initEnv!==env){initialized=undefined;ready=false;initEnv=env;}
    if(!initialized)initialized=load(env).then(d=>{ready=true;return d;}).catch(e=>{initialized=undefined;ready=false;throw e;});
    return initialized;
  }
  const reply=(status,v)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  return {
    async fetch(request,env){
      const path=new URL(request.url).pathname;
      if(request.method==='GET'&&path==='/healthz'){
        // A health probe cannot unlock the signer or read production data.
        return reply(200,{ready:manifest.releaseValidated===true&&ready,configured:manifest.releaseValidated===true});
      }
      if(request.method!=='POST'||!['/hotmart','/internal/drain','/internal/preflight'].includes(path))return reply(404,{error:'not_found'});
      try{
        authenticate(request.headers.get(path==='/hotmart'?'x-hotmart-hottok':'x-worker-token'),path==='/hotmart'?env.HOTMART_HOTTOK:env.LEAL_DRAIN_TOKEN);
        if(path==='/internal/preflight'){
          await check(env);
          return reply(200,{dependenciesVerified:true});
        }
        if(manifest.releaseValidated!==true)return reply(503,{error:'fulfillment_not_ready'});
        if(path==='/internal/drain'){
          const d=await deps(env);let sent=0;
          for(const id of await d.store.pendingIds(1))if((await deliver(id,d.config,d.store,d.mail)).sent)sent++;
          return reply(200,{sent});
        }
        if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return reply(415,{error:'json_required'});
        const reader=request.body?.getReader(),chunks=[];let size=0;
        if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return reply(413,{error:'payload_too_large'});}chunks.push(value);}}
        let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reply(400,{error:'invalid_json'});}
        if(!body||typeof body!=='object')return reply(400,{error:'invalid_json'});
        if(body.event!=='PURCHASE_APPROVED')return reply(200,{ignored:true});
        const d=await deps(env),result=await receive(body,request.headers.get('x-hotmart-hottok'),d.config,d.store,d.signer);
        const delivery=await deliver(result.id,d.config,d.store,d.mail);
        return reply(delivery.sent?200:202,{accepted:true,duplicate:result.duplicate});
      }catch(e){
        if(e instanceof Rejected)return reply(e.code==='unauthorized'?401:422,{error:e.code});
        return reply(503,{error:'fulfillment_temporarily_unavailable'});
      }
    },
    async scheduled(event,env,ctx){
      if(manifest.releaseValidated!==true)return;
      const d=await deps(env);
      for(const id of await d.store.pendingIds(1))await deliver(id,d.config,d.store,d.mail);
    }
  };
}
export default workerFor();
