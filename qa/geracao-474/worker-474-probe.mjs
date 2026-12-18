// Isolated 474 QA only. No public endpoint and no customer data.
// Deploy only after explicit approval, with routes/workers.dev/preview URLs disabled.
// Set PROBE_SLOT_UTC to one exact UTC ISO minute corresponding to scheduledTime.
// No invocation outside that minute can call Google.
import { probe } from './iam-probe.mjs';
function scheduledSlot(event, env) {
  return env?.GENERATION === '474' && env?.PROBE_ENABLED === 'true'
    && typeof env.PROBE_SLOT_UTC === 'string'
    && Number.isFinite(event?.scheduledTime)
    && new Date(event.scheduledTime).toISOString() === env.PROBE_SLOT_UTC;
}
export function eligible(event, env) {
  return scheduledSlot(event, env) && typeof env.GCP_474?.fetch === 'function';
}
export default {
  async fetch() { return new Response(null, {status:404,headers:{'cache-control':'no-store'}}); },
  async scheduled(event, env) {
    if (!scheduledSlot(event, env)) return;
    if (!eligible(event, env)) {
      console.error(JSON.stringify({event:'qa-474-federation-fail',project:'leal-info-pdv-474',reason:'missing-federated-binding'}));
      throw new Error('474 federation test failed: missing binding');
    }
    try {
      const result = await probe({federatedBinding: env.GCP_474});
      console.log(JSON.stringify({event:'qa-474-federation-pass',...result}));
    } catch {
      console.error(JSON.stringify({event:'qa-474-federation-fail',project:'leal-info-pdv-474'}));
      throw new Error('474 federation test failed');
    }
  }
};
