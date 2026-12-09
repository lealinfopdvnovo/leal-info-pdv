// Candidate only. No server, scheduler, publication or live credentials.
import { createHash, timingSafeEqual, randomBytes, randomUUID, createPrivateKey, createPublicKey } from 'node:crypto';

export class Rejected extends Error { constructor(code) { super(code); this.code = code; } }
const fail = code => { throw new Rejected(code); };
export function authenticate(actual, expected) {
  if (typeof expected !== 'string' || expected.length < 16) fail('missing_server_secret');
  const a = createHash('sha256').update(typeof actual === 'string' ? actual : '').digest();
  const b = createHash('sha256').update(expected).digest();
  if (!timingSafeEqual(a, b)) fail('unauthorized');
}
function email(value) {
  if (typeof value !== 'string') fail('invalid_email');
  const result = value.trim().toLowerCase();
  if (result.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(result) || /[\r\n]/.test(value)) fail('invalid_email');
  return result;
}
function cents(value) {
  const text = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) fail('invalid_amount');
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result)) fail('invalid_amount');
  return result;
}
export function approvedOrder(body, token, config) {
  authenticate(token, config.hottok);
  if (!body || body.version !== '2.0.0') fail('unsupported_schema');
  if (body.event !== 'PURCHASE_APPROVED') fail('event_not_approved');
  const data = body.data, purchase = data?.purchase;
  if (String(data?.product?.id) !== String(config.productId)) fail('wrong_product');
  if (purchase?.status !== 'APPROVED') fail('purchase_not_approved');
  if (!config.offerCode || purchase.offer?.code !== config.offerCode) fail('wrong_offer');
  if (purchase.price?.currency_value !== 'BRL' || cents(purchase.price?.value) !== config.priceCents) fail('wrong_price');
  if (!['PIX', 'CREDIT_CARD'].includes(purchase.payment?.type)) fail('unsupported_payment');
  const installments = purchase.payment.installments_number;
  if (installments != null && installments !== 1) fail('installments_not_allowed');
  if (typeof purchase.transaction !== 'string' || !/^[A-Za-z0-9_-]{5,100}$/.test(purchase.transaction)) fail('invalid_transaction');
  const buyerEmail = email(data.buyer?.email);
  const transaction = purchase.transaction;
  const id = createHash('sha256').update(`hotmart:${config.productId}:${transaction}`).digest('hex');
  return Object.freeze({id, transaction, email: buyerEmail, productId: String(config.productId), offerCode: config.offerCode});
}
export function identityFor(order) {
  const hex = randomBytes(16).toString('hex').toUpperCase();
  const serial = 'LEAL-' + hex.match(/.{8}/g).join('-');
  const fingerprint = createHash('sha256').update(`LEAL-EMAIL-SERIAL-V1\n${order.email}\n${serial}`).digest('hex');
  return { serial, fingerprint };
}
function canonicalPublic(key) { return createPublicKey(key).export({format:'der',type:'spki'}); }
export async function signLicensePayload(payload, privateKey, originalPublicKey) {
  const pkcs8 = (privateKey?.type === 'private' ? privateKey : createPrivateKey(privateKey))
    .export({format:'der',type:'pkcs8'});
  const algorithm = {name:'RSA-PSS',hash:'SHA-256'};
  const operation = {name:'RSA-PSS',saltLength:32};
  try {
    const signer = await crypto.subtle.importKey('pkcs8',pkcs8,algorithm,false,['sign']);
    const verifier = await crypto.subtle.importKey('spki',canonicalPublic(originalPublicKey),algorithm,false,['verify']);
    const signature = await crypto.subtle.sign(operation,signer,payload);
    if (!await crypto.subtle.verify(operation,verifier,signature,payload)) fail('signature_verification_failed');
    return Buffer.from(signature);
  } finally {
    pkcs8.fill(0);
  }
}
export async function signLicense(order, identity, allocation, privateKey, originalPublicKey, config) {
  if (!['standard','plus','pro'].includes(config.plan)) fail('plan_not_configured');
  // Existing PDV network envelope with AdditionalTerminals=0 requires 2.
  // This technical field must not be replaced by the commercial workstation count.
  if (config.computerLimit !== 2) fail('existing_network_contract_required');
  if (!/^\d{3,}$/.test(allocation.clientCode) || !Number.isSafeInteger(allocation.revision) || allocation.revision < 1) fail('invalid_allocation');
  if (!canonicalPublic(privateKey).equals(canonicalPublic(originalPublicKey))) fail('wrong_signing_key');
  const terms = {
    ServerSerial: 'EMAIL1-' + identity.fingerprint,
    ActivationBinding:'email-serial-v1', LicensedEmail:order.email,
    DistributionProfile:'universal-v1',
    ComputerLimit:config.computerLimit, BillingMode:'unico', ExpiresUtc:null,
    SellerContact:config.sellerContact, Revision:allocation.revision, LicenseId:randomUUID(),
    Plan:config.plan, ClientCode:allocation.clientCode, Active:true, AdditionalTerminals:0
  };
  const payload = Buffer.from(JSON.stringify(terms));
  const signature = await signLicensePayload(payload,privateKey,originalPublicKey);
  return {terms, signedLicense:JSON.stringify({Payload:payload.toString('base64'),Signature:signature.toString('base64')})};
}
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function deliveryMessage(record, config) {
  if (config.releaseValidated !== true) fail('installer_not_validated');
  let url;
  try { url = new URL(config.downloadUrl); } catch { fail('invalid_download_url'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !config.allowedDownloadHosts?.includes(url.hostname)) fail('invalid_download_url');
  const to = email(record.email);
  if (!/^LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}$/.test(record.serial)) fail('invalid_serial');
  // Standard buyers see the manual Plus upgrade offer, handled by support.
  const upgrade = config.plan === 'standard';
  const support = 'mailto:lealinfopdvnovo@gmail.com?subject=Quero%20migrar%20para%20o%20Plus';
  const upgradeText = upgrade ? `\nQUER MIGRAR PARA O PLANO PLUS?\nVocê já tem o Standard e pode passar para o Plus pagando só R$ 100,00 de diferença.\nFale com o suporte: lealinfopdvnovo@gmail.com (assunto: Quero migrar para o Plus)\n` : '';
  const upgradeHtml = upgrade ? `<div style="margin:8px 0 16px;padding:16px;border:2px solid #c9961a;border-radius:8px"><p style="margin:0 0 6px;font-weight:bold">QUER MIGRAR PARA O PLANO PLUS?</p><p style="margin:0 0 12px">Você já tem o Standard e pode passar para o Plus pagando só R$ 100,00 de diferença.</p><a href="${escapeHtml(support)}" style="display:inline-block;padding:12px 20px;background:#c9961a;color:#0a0700;text-decoration:none;font-weight:bold">FALAR COM O SUPORTE</a></div>` : '';
  const text = `LEAL INFO PDV\n\nE-mail de ativação: ${to}\nSerial: ${record.serial}\n\nBaixar programa: ${url.href}\n${upgradeText}\nInstale o programa e informe seu e-mail e serial. Depois escolha NOVO CADASTRO ou RECUPERAR BACKUP. Guarde seus backups.\n`;
  return {to,subject:'Sua licença do LEAL INFO PDV',text,
    html:`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;color:#172331"><h1>LEAL INFO PDV</h1><p>Sua licença está pronta.</p><p><strong>E-mail:</strong> ${escapeHtml(to)}</p><p><strong>Serial:</strong> ${escapeHtml(record.serial)}</p><p><a href="${escapeHtml(url.href)}" style="display:inline-block;padding:16px 24px;background:#09273c;color:white;text-decoration:none">BAIXAR PROGRAMA</a></p>${upgradeHtml}<p>Após a ativação, escolha <strong>NOVO CADASTRO</strong> ou <strong>RECUPERAR BACKUP</strong>.</p></body></html>`};
}

