const labels = Object.freeze({
  firebase_token_exchange_failed:'firebase_token',
  firebase_token_response_invalid:'firebase_token',
  firestore_session_denied:'firestore_session',
  firestore_session_failed:'firestore_session',
  firestore_license_denied:'firestore_license',
  firestore_license_failed:'firestore_license',
  firestore_channel_denied:'firestore_channel',
  firestore_channel_failed:'firestore_channel',
  firestore_receipt_failed:'firestore_receipt',
  firestore_receipt_denied:'firestore_receipt',
  firestore_transaction_failed:'firestore_session',
  manifest_verification_failed:'manifest',
  key_mismatch:'manifest',
  signature_format:'manifest',
  identity_mismatch:'manifest',
  payload_mismatch:'manifest',
  manifest_crypto_failed:'manifest',
  github_release_failed:'github_download',
  github_token_unavailable:'github_download',
  github_asset_invalid:'github_asset',
  github_asset_failed:'github_asset',
  github_asset_transport_failed:'github_asset',
  github_redirect_invalid:'github_redirect',
  github_redirect_failed:'github_redirect',
  github_redirect_transport_failed:'github_redirect',
  qa_datastore_not_provisioned:'initialization',
  qa_request_unexpected:'route'
});
const googleMessages = new Set(['INVALID_REFRESH_TOKEN', 'TOKEN_EXPIRED', 'USER_DISABLED',
  'USER_NOT_FOUND', 'INVALID_GRANT_TYPE', 'PROJECT_NUMBER_MISMATCH', 'API_KEY_INVALID',
  'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_SERVICE_BLOCKED', 'INVALID_API_KEY']);

const transportNames = new Set(['TypeError','AbortError','TimeoutError','Error','NetworkError']);
export class QaFailure extends Error {
  constructor(code, status, googleMessage, transportName) {
    super(code);
    this.code = Object.hasOwn(labels,code) ? code : 'qa_request_unexpected';
    this.googleMessage = code === 'firebase_token_exchange_failed' && googleMessages.has(googleMessage)
      ? googleMessage : undefined;
    this.transportName = transportNames.has(transportName) ? transportName : undefined;
    this.upstreamStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined;
  }
}
export function safeDiagnostic(error) {
  const code = error instanceof QaFailure && Object.hasOwn(labels,error.code)
    ? error.code : 'qa_request_unexpected';
  return { stage:labels[code], code,
    ...(code === 'firebase_token_exchange_failed' && transportNames.has(error?.transportName)
      ? { transportName:error.transportName } : {}),
    ...(code === 'firebase_token_exchange_failed' && googleMessages.has(error?.googleMessage)
      ? { googleMessage:error.googleMessage } : {}),
    ...(error instanceof QaFailure && Number.isInteger(error.upstreamStatus) &&
       error.upstreamStatus >= 100 && error.upstreamStatus <= 599 ? { upstreamStatus:error.upstreamStatus } : {}) };
}
export async function firestoreStep(read, failed, denied = failed) {
  try { return await read(); }
  catch (error) {
    if (error instanceof QaFailure) throw error;
    throw new QaFailure(error?.status === 403 ? denied : failed,error?.status);
  }
}
