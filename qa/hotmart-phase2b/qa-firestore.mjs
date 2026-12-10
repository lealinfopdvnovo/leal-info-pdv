import { decode, encode } from '../hotmart-automation/cloudflare/firestore-rest.mjs';
import { firestoreStep, QaFailure } from './qa-diagnostics.mjs';

// All writes target this single QA document, using the Firebase UID token.
const qaPath = 'petQaPhase2B/007';
const document = '/' + qaPath;

export function qaFirestore({ db, resolveOwnerIdentity }) {
  return {
    async get(code) {
      if (code !== '007') return null;
      return firestoreStep(async () => (await db.doc(qaPath).get()).data() ?? null,
        'firestore_channel_failed','firestore_channel_denied');
    },
    async getIdentity(code) {
      if (code !== '007') return null;
      return resolveOwnerIdentity();
    },
    async change(code, apply) {
      if (code !== '007') throw new Error('forbidden');
      for (let attempt = 0; attempt < 3; attempt++) {
        const current = await firestoreStep(async () => {
          try { return await db.request(document,undefined,'GET'); }
          catch (error) { if (error?.status === 404) return null; throw error; }
        },'firestore_channel_failed','firestore_channel_denied');
        const previous = current ? Object.fromEntries(
          Object.entries(current.fields ?? {}).map(([name,value]) => [name,decode(value)])) : null;
        const next = apply(previous);
        if (!next || next === previous) return;
        const changes = Object.entries(next).filter(([name,value]) => !Object.is(previous?.[name],value));
        if (!changes.length) return;
        const params = new URLSearchParams();
        if (current) {
          if (!current.updateTime) throw new QaFailure('firestore_channel_failed');
          params.set('currentDocument.updateTime',current.updateTime);
        } else params.set('currentDocument.exists','false');
        for (const [name] of changes) params.append('updateMask.fieldPaths',name);
        const fields = Object.fromEntries(changes.map(([name,value]) => [name,encode(value)]));
        try {
          await firestoreStep(() => db.request(document + '?' + params,{fields},'PATCH'),
            'firestore_receipt_failed','firestore_receipt_denied');
          return;
        } catch (error) {
          if (![409,412].includes(error.upstreamStatus) || attempt === 2) throw error;
        }
      }
    }
  };
}