// Durable adapter MUST atomically reserve a NEW client number, record transaction,
// activation entry, license history and outbox. Existing clients must never be overwritten.
// Provider MUST honor a persistent idempotency key across delivery retries.
export async function receive(body, token, config, store, signer) {
  const order = approvedOrder(body, token, config);
  return store.transaction(async tx => {
    const existing = await tx.getOrder(order.id);
    if (existing) {
      if (existing.email !== order.email || existing.transaction !== order.transaction) fail('order_identity_conflict');
      return {id:order.id,duplicate:true};
    }
    const allocation = await tx.reserveNewClient();
    const identity = identityFor(order);
    const license = await signer(order, identity, allocation);
    if (license.terms.ClientCode !== allocation.clientCode || license.terms.LicensedEmail !== order.email || license.terms.ServerSerial !== 'EMAIL1-' + identity.fingerprint) fail('signer_identity_mismatch');
    await tx.createFulfillment({...order,...identity,...license,clientCode:allocation.clientCode,status:'queued',mailIdempotencyKey:'leal-license-'+order.id});
    return {id:order.id,duplicate:false};
  });
}
export async function deliver(id, config, store, mail) {
  const leased = await store.claimOutbox(id);
  if (!leased) return {sent:false};
  try {
    const message = deliveryMessage(leased,config);
    const durable = mail.supportsDurableIdempotency === true;
    const quarantined = mail.deliverySemantics === 'at-most-once' && store.supportsAmbiguityQuarantine === true;
    if (!durable && !quarantined) fail('mail_idempotency_not_supported');
    const receipt = await mail.send(message,{idempotencyKey:leased.mailIdempotencyKey});
    if (!receipt?.id) fail('mail_receipt_missing');
    await store.markDelivered(id,leased.lease,receipt.id);
    return {sent:true};
  } catch (error) {
    await store.releaseOutbox(id,leased.lease,{uncertain:mail.supportsDurableIdempotency!==true && error.definitelyNotSent!==true});
    throw error; // Endpoint wrapper must log only error codes, never order bodies or secrets.
  }
}
