import { firestoreStep } from './qa-diagnostics.mjs';
// All writes target one isolated QA document. Existing PET and license records are read only.
const qaPath = 'petQaPhase2B/007';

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
      await db.runTransaction(async tx => {
        const ref = db.doc(qaPath);
        const previous = (await tx.get(ref)).data() ?? null;
        const next = apply(previous);
        if (next && next !== previous) tx.set(ref,next);
      });
    }
  };
}
