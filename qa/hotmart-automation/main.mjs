import {readFileSync} from 'node:fs';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {FirestoreStore} from './firestore-store.mjs';
import {GmailSender} from './gmail-sender.mjs';
import {unlockSigner} from './protected-signer.mjs';
import {startServer} from './service.mjs';
import {deliveryMessage} from './fulfillment.mjs';
const offer=JSON.parse(readFileSync(new URL('./offer.json',import.meta.url)));
const config={...offer,hottok:process.env.HOTMART_HOTTOK,workerToken:process.env.LEAL_DRAIN_TOKEN};
let store,mail,signer;
// The reviewed release manifest remains false until the final installer is proven.
// There is deliberately no environment switch to bypass this release gate.
if(config.releaseValidated===true){
  try{
    if(process.env.GOOGLE_CLOUD_PROJECT!=='novo-91da7436'||process.env.FIRESTORE_EMULATOR_HOST)throw Error('wrong_environment');
    if(!config.hottok||config.hottok.length<16)throw Error('webhook_secret_missing');
    if(!config.workerToken||config.workerToken.length<16)throw Error('worker_secret_missing');
    deliveryMessage({email:'preflight@example.invalid',serial:'LEAL-00112233-44556677-8899AABB-CCDDEEFF'},config);
    const app=initializeApp({credential:applicationDefault(),projectId:'novo-91da7436'});
    const db=getFirestore(app);
    const protectedRecord=await db.doc('system/signingKey').get();
    const originalPublicKey=readFileSync(new URL('./original-seller-public.pem',import.meta.url),'utf8');
    signer=unlockSigner(protectedRecord.data(),process.env.LEAL_SIGNING_PASSPHRASE,originalPublicKey,config);
    mail=new GmailSender({clientId:process.env.GMAIL_CLIENT_ID,clientSecret:process.env.GMAIL_CLIENT_SECRET,refreshToken:process.env.GMAIL_REFRESH_TOKEN});
    store=new FirestoreStore(db);
  }catch{console.error('Fulfillment configuration not ready; no orders will be accepted.');signer=mail=store=undefined;}
}
const server=startServer({config,store,signer,mail},{port:Number(process.env.PORT||8080)});
server.once('listening',()=>console.log('Hotmart service started; no credentials or customer data are logged.'));
