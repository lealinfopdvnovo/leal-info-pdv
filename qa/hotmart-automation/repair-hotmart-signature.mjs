import {readFileSync} from 'node:fs';
import {createHash,createPublicKey} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {applicationDefault,initializeApp} from 'firebase-admin/app';
import {FieldPath,getFirestore} from 'firebase-admin/firestore';
import {signLicensePayload} from './fulfillment.mjs';

const projectId='novo-91da7436';
const transaction='HP0375729908';
const productId='9163231';
const publicKey=readFileSync(new URL('./original-seller-public.pem',import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const orderId=hash(`hotmart:${productId}:${transaction}`);

async function verificationKeys(pem){
  const publicDer=createPublicKey(pem).export({format:'der',type:'spki'});
  return {
    pss:await crypto.subtle.importKey('spki',publicDer,{name:'RSA-PSS',hash:'SHA-256'},false,['verify']),
    legacy:await crypto.subtle.importKey('spki',publicDer,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']),
  };
}

export async function classify(value,{pss,legacy}){
  try{
    const {Payload,Signature}=JSON.parse(value);
    const payload=Buffer.from(Payload,'base64'),signature=Buffer.from(Signature,'base64');
    if(await crypto.subtle.verify({name:'RSA-PSS',saltLength:32},pss,signature,payload))return 'pss';
    if(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',legacy,signature,payload))return 'pkcs1_v15';
  }catch{}
  return 'unverified';
}

async function audit(db,keys){
  const counts={pss:0,pkcs1_v15:0,unverified:0,activationMismatch:0,targetPkcs1V15:0};
  const collection=db.collection('hotmartOrders').orderBy(FieldPath.documentId()).limit(100);
  let cursor;
  for(;;){
    const page=await (cursor?collection.startAfter(cursor):collection).get();
    if(page.empty)break;
    for(const doc of page.docs){
      const {signedLicense,fingerprint}=doc.data();
      const kind=await classify(signedLicense,keys);
      counts[kind]++;
      if(doc.id===orderId&&kind==='pkcs1_v15')counts.targetPkcs1V15++;
      const activation=/^[0-9a-f]{64}$/.test(fingerprint)
        ? await db.doc('activationKeys/'+fingerprint).get() : null;
      if(activation?.data()?.signedLicense!==signedLicense||!activation?.exists)counts.activationMismatch++;
    }
    cursor=page.docs.at(-1);
  }
  return counts;
}

export async function repair(db,privateKey,pem=publicKey){
  const keys=await verificationKeys(pem);
  return db.runTransaction(async tx=>{
    const orderRef=db.doc('hotmartOrders/'+orderId);
    const order=(await tx.get(orderRef)).data();
    if(!order||order.transaction!==transaction||String(order.productId)!==productId||
       typeof order.email!=='string'||!/^LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}$/.test(order.serial)||
       !/^\d{3,9}$/.test(order.clientCode))throw Error('order_identity_invalid');
    const fingerprint=hash(`LEAL-EMAIL-SERIAL-V1\n${order.email.trim().toLowerCase()}\n${order.serial}`);
    const envelope=JSON.parse(order.signedLicense);
    const payload=Buffer.from(envelope.Payload,'base64');
    const terms=JSON.parse(payload.toString('utf8'));
    if(order.fingerprint!==fingerprint||terms.ServerSerial!=='EMAIL1-'+fingerprint||
       terms.LicensedEmail!==order.email||terms.ActivationBinding!=='email-serial-v1'||
       terms.ClientCode!==order.clientCode||!Number.isSafeInteger(terms.Revision)||terms.Revision<1||
       terms.Revision!==order.terms?.Revision)throw Error('license_identity_invalid');
    const activationRef=db.doc('activationKeys/'+fingerprint);
    const historyRef=db.doc(`clients/${order.clientCode}/licenses/${terms.Revision}`);
    const activation=(await tx.get(activationRef)).data();
    const history=(await tx.get(historyRef)).data();
    if(activation?.signedLicense!==order.signedLicense||history?.signedLicense!==order.signedLicense)
      throw Error('license_copies_diverged');
    const kind=await classify(order.signedLicense,keys);
    if(kind==='pss')return 'already_pss';
    if(kind!=='pkcs1_v15')throw Error('original_signature_unverified');
    const signature=await signLicensePayload(payload,privateKey,pem);
    const signedLicense=JSON.stringify({Payload:envelope.Payload,Signature:signature.toString('base64')});
    for(const ref of [orderRef,activationRef,historyRef])tx.update(ref,{signedLicense});
    return 'repaired';
  });
}

async function main(){
  const args=process.argv.slice(2);
  const apply=args.length===2&&args[0]==='--apply'&&args[1]===transaction;
  if(!apply&&(args.length!==1||args[0]!=='--audit'))throw Error('invalid_arguments');
  if(process.env.FIRESTORE_EMULATOR_HOST)throw Error('cloud_project_required');
  const app=initializeApp({credential:applicationDefault(),projectId});
  const db=getFirestore(app);
  if(!apply){
    console.log(JSON.stringify(await audit(db,await verificationKeys(publicKey))));
    return;
  }
  if(!process.env.HOTMART37_SIGNING_PEM_FILE)throw Error('signing_pem_file_required');
  const pem=readFileSync(process.env.HOTMART37_SIGNING_PEM_FILE);
  try{console.log(await repair(db,pem));}finally{pem.fill(0);}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(error=>{
    const safe=new Set(['invalid_arguments','cloud_project_required','signing_pem_file_required',
      'order_identity_invalid','license_identity_invalid','license_copies_diverged','original_signature_unverified']);
    console.error(safe.has(error?.message)?error.message:'operation_failed');
    process.exitCode=1;
  });
}
