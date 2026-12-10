import { QaFailure } from './qa-diagnostics.mjs';

// The repository and credential come from QA configuration, never from a client or manifest.
const downloadHosts = new Set(['release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
export function githubTokenHealth(expiresAt, clock = Date.now) {
  const expiry = typeof expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(expiresAt)
    ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expiry) || new Date(expiry).toISOString() !== expiresAt.replace('Z','.000Z'))
    return { status:'expiration_unconfigured', daysRemaining:null };
  const remaining = expiry - clock();
  return { status:remaining <= 0 ? 'expired' : remaining < 30 * 86400000 ? 'expires_soon' : 'ok',
    daysRemaining:Math.max(0,Math.ceil(remaining / 86400000)) };
}
export function githubAssets({ repository, token, expiresAt, clock = Date.now, fetcher = (url, options) => fetch(url, options) }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !token) throw new Error('invalid_asset_configuration');
  return {
    health:() => githubTokenHealth(expiresAt,clock),
    async open(assetId, manifest) {
      if (['expired','expiration_unconfigured'].includes(githubTokenHealth(expiresAt,clock).status))
        throw new QaFailure('github_token_unavailable');
      if (!/^[1-9]\d{0,19}$/.test(assetId)) throw new QaFailure('github_asset_invalid');
      const endpoint = 'https://api.github.com/repos/' + repository + '/releases/assets/' + assetId;
      async function request(url, stage, headers) {
        let response;
        try { response = await fetcher(url, { redirect:'manual', ...(headers ? { headers } : {}) }); }
        catch { throw new QaFailure(stage === 'asset' ? 'github_asset_transport_failed' : 'github_redirect_transport_failed'); }
        console.info('pet_qa_github_http',{stage,status:response.status});
        return response;
      }
      let response = await request(endpoint,'asset',{
        'User-Agent':'leal-pdv-pet-qa-007', Accept:'application/octet-stream',
        'X-GitHub-Api-Version':'2022-11-28', Authorization:'Bearer ' + token.trim()
      });
      let stage = 'asset';
      if (response.status === 302) {
        let url;
        try { url = new URL(response.headers.get('location')); }
        catch { throw new QaFailure('github_redirect_invalid',response.status); }
        if (url.protocol !== 'https:' || !downloadHosts.has(url.hostname) ||
            url.port || url.username || url.password) throw new QaFailure('github_redirect_invalid',response.status);
        stage = 'redirect';
        response = await request(url.href,stage);
      }
      const length = response.headers.get('content-length');
      if (response.status !== 200 || !response.body || (length !== null && Number(length) !== manifest.size))
        throw new QaFailure(stage === 'asset' ? 'github_asset_failed' : 'github_redirect_failed',response.status);
      let total = 0;
      const body = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          total += chunk.byteLength;
          if (total > manifest.size) throw new Error('integrity_failed');
          controller.enqueue(chunk);
        },
        flush() {
          if (total !== manifest.size) throw new Error('integrity_failed');
        }
      }));
      return new Response(body,{headers:{'content-type':'application/octet-stream','cache-control':'private, no-store'}});
    }
  };
}
