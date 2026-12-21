// QA 474: authenticated, registered terminal attestation for a committed local close.
// Not a proof of genuine sales if a terminal is compromised. Enrollment must
// be performed by the isolated 474 activation service, never by this endpoint.
import {createPublicKey,verify,webcrypto} from 'node:crypto';
import {commerce} from './commerce.mjs';
const deny=()=>{throw Error('denied');};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(x);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const keys=['terminalId','closureId','businessDay','totalSoldCents','signature'];
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function closingReceiptBytes(s,r){
 // Explicit ASCII encoding with LF separators; no locale, optional fields or JSON ordering dependency.
 if(![s?.company,s?.activation,s?.user,r?.terminalId,r?.closureId].every(id)||!validDate(r.businessDay)||!Number.isSafeInteger(r.totalSoldCents)||r.totalSoldCents<0)deny();
 return Buffer.from(['474:committed-close:v1',s.company,s.activation,s.user,r.terminalId,r.closureId,r.businessDay,String(r.totalSoldCents)].join('\n'),'ascii');
}
export function makeCloseReceipt({auth,store,enrolledTerminal}){
 if(typeof auth!=='function'||typeof enrolledTerminal!=='function'||typeof store?.transaction!=='function')deny();
 return async (token,r)=>{
  let phase='receipt_shape';
  try{
  if(!exact(r,keys)||typeof r.signature!=='string'||r.signature.length>128)deny();
  phase='session';
  const s=await auth(token);if(!s||s.generation!=='474'||s.active!==true||s.device!=='desktop'||!['plus','pro'].includes(s.plan)||!['owner','operator'].includes(s.role)||!id(s.ownerUser))deny();
  phase='receipt_bytes';
  const bytes=closingReceiptBytes(s,r);
  // Session must be bound to the very terminal enrolled under this activation.
  phase='terminal_binding';
  if(s.terminalId!==r.terminalId)deny();
  phase='terminal_lookup';
  const t=await enrolledTerminal(s.company,s.activation,r.terminalId);
  if(!t||t.generation!=='474'||t.company!==s.company||t.activation!==s.activation||t.terminalId!==r.terminalId||t.active!==true||typeof t.publicKey!=='string'||t.publicKey.length>512)deny();
  phase='signature_format';
  const signature=Buffer.from(r.signature,'base64');if(signature.length!==64||signature.toString('base64')!==r.signature)deny();
  phase='signature_verify';
  const key=createPublicKey(t.publicKey);if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')deny();
  // The Windows signature is IEEE P1363. WebCrypto ECDSA P-256 verifies
  // exactly that same 64-byte signature and canonical message. No alternate
  // public key, payload, algorithm, or bypass. Compare legacy Node verifier
  // only as diagnostic evidence (never authorize on its own).
  let nodeResult='error';
  try{nodeResult=verify('sha256',bytes,{key,dsaEncoding:'ieee-p1363'},signature)?'valid':'invalid';}catch{}
  const wc=await webcrypto.subtle.importKey('spki',key.export({type:'spki',format:'der'}),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const valid=await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},wc,signature,bytes);
  console.info(JSON.stringify({event:'qa474_close_signature',node:nodeResult,webcrypto:valid?'valid':'invalid'}));
  if(!valid)deny();
  // Re-resolve authentication before committing to avoid session substitution.
  const svc=commerce({store,auth:async c=>{const current=await auth(c);return current&&['generation','company','activation','user','ownerUser','terminalId','device','role','plan','active'].every(k=>current[k]===s[k])?current:null;}});
  phase='firestore_commit';
  const result=await svc.confirmClose(token,{committed:async(scope,closureId)=>scope[0]===s.company&&scope[1]===s.activation&&closureId===r.closureId?{id:closureId,status:'committed',businessDay:r.businessDay,totalSoldCents:r.totalSoldCents,ownerUser:s.ownerUser}:null},r.closureId);
  console.info(JSON.stringify({event:'qa474_close_persisted',queued:result.queued===true,duplicate:result.duplicate===true}));
  return result;
  }catch(e){console.info(JSON.stringify({event:'qa474_close_denied',phase}));throw e;}
 };
}
