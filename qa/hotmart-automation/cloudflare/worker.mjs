import {createPublicKey} from 'node:crypto';
import offer from '../offer.json' with {type:'json'};
import originalPublicKey from '../original-seller-public.pem';
import homePage from './home.html';
import privacyPage from '../../../politica-de-privacidade.html';
import {authenticate, receive, deliver, deliveryMessage, signLicense, Rejected} from '../fulfillment.mjs';
import {GmailSender,safeGmailAuthorizationError} from '../gmail-sender.mjs';
import {firestoreStoreClass} from '../firestore-store-core.mjs';
const phase2aPilotCodes = new Set(['006', '007']);

import {companySync,logCompanySyncFailure} from "../../hotmart-phase2a/sync.mjs";
import {RestFirestore, FieldValue, tokenProvider, PROJECT} from './firestore-rest.mjs';

export function signerFromSecret(secret, config, publicKey = originalPublicKey) {
  if (typeof secret !== 'string') throw Error('signing_key_secret_invalid');
  const text = secret.replace(/\\n/g, '\n').trim();
  const match = text.match(/^-----BEGIN ((?:RSA )?PRIVATE KEY)-----([A-Za-z0-9+/=\s]+)-----END \1-----$/);
  const lines = match?.[2].replace(/\s/g, '').match(/.{1,64}/g);
  if (!lines) throw Error('signing_key_secret_invalid');
  const pem = '-----BEGIN ' + match[1] + '-----\n' + lines.join('\n') + '\n-----END ' + match[1] + '-----\n';
  const spki = value => createPublicKey(value).export({type: 'spki', format: 'der'});
  let derived;
  try { derived = spki(pem); } catch { throw Error('signing_key_secret_invalid'); }
  if (!derived.equals(spki(publicKey))) throw Error('wrong_signing_key');
  return (order, identity, allocation) => signLicense(order, identity, allocation, pem, publicKey, config);
}

async function initialize(env, { preflight = false, authorizedTest = false } = {}){
  const config={...offer,releaseValidated:offer.releaseValidated===true||authorizedTest,hottok:env.HOTMART_HOTTOK,workerToken:env.LEAL_DRAIN_TOKEN};
  if(!preflight && config.releaseValidated!==true)throw Error('release_not_configured');
  if(env.GOOGLE_CLOUD_PROJECT!==PROJECT)throw Error('wrong_project');
  if(!config.hottok||config.hottok.length<16||!config.workerToken||config.workerToken.length<16)throw Error('secrets_missing');
  deliveryMessage({email:'preflight@example.invalid',serial:'LEAL-00112233-44556677-8899AABB-CCDDEEFF'},{...config,releaseValidated:true});
  const signer = signerFromSecret(env.LEAL_SIGNING_KEY_PEM, config, originalPublicKey);
  const fetcher = (url, options) => fetch(url, options);
  let token;
  try {
    token=tokenProvider(env.GOOGLE_SERVICE_ACCOUNT_JSON, fetcher);
  } catch (error) {
    if(error?.message==='restricted_identity_required')throw error;
    throw Error(error instanceof SyntaxError ? 'google_service_account_json_invalid' : 'google_service_account_private_key_invalid');
  }
  const db=new RestFirestore({token, fetcher});
  const mail=new GmailSender({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,refreshToken:env.GMAIL_REFRESH_TOKEN});
  const Store=firestoreStoreClass(FieldValue);
  return {config,signer,mail,store:new Store(db)};
}

async function verifyDelivery(env){
  const {mail}=await initialize(env,{preflight:true});
  await mail.accessToken();
}

const healthInitErrors=new Set([
  'release_not_configured',
  'wrong_project',
  'secrets_missing',
  'invalid_download_url',
  'signing_key_secret_invalid',
  'wrong_signing_key',
  'restricted_identity_required',
  'google_service_account_json_invalid',
  'google_service_account_private_key_invalid',
  'gmail_oauth_not_configured',
]);

const fulfillmentErrors=new Set([
  'signing_failed','gmail_authorization_failed','gmail_access_token_missing',
  'gmail_authorization_unavailable','gmail_send_rejected','gmail_send_uncertain',
  'gmail_receipt_uncertain','invalid_mail_headers','stale_delivery_lease',
]);

function fulfillmentErrorCode(error){
  const code=error?.message;
  if(healthInitErrors.has(code)||fulfillmentErrors.has(code)||safeGmailAuthorizationError(error))return code;
  if(code==='datastore_authorization_failed'||code==='invalid_datastore_authorization')return 'firestore_auth_failed';
  if(code==='firestore_request_failed'){
    if(error.status===401)return 'firestore_auth_failed';
    if(error.status===403)return 'firestore_permission_denied';
    if(error.status===409)return 'firestore_conflict';
    return 'firestore_request_failed';
  }
  if(/^firestore_transport_(read|beginTransaction|batchGet|runQuery|commit|rollback)$/.test(code))return 'firestore_transport_failed';
  return 'fulfillment_unknown';
}

