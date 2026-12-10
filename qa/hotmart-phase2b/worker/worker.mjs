const SERVICE = 'leal-pdv-pet-qa-007';
const expirationFormat = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function githubHealth(env, now = Date.now()) {
  if (!env.PET_QA_GITHUB_READ_TOKEN?.trim())
    return { status:'token_missing', message:'token ausente', daysRemaining:null };
  const value = env.PET_QA_GITHUB_TOKEN_EXPIRES_AT;
  const expiry = typeof value === 'string' && expirationFormat.test(value) ? Date.parse(value) : NaN;
  if (!Number.isFinite(expiry) || new Date(expiry).toISOString() !== value.replace('Z','.000Z'))
    return { status:'expiration_unconfigured', message:'validade não configurada', daysRemaining:null };
  const remaining = expiry - now;
  const daysRemaining = Math.max(0,Math.ceil(remaining / 86400000));
  if (remaining <= 0) return {status:'expired',message:'token expirado',daysRemaining};
  if (remaining < 30 * 86400000)
    return {status:'expires_soon',message:'token vence em menos de 30 dias',daysRemaining};
  return {status:'ok',message:'validade configurada',daysRemaining};
}

export default {
  fetch(request, env) {
    const headers = { 'cache-control':'no-store' };
    const {pathname} = new URL(request.url);
    if (pathname !== '/qa/health')
      return new Response(null,{status:404,headers});
    if (request.method !== 'GET')
      return new Response(null,{status:405,headers:{...headers,allow:'GET'}});
    return Response.json({ service:SERVICE, clientCode:'007', status:'online',
      firestoreWrites:env.PET_QA_ENABLED === '1' && env.PET_QA_CLIENT_CODE === '007' &&
        env.PET_QA_FIREBASE_REFRESH_TOKEN?.trim() && env.PET_QA_FIREBASE_WEB_API_KEY?.trim()
        ? 'enabled' : 'disabled', github:githubHealth(env) },{headers});
  }
};
