const binding = 'email-serial-v1';
const encodeBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));

export async function upgradeHotmartPlan({ code, plan, transaction, sign, now = Date.now, timestamp }) {
  if (!/^\d{3,9}$/.test(code) || plan !== 'plus') throw new Error('Upgrade Hotmart inválido.');
  return transaction(async tx => {
    const path = 'clients/' + code;
    const client = await tx.get(path);
    if (client?.source !== 'hotmart' || client.active !== true || client.plan !== 'standard' ||
        client.activationBinding !== binding || !/^[a-f0-9]{64}$/.test(client.publishedActivationId) ||
        !Number.isSafeInteger(client.lastRevision) || client.lastRevision < 1)
      throw new Error('Somente uma licença Hotmart Standard ativa pode migrar para Plus.');
    const id = client.publishedActivationId;
    const history = await tx.get(path + '/licenses/' + client.lastRevision);
    const activation = await tx.get('activationKeys/' + id);
    if (!activation?.enabled || !history?.signedLicense || history.signedLicense !== activation.signedLicense)
      throw new Error('Histórico e ativação precisam corresponder à revisão atual.');
    const previous = JSON.parse(new TextDecoder().decode(
      Uint8Array.from(atob(JSON.parse(history.signedLicense).Payload), c => c.charCodeAt(0))));
    if (previous.ServerSerial !== 'EMAIL1-' + id || previous.LicensedEmail !== client.email ||
        previous.ClientCode !== code || previous.Plan !== client.plan || previous.Revision !== client.lastRevision ||
        previous.Active !== true || previous.ActivationBinding !== binding ||
        previous.DistributionProfile !== 'universal-v1' ||
        (previous.ExpiresUtc != null && !(Date.parse(previous.ExpiresUtc) > now())))
      throw new Error('Licença atual incompatível com a migração Hotmart.');
    const revision = Math.max(now(), client.lastRevision + 1);
    const terms = { ...previous, Plan: plan, Revision: revision };
    const bytes = new TextEncoder().encode(JSON.stringify(terms));
    const signature = await sign(bytes);
    const signedLicense = JSON.stringify({ Payload: encodeBase64(bytes), Signature: encodeBase64(signature) });
    tx.set(path + '/licenses/' + revision, { revision, signedLicense, terms, generatedAt: timestamp() }, false);
    tx.set('activationKeys/' + id, { signedLicense, enabled: true }, false);
    tx.set(path, { plan, lastRevision: revision, updatedAt: timestamp() }, true);
    return { revision };
  });
}

