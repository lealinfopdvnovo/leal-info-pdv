import { RestFirestore } from '../../hotmart-automation/cloudflare/firestore-rest.mjs';
import licencePublicKey from '../../hotmart-automation/original-seller-public.pem';
import petPublicKey from '../pet-qa-007-public.pem';
import { matchesSession } from '../session.mjs';

import { exchangeFirebaseToken, firebaseReferer } from '../firebase-token.mjs';
import { firestoreStep } from '../qa-diagnostics.mjs';
const ownerEmail = 'lealinfopdvnovo@gmail.com';
const fingerprint = /^[a-f0-9]{64}$/;

export function firebaseAdapters(env) {
  const apiKey = env.PET_QA_FIREBASE_WEB_API_KEY?.trim();
  const refreshToken = env.PET_QA_FIREBASE_REFRESH_TOKEN?.trim();
  if (!apiKey || !refreshToken) return null;
  let token, expiry = 0, pending;
  const getToken = async () => {
    if (token && Date.now() < expiry) return token;
    if (!pending) {
      pending = (async () => {
        const data = await exchangeFirebaseToken(apiKey,refreshToken);
        token = data.id_token;
        expiry = Date.now() + Math.max(0,Number(data.expires_in) - 90) * 1000;
        return token;
      })().finally(() => {pending = null;});
    }
    return pending;
  };
  const db = new RestFirestore({token:getToken});
  let key;
  async function licenseTerms(record, activationId, now) {
    if (record?.enabled !== true || !fingerprint.test(activationId)) return null;
    try {
      const envelope = JSON.parse(record.signedLicense);
      const payload = Buffer.from(envelope.Payload,'base64');
      key ??= crypto.subtle.importKey('spki',Buffer.from(licencePublicKey.replace(/-----[^-]+-----|\s+/g,''),'base64'),
        {name:'RSA-PSS',hash:'SHA-256'},false,['verify']);
      if (!await crypto.subtle.verify({name:'RSA-PSS',saltLength:32},await key,
        Buffer.from(envelope.Signature,'base64'),payload)) return null;
      const terms = JSON.parse(payload.toString('utf8'));
      if (terms.ServerSerial !== 'EMAIL1-' + activationId ||
          (terms.ExpiresUtc != null && !(Date.parse(terms.ExpiresUtc) > now))) return null;
      return terms;
    } catch { return null; }
  }
  return {
    db,petPublicKey,licenseTerms,
    sessionStore:{transaction:fn=>firestoreStep(() => db.runTransaction(tx=>fn({
      get:path=>firestoreStep(async () => (await tx.get(db.doc(path))).data(),
        path === 'companySyncSessions/007' ? 'firestore_session_failed' : 'firestore_license_failed',
        path === 'companySyncSessions/007' ? 'firestore_session_denied' : 'firestore_license_denied')
    })),'firestore_transaction_failed')},
    async ownerAuthorized(credential) {
      const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(credential ?? '');
      if (!match) return false;
      const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{
        method:'POST',headers:{'content-type':'application/json',Referer:firebaseReferer},body:JSON.stringify({idToken:match[1]})
      });
      if (!response.ok) return false;
      const account = (await response.json()).users?.[0];
      return account?.email === ownerEmail && account.emailVerified === true && account.disabled !== true;
    },
    async resolveOwnerIdentity() {
      const session = (await db.doc('companySyncSessions/007').get()).data();
      const id = session?.activationId;
      if (typeof id !== 'string' || !fingerprint.test(id) ||
          !Number.isSafeInteger(session.expiresAt) || session.expiresAt <= Date.now()) return null;
      const terms = await licenseTerms((await db.doc('activationKeys/'+id).get()).data(),id,Date.now());
      if (!matchesSession(terms,session)) return null;
      return {code:'007',source:'hotmart',active:true,activationId:id};
    },
    // No GLOBAL manifest authority is configured for this pilot.
    verifyGlobalTarget:async () => null
  };
}
