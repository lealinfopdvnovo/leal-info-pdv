import {pbkdf2Sync,createDecipheriv,createPrivateKey} from 'node:crypto';
import {signLicense} from './fulfillment.mjs';
export async function unlockSigner(record,passphrase,originalPublicKey,config){
  if(typeof passphrase!=='string'||passphrase.length<12)throw Error('protected_signing_secret_required');
  if(!record||!Number.isInteger(record.iterations)||record.iterations<100000||record.iterations>2000000)throw Error('invalid_encrypted_signer');
  const derived=pbkdf2Sync(passphrase,Buffer.from(record.salt,'base64'),record.iterations,32,'sha256');
  let clear;
  try{
    const encrypted=Buffer.from(record.cipher,'base64'),iv=Buffer.from(record.iv,'base64');
    if(iv.length!==12||encrypted.length<17)throw Error('invalid_encrypted_signer');
    const decipher=createDecipheriv('aes-256-gcm',derived,iv);decipher.setAuthTag(encrypted.subarray(-16));
    clear=Buffer.concat([decipher.update(encrypted.subarray(0,-16)),decipher.final()]);
    const privateKey=createPrivateKey(clear);
    // Check against the ORIGINAL PDV public key before retaining the signer.
    const probe={email:'signer-check@example.invalid'};
    const identity={fingerprint:'a'.repeat(64)};
    await signLicense(probe,identity,{clientCode:'999',revision:1},privateKey,originalPublicKey,config);
    return (order,identity,allocation)=>signLicense(order,identity,allocation,privateKey,originalPublicKey,config);
  }finally{derived.fill(0);clear?.fill(0);}
}
