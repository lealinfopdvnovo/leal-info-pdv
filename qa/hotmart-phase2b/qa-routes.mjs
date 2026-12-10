import { panelStatus } from './pilot.mjs';
import { safeDiagnostic } from './qa-diagnostics.mjs';

const cache = { 'cache-control':'private, no-store' };
const json = (value,status = 200) => Response.json(value,{status,headers:cache});
const getRoutes = new Set(['/qa/pet/007/panel','/qa/pet/007/health']);
const postRoutes = new Set(['/qa/pet/007/query','/qa/pet/007/download','/qa/pet/007/report',
  '/qa/pet/007/global','/qa/pet/007/publish']);
const known = new Map([['forbidden',403],['invalid_report',400],['invalid_version',400],
  ['invalid_pet_api',400],['not_available',404]]);

async function smallJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('bad_request');
  let size = 0;
  let text = '';
  const decoder = new TextDecoder('utf-8',{fatal:true});
  try {
    for (;;) {
      const { done,value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) { await reader.cancel(); throw new Error('bad_request'); }
      text += decoder.decode(value,{stream:true});
    }
    const body = JSON.parse(text + decoder.decode());
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('bad_request');
    return body;
  } catch { throw new Error('bad_request'); }
  finally { reader.releaseLock(); }
}

export function qaRoutes({ pilot, store, ownerAuthorized, verifyGlobalTarget, assetHealth }) {
  return async request => {
    const path = new URL(request.url).pathname;
    if (!getRoutes.has(path) && !postRoutes.has(path)) return json({error:'not_found'},404);
    if (request.method !== (getRoutes.has(path) ? 'GET' : 'POST')) return json({error:'method_not_allowed'},405);
    const auth = request.headers.get('authorization');
    try {
      if (getRoutes.has(path)) {
        if (!await ownerAuthorized(auth)) return json({error:'forbidden'},403);
        return json(path.endsWith('/panel') ? panelStatus(await store.get('007')) : {githubToken:assetHealth()});
      }
      const body = await smallJson(request);
      if (path.endsWith('/publish')) {
        if (!await ownerAuthorized(auth)) return json({error:'forbidden'},403);
        await pilot.publish({owner:true},body.envelope,body.assetId);
        return new Response(null,{status:204,headers:cache});
      }
      if (path.endsWith('/query')) return json(await pilot.query(auth,body.installedVersion,body.core,body.api));
      if (path.endsWith('/download'))
        return await pilot.download(auth,body.version,body.installedVersion,body.core,body.api);
      if (path.endsWith('/report')) {
        await pilot.report(auth,body.version,body.outcome,body.code);
        return new Response(null,{status:204,headers:cache});
      }
      const target = await verifyGlobalTarget(body.globalEnvelope);
      if (!target) return json({error:'invalid_global_target'},400);
      return json({allowed:await pilot.checkGlobal(auth,body.installedEnvelope,target.version,target.api)});
    } catch(error) {
      const status = error.message === 'bad_request' ? 400 : known.get(error.message) ?? 503;
      if (status === 503) console.error('pet_qa_request_failed', path.split('/').at(-1), safeDiagnostic(error));
      return json({error:status === 503 ? 'pet_qa_unavailable' : error.message},status);
    }
  };
}
