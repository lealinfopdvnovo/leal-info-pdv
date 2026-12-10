import bootstrap from './worker/worker.mjs';
import { qaWorker } from './qa-worker.mjs';

// Adapter factory is supplied only by the QA entry point after provisioning a
// dedicated datastore identity. The live bootstrap never imports production secrets.
export function workerWithQaAdapters(createAdapters) {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      if (pathname === '/qa/health') return bootstrap.fetch(request,env);
      if (env.PET_QA_ENABLED !== '1' || env.PET_QA_CLIENT_CODE !== '007')
        return new Response(null,{status:404,headers:{'cache-control':'no-store'}});
      try {
        const adapters = await createAdapters(env);
        if (!adapters) throw new Error('qa_datastore_not_provisioned');
        return await qaWorker({...adapters,configuration:env}).fetch(request,env);
      } catch {
        return Response.json({error:'pet_qa_unavailable'},{status:503,headers:{'cache-control':'no-store'}});
      }
    }
  };
}
