import { bindingMode, fingerprint } from './activation-model.mjs';

const plans = ['standard', 'plus', 'pro'];
const activationPattern = /^[a-f0-9]{64}$/;
const fromBase64 = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));

export function isIssuedEmailSerial(client) {
  return client?.activationBinding === bindingMode && activationPattern.test(client.publishedActivationId ?? '');
}

export async function changeEmailSerialPlan({
  code, plan, expectedRevision, expectedActivationId, email, serial,
  transaction, sign, verify, timestamp, now = Date.now, allowDowngrade = false
}) {
  if (typeof code !== 'string' || !/^[0-9]{3,9}$/.test(code) || !plans.includes(plan))
    throw new Error('Plano ou código do cliente inválido.');

  // Validate the submitted credentials against the published activation. The serial
  // remains local to the panel and never appears in the new history entry.
  if (await fingerprint(email, serial) !== expectedActivationId)
    throw new Error('O e-mail e o serial devem ser os mesmos da ativação publicada.');

  return transaction(async tx => {
    const path = 'clients/' + code;
    const client = await tx.get(path);
    if (!isIssuedEmailSerial(client) || client.active !== true ||
        !Number.isSafeInteger(client.lastRevision) || client.lastRevision < 1)
      throw new Error('A mudança de plano exige uma licença E-mail + serial ativa.');
    if (client.lastRevision !== expectedRevision || client.publishedActivationId !== expectedActivationId)
      throw new Error('A licença mudou em outra operação. Atualize a lista e tente novamente.');

    const previousRank = plans.indexOf(client.plan);
    if (previousRank === -1 || plans.indexOf(plan) === previousRank ||
        (plans.indexOf(plan) < previousRank && allowDowngrade !== true))
      throw new Error('Selecione um plano superior ao atual.');
    if (client.email !== email || (client.activationSerial && client.activationSerial !== serial))
      throw new Error('O cadastro não corresponde ao e-mail e ao serial informados.');

    const id = client.publishedActivationId;
    const activationPath = 'activationKeys/' + id;
    const [history, activation] = await Promise.all([
      tx.get(path + '/licenses/' + client.lastRevision), tx.get(activationPath)
    ]);
    if (activation?.enabled !== true || !history?.signedLicense ||
        history.signedLicense !== activation.signedLicense)
      throw new Error('Histórico e ativação precisam corresponder à revisão atual.');

    const envelope = JSON.parse(activation.signedLicense);
    const payload = fromBase64(envelope.Payload);
    if (!await verify(payload, fromBase64(envelope.Signature)))
      throw new Error('A assinatura da licença atual não confere.');
    const terms = JSON.parse(new TextDecoder().decode(payload));
    if (terms.ServerSerial !== 'EMAIL1-' + id || terms.LicensedEmail !== client.email ||
        terms.ClientCode !== code || terms.Plan !== client.plan || terms.Revision !== client.lastRevision ||
        terms.Active !== true || terms.ActivationBinding !== bindingMode ||
        (terms.ExpiresUtc != null && !(Date.parse(terms.ExpiresUtc) > now())))
      throw new Error('Licença atual incompatível com a mudança de plano.');

    const revision = Math.max(now(), client.lastRevision + 1);
    const nextTerms = { ...terms, Plan: plan, Revision: revision, DistributionProfile: 'universal-v1' };
    const bytes = new TextEncoder().encode(JSON.stringify(nextTerms));
    const signedLicense = JSON.stringify({ Payload: toBase64(bytes), Signature: toBase64(await sign(bytes)) });
    tx.set(path + '/licenses/' + revision, {
      revision, signedLicense, terms: nextTerms, generatedAt: timestamp()
    }, false);
    tx.set(activationPath, { signedLicense, enabled: true }, false);
    tx.set(path, { plan, lastRevision: revision, updatedAt: timestamp() }, true);
    return { revision, signedLicense };
  });
}
