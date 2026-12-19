// Isolated 474 QA only. No public endpoint and no customer data.
// Deploy only after explicit approval, with routes/workers.dev/preview URLs disabled.
// Set PROBE_SLOT_UTC to the canonical UTC ISO start of the authorized minute.
// No invocation outside that minute can call Google.
import { probe } from './iam-probe.mjs';
function scheduledSlot(event, env) {
  if (env?.GENERATION !== '474' || env?.PROBE_ENABLED !== 'true'
      || typeof env.PROBE_SLOT_UTC !== 'string') return false;
  const slot = Date.parse(env.PROBE_SLOT_UTC);
  if (!Number.isSafeInteger(slot) || slot % 60_000 !== 0
      || new Date(slot).toISOString() !== env.PROBE_SLOT_UTC) return false;
  // Cloudflare ScheduledController.scheduledTime is epoch milliseconds.
  const time = event?.scheduledTime;
  return Number.isSafeInteger(time) && time >= slot && time < slot + 60_000;
}
export function eligible(event, env) {
  return scheduledSlot(event, env) && typeof env.GCP_474?.fetch === 'function';
}
export default {
  async fetch() { return new Response(null, {status:404,headers:{'cache-control':'no-store'}}); },
  async scheduled(event, env) {
    if (!scheduledSlot(event, env)) {
      if (env?.GENERATION === '474' && env?.PROBE_ENABLED === 'true') {
        console.log(JSON.stringify({event:'qa-474-federation-skip',project:'leal-info-pdv-474',reason:'outside-or-invalid-authorized-minute'}));
      }
      return;
    }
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
