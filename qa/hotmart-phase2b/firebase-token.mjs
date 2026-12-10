import { QaFailure } from './qa-diagnostics.mjs';

export const firebaseReferer = 'https://novo-91da7436.web.app/';
export async function exchangeFirebaseToken(apiKey, refreshToken, send = (url, options) => fetch(url, options)) {
  let response;
  try {
    response = await send('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(apiKey), {
      method:'POST', redirect:'error',
      headers:{ Referer:firebaseReferer },
      body:new URLSearchParams({grant_type:'refresh_token',refresh_token:refreshToken})
    });
  } catch {
    throw new QaFailure('firebase_token_exchange_failed');
  }
  if (!response.ok) throw new QaFailure('firebase_token_exchange_failed',response.status);
  let data;
  try { data = await response.json(); }
  catch { throw new QaFailure('firebase_token_response_invalid',response.status); }
  if (typeof data?.id_token !== 'string' || !data.id_token || !Number.isFinite(Number(data.expires_in)) || !(Number(data.expires_in) > 0))
    throw new QaFailure('firebase_token_response_invalid',response.status);
  return data;
}
