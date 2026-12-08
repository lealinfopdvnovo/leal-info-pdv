import offer from './offer.json' with {type:'json'};
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,webcrypto} from 'node:crypto';
import {once} from 'node:events';
import {startServer} from './service.mjs';
import {GmailSender} from './gmail-sender.mjs';
import {unlockSigner} from './protected-signer.mjs';
import {signLicense} from './fulfillment.mjs';
const keys=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});
const config={priceCents:offer.priceCents,hottok:'synthetic-test-token-only',productId:9163231,offerCode:'1sgkszfo',plan:'standard',computerLimit:2,sellerContact:'support@example.invalid',releaseValidated:true,downloadUrl:'https://downloads.example.invalid/Setup.exe',allowedDownloadHosts:['downloads.example.invalid']};
const approved=()=>({version:'2.0.0',event:'PURCHASE_APPROVED',data:{product:{id:9163231},buyer:{email:'buyer@example.invalid'},purchase:{transaction:'SYNTHETIC_HTTP_123',status:'APPROVED',offer:{code:'1sgkszfo'},price:{currency_value:'BRL',value:config.priceCents / 100},payment:{type:'PIX',installments_number:1}}}});
class StoreFixture{
 supportsAmbiguityQuarantine=true;rows=new Map();sequence=100;tail=Promise.resolve();
 async transaction(fn){const job=this.tail.then(async()=>{const staged=new Map(this.rows);let n=this.sequence;const result=await fn({getOrder:async id=>staged.get(id),reserveNewClient:async()=>({clientCode:String(++n),revision:1}),createFulfillment:async r=>staged.set(r.id,r)});this.rows=staged;this.sequence=n;return result;});this.tail=job.catch(()=>{});return job;}
 async claimOutbox(id){const r=this.rows.get(id);if(r?.status!=='queued')return null;r.status='dispatching';return {...r,lease:'test-lease'};}
 async markDelivered(id){this.rows.get(id).status='delivered';}
 async releaseOutbox(id,lease,{uncertain}={}){this.rows.get(id).status=uncertain?'delivery_uncertain':'queued';}
}
const signer=(o,i,a)=>signLicense(o,i,a,keys.privateKey,keys.publicKey,config);
async function withServer(dependencies,fn){const s=startServer(dependencies,{host:'127.0.0.1',port:0});await once(s,'listening');try{await fn('http://127.0.0.1:'+s.address().port);}finally{s.closeAllConnections();await new Promise(r=>s.close(r));}}
const options=body=>({method:'POST',headers:{'content-type':'application/json','x-hotmart-hottok':config.hottok},body:JSON.stringify(body)});
test('HTTP endpoint delivers once and never exposes license or buyer in response',async()=>{
 const store=new StoreFixture();let sent=0;
 await withServer({config,store,signer,mail:{supportsDurableIdempotency:true,send:async()=>{sent++;return{id:'synthetic-receipt'};}}},async url=>{
   let r=await fetch(url+'/hotmart',{...options(approved()),headers:{'content-type':'application/json','x-hotmart-hottok':'forged'}});assert.equal(r.status,401);
   r=await fetch(url+'/hotmart',options(approved()));assert.equal(r.status,200);const body=await r.text();assert(!body.includes('buyer@'));assert(!body.includes('LEAL-'));
   r=await fetch(url+'/hotmart',options(approved()));assert.equal(r.status,202);assert.equal(sent,1);assert.equal(store.rows.size,1);
 });
});
test('HTTP endpoint refuses purchases while final installer gate is closed',async()=>{
 await withServer({config:{...config,releaseValidated:false},store:null,signer:null,mail:null},async url=>{const h=await(await fetch(url+'/healthz')).json();assert.equal(h.ready,false);assert.equal((await fetch(url+'/hotmart',options(approved()))).status,503);});
});
test('HTTP rejects malformed, oversized or wrong-price input before issuing',async()=>{
 const store=new StoreFixture();await withServer({config,store,signer,mail:{}},async url=>{
   assert.equal((await fetch(url+'/hotmart',{...options({}),body:'{'})).status,400);
   assert.equal((await fetch(url+'/hotmart',{...options({}),body:'x'.repeat(65537)})).status,413);
   const bad=approved();bad.data.purchase.price.value=(config.priceCents + 1) / 100;assert.equal((await fetch(url+'/hotmart',options(bad))).status,422);
   assert.equal(store.rows.size,0);
 });
});
test('Gmail adapter makes real API-shaped requests with MIME plain text and HTML',async()=>{
 const calls=[];const mail=new GmailSender({clientId:'synthetic',clientSecret:'synthetic',refreshToken:'synthetic',fetcher:async(url,options)=>{calls.push({url,options});return calls.length===1?Response.json({access_token:'synthetic-access-token'}):Response.json({id:'synthetic-mail-id'});}});
 const receipt=await mail.send({to:'buyer@example.invalid',subject:'Licença PDV',text:'Teste de licença',html:'<b>Teste de licença</b>'},{idempotencyKey:'leal-license-'+'a'.repeat(64)});
 assert.equal(receipt.id,'synthetic-mail-id');assert.equal(calls.length,2);assert.match(calls[1].url,/gmail\/v1\/users\/lealinfopdvnovo%40gmail.com\/messages\/send$/);
 const mime=Buffer.from(JSON.parse(calls[1].options.body).raw,'base64url').toString();assert.match(mime,/Content-Type: multipart\/alternative/);assert.match(mime,/text\/html; charset=UTF-8/);assert.match(mime,/To: buyer@example.invalid\r\n/);assert(!mime.includes('Bcc:'));
});
test('ambiguous Gmail timeout is quarantined; Hotmart retry cannot send twice',async()=>{
 const store=new StoreFixture();let calls=0;
 const mail=new GmailSender({clientId:'synthetic',clientSecret:'synthetic',refreshToken:'synthetic',fetcher:async url=>{if(url.includes('oauth2'))return Response.json({access_token:'synthetic'});calls++;throw Error('synthetic network timeout after possible send');}});
 await withServer({config,store,signer,mail},async url=>{
   assert.equal((await fetch(url+'/hotmart',options(approved()))).status,503);
   assert.equal([...store.rows.values()][0].status,'delivery_uncertain');
   assert.equal((await fetch(url+'/hotmart',options(approved()))).status,202);assert.equal(calls,1);
 });
});
test('Gmail failed authorization is retryable and never attempts message send',async()=>{
 const mail=new GmailSender({clientId:'synthetic',clientSecret:'synthetic',refreshToken:'synthetic',fetcher:async()=>new Response('',{status:401})});
 await assert.rejects(mail.send({},{idempotencyKey:'unused'}),e=>e.definitelyNotSent===true);
});
test('protected signer decrypts browser AES-GCM format and preserves original RSA key',async()=>{
 const passphrase='synthetic-passphrase-only',salt=webcrypto.getRandomValues(new Uint8Array(16)),iv=webcrypto.getRandomValues(new Uint8Array(12));
 const material=await webcrypto.subtle.importKey('raw',Buffer.from(passphrase),'PBKDF2',false,['deriveKey']);
 const key=await webcrypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt']);
 const cipher=await webcrypto.subtle.encrypt({name:'AES-GCM',iv},key,Buffer.from(keys.privateKey));
 const record={salt:Buffer.from(salt).toString('base64'),iv:Buffer.from(iv).toString('base64'),cipher:Buffer.from(cipher).toString('base64'),iterations:100000};
 const unlocked=await unlockSigner(record,passphrase,keys.publicKey,config);
 assert.equal(typeof unlocked,'function');await assert.rejects(()=>unlockSigner(record,'wrong-passphrase-value',keys.publicKey,config));
 const other=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'}});
 await assert.rejects(()=>unlockSigner(record,passphrase,other.publicKey,config),{code:'wrong_signing_key'});
});

test('Gmail OAuth exposes only known codes and never sends after refresh rejection',async()=>{
 for(const [remote,expected] of [['invalid_grant','invalid_grant'],['invalid_client','invalid_client'],['private-detail','gmail_authorization_failed']]){
   let calls=0;
   const sender=new GmailSender({clientId:'synthetic',clientSecret:'synthetic',refreshToken:'synthetic',
     fetcher:async()=>{calls++;return Response.json({error:remote,error_description:'private-detail'},{status:400});}});
   await assert.rejects(sender.send({},{idempotencyKey:'synthetic'}),{message:expected,definitelyNotSent:true});
   assert.equal(calls,1);
 }
});