// Dependency injection is only an exported code factory for tests, never a request/env bypass.
export function workerFor({load=initialize,check=verifyDelivery,manifest=offer}={}){
  let initialized,initEnv;
  async function deps(env){
    if(initEnv!==env){initialized=undefined;initEnv=env;}
    if(!initialized)initialized=load(env).catch(e=>{initialized=undefined;throw e;});
    return initialized;
  }
  const reply=(status,v)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  return {
    async fetch(request,env){
      const path=new URL(request.url).pathname;
      if(request.method==='GET'&&(path==='/'||path==='/privacidade')){
        return new Response(path==='/'?homePage:privacyPage,{
          headers:{
            'content-type':'text/html; charset=utf-8',
            'x-content-type-options':'nosniff',
            'content-security-policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
          },
        });
      }
      if(request.method==='GET'&&(path==='/healthz'||path==='/health')){
        if(manifest.releaseValidated!==true)return reply(200,{ready:false,configured:false});
        // Initialization validates bindings locally. It performs no external calls or fulfillment.
        try{
          await deps(env);
          return reply(200,{ready:true,configured:true});
        }catch(e){
          const error=healthInitErrors.has(e?.message)?e.message:'health_init_unknown';
          console.error('health_init_failed',error);
          return reply(200,{ready:false,configured:true,error});
        }
      }
      if(path==='/v1/company-sync/reserve'||path==='/v1/company-sync/company'){
        if(env.PHASE2A_SYNC_ENABLED!=='1')return reply(404,{error:'not_found'});
        if(request.method!=='POST')return reply(405,{error:'method_not_allowed'});
        if(!env.PHASE2A_SYNC_LIMITER || env.GOOGLE_CLOUD_PROJECT!==PROJECT)
          return reply(503,{error:'sync_unavailable'});
        let syncStage='limiter';
        try {
          const ip=request.headers.get('CF-Connecting-IP');
          if(!ip)return reply(400,{error:'missing_request_context'});
          const {success}=await env.PHASE2A_SYNC_LIMITER.limit({key:ip});
          if(!success)return reply(429,{error:'rate_limited'});
          syncStage='sync_dependencies';
          const db=new RestFirestore({token:tokenProvider(env.GOOGLE_SERVICE_ACCOUNT_JSON)});
          const store={transaction: action=>db.runTransaction(raw=>action({
            get:async key=>(await raw.get(db.doc(key))).data(),
            set:(key, value, merge)=>raw.set(db.doc(key),value,{merge}),
            delete:key=>raw.delete(db.doc(key))
          }))};
          return await companySync({store,publicKey:originalPublicKey,prefix:'/v1/company-sync',allowedClientCodes:phase2aPilotCodes})(request);
        } catch (error) {
          logCompanySyncFailure(syncStage,error);
          return reply(503,{error:'sync_unavailable'});
        }
      }
      if(request.method!=='POST'||!['/hotmart','/internal/drain','/internal/preflight'].includes(path))return reply(404,{error:'not_found'});
      let stage;
      try{
        authenticate(request.headers.get(path==='/hotmart'?'x-hotmart-hottok':'x-worker-token'),path==='/hotmart'?env.HOTMART_HOTTOK:env.LEAL_DRAIN_TOKEN);
        if(path==='/internal/preflight'){
          try{
            await check(env);
            return reply(200,{dependenciesVerified:true});
          }catch(error){
            const code=safeGmailAuthorizationError(error)||
              (healthInitErrors.has(error?.message)?error.message:'preflight_failed');
            return reply(503,{dependenciesVerified:false,error:code});
          }
        }
        const salesBlocked = manifest.releaseValidated !== true;
        if (salesBlocked && path !== '/hotmart') return reply(503,{error:'fulfillment_not_ready'});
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
        if (salesBlocked) {
          const purchase = body.data?.purchase;
          if (body.id !== '8f3570aa-ab4d-415b-b110-5196ca260da4' ||
              body.event !== 'PURCHASE_APPROVED' || body.version !== '2.0.0' ||
              body.data?.product?.id !== 0 || purchase?.transaction !== 'HP16015479281022') {
            return reply(503,{error:'fulfillment_not_ready'});
          }
          let stage = 'initialize';
          try {
            const qa = await load(env, {authorizedTest: true});
            const sample = {
              version: '2.0.0',
              event: 'PURCHASE_APPROVED',
              data: {
                product: {id: offer.productId},
                buyer: {email: offer.sellerContact},
                purchase: {
                  transaction: 'QA37-HP16015479281022',
                  status: 'APPROVED',
                  offer: {code: offer.offerCode},
                  price: {currency_value: 'BRL', value: offer.priceCents / 100},
                  payment: {type: 'PIX', installments_number: 1},
                },
              },
            };
            stage = 'issue_license';
            const issued = await receive(sample, request.headers.get('x-hotmart-hottok'), qa.config, qa.store, qa.signer);
            stage = 'deliver_email';
            const delivery = await deliver(issued.id, qa.config, qa.store, qa.mail);
            if (!delivery.sent) console.warn('hotmart_qa_delivery_pending', {stage, eventId:body.id});
            return reply(delivery.sent ? 200 : 202,{test:true,sent:delivery.sent,duplicate:issued.duplicate});
          } catch (error) {
            const code = ['signing_key_secret_invalid','wrong_signing_key'].includes(error?.message)
              ? error.message : 'test_dependency_failed';
            console.error('hotmart_qa_dependency_failed',{stage,eventId:body.id,code});
            return reply(503,{test:true,error:code});
          }
        }
        if(body.event!=='PURCHASE_APPROVED')return reply(200,{ignored:true});
        stage='deps';
        const d=await deps(env);
        stage='receive';
        const signer=async (...args)=>{
          try{return await d.signer(...args);}
          catch(error){
            if(error instanceof Rejected)throw error;
            throw Error('signing_failed');
          }
        };
        const result=await receive(body,request.headers.get('x-hotmart-hottok'),d.config,d.store,signer);
        stage='deliver';
        const delivery=await deliver(result.id,d.config,d.store,d.mail);
        return reply(delivery.sent?200:202,{accepted:true,duplicate:result.duplicate});
      }catch(e){
        if(e instanceof Rejected)return reply(e.code==='unauthorized'?401:422,{error:e.code});
        if(stage)console.error('hotmart_fulfillment_failed',{stage,code:fulfillmentErrorCode(e)});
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

