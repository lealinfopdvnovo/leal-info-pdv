import { RestFirestore } from '../../hotmart-automation/cloudflare/firestore-rest.mjs';
import licencePublicKey from '../../hotmart-automation/original-seller-public.pem';
import petPublicKey from '../pet-qa-007-public.pem';

const host = 'https://securetoken.googleapis.com/v1/token';
const ownerEmail = 'lealinfopdvnovo@gmail.com';
const fingerprint = /^[a-f0-9]{64}$/;

export function firebaseAdapters(env) {
  if (!env.PET_QA_FIREBASE_WEB_API_KEY || !env.PET_QA_FIREBASE_REFRESH_TOKEN) return null;
  const apiKey = encodeURIComponent(env.PET_QA_FIREBASE_WEB_API_KEY);
  let token, expiry = 0, pending;
  const getToken = async () => {
    if (token && Date.now() < expiry) return token;
    if (!pending) {
      pending = (async () => {
        const response = await fetch(host + '?key=' + apiKey,{method:'POST',
          body:new URLSearchParams({grant_type:'refresh_token',refresh_token:env.PET_QA_FIREBASE_REFRESH_TOKEN})});
        if (!response.ok) throw new Error('qa_firebase_auth_failed');
        const data = await response.json();
        if (!data.id_token || !Number.isFinite(Number(data.expires_in)))
          throw new Error('qa_firebase_auth_failed');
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
    sessionStore:{transaction:fn=>db.runTransaction(tx=>fn({get:async path=>(await tx.get(db.doc(path))).data()}))},
    async ownerAuthorized(credential) {
      const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(credential ?? '');
      if (!match) return false;
      const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+apiKey,{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({idToken:match[1]})
      });
      if (!response.ok) return false;
      const account = (await response.json()).users?.[0];
      return account?.email === ownerEmail && account.emailVerified === true && account.disabled !== true;
    },
    async resolveOwnerIdentity() {
      const client = (await db.doc('clients/007').get()).data();
      const id = client?.publishedActivationId;
      if (client?.active !== true || client.source !== 'hotmart' || !fingerprint.test(id)) return null;
      const terms = await licenseTerms((await db.doc('activationKeys/'+id).get()).data(),id,Date.now());
      if (terms?.ClientCode !== '007' || terms.Active !== true || terms.DistributionProfile !== 'universal-v1' ||
          terms.ActivationBinding !== 'email-serial-v1' || terms.Revision !== client.lastRevision ||
          terms.Plan !== client.plan || terms.LicensedEmail !== client.email) return null;
      return {code:'007',source:'hotmart',active:true,activationId:id};
    },
    // No GLOBAL manifest authority is configured for this pilot.
    verifyGlobalTarget:async () => null
  };
}
