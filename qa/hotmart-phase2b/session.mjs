import { createHash, timingSafeEqual } from 'node:crypto';

const hex = /^[a-f0-9]{64}$/;
const digest = token => createHash('sha256').update(token).digest();

// The QA worker receives the existing datastore and the original licence public key.
// It reads production licence/session records, but the PET adapter must write to a QA namespace.
export function sessionResolver({ store, licenseTerms, clock = Date.now }) {
  return async credential => {
    const match = /^Bearer 007\.([a-f0-9]{64})$/.exec(credential ?? '');
    if (!match) return null;
    return store.transaction(async tx => {
      const session = await tx.get('companySyncSessions/007');
      if (!session || !hex.test(session.tokenHash) || !hex.test(session.activationId) ||
          !Number.isSafeInteger(session.expiresAt) || session.expiresAt <= clock() ||
          !timingSafeEqual(digest(match[1]),Buffer.from(session.tokenHash,'hex'))) return null;
      const terms = await licenseTerms(await tx.get('activationKeys/' + session.activationId),
        session.activationId,clock());
      const client = await tx.get('clients/007');
      if (!terms || terms.ClientCode !== '007' || terms.Active !== true ||
          terms.ActivationBinding !== 'email-serial-v1' || terms.DistributionProfile !== 'universal-v1' ||
          terms.Revision !== session.revision || client?.active !== true || client.source !== 'hotmart' ||
          client.publishedActivationId !== session.activationId || client.lastRevision !== terms.Revision ||
          client.email !== terms.LicensedEmail || client.plan !== terms.Plan) return null;
      return { code:'007', active:true, source:'hotmart', activationId:session.activationId };
    });
  };
}
