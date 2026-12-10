import { pilot } from './pilot.mjs';
import { githubAssets } from './github-assets.mjs';
import { qaFirestore } from './qa-firestore.mjs';
import { qaRoutes } from './qa-routes.mjs';
import { sessionResolver } from './session.mjs';

// Only the separate QA service may instantiate this worker.
// No new routes are added to the production Hotmart Worker.
export function qaWorker({ db, sessionStore, licenseTerms, petPublicKey,
  ownerAuthorized, resolveOwnerIdentity, verifyGlobalTarget, configuration }) {
  if (configuration.PET_QA_ENABLED !== '1' || configuration.PET_QA_CLIENT_CODE !== '007')
    return { fetch: async () => new Response(null,{status:404}) };

  const store = qaFirestore({db,resolveOwnerIdentity});
  const assets = githubAssets({
    repository:configuration.PET_QA_GITHUB_REPOSITORY,
    token:configuration.PET_QA_GITHUB_READ_TOKEN,
    expiresAt:configuration.PET_QA_GITHUB_TOKEN_EXPIRES_AT
  });
  const authorize = sessionResolver({store:sessionStore,licenseTerms});
  const service = pilot({authorize,store,assets,publicKey:petPublicKey});
  return { fetch:qaRoutes({pilot:service,store,ownerAuthorized,verifyGlobalTarget,assetHealth:assets.health}) };
}
