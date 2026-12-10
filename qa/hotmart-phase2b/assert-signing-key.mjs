import { createPrivateKey, createPublicKey, randomBytes, sign, verify, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

let stage = 'public_key_format';
try {
  const publicPem = (await readFile(process.argv[2], 'utf8')).trim();
  if (!/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END PUBLIC KEY-----$/.test(publicPem))
    throw new Error();
  stage = 'secret_missing';
  if (!process.env.PET_QA_SIGNING_KEY_PEM?.trim()) throw new Error();
  stage = 'secret_not_parseable';
  const privatePem = process.env.PET_QA_SIGNING_KEY_PEM.trim()
    .replace(/\\r\\n|\\n/g,'\n').replace(/\r\n/g,'\n');
  if (!/^-----BEGIN PRIVATE KEY-----\n[\s\S]+\n-----END PRIVATE KEY-----$/.test(privatePem)) {
    stage = 'secret_pkcs8_pem_invalid';
    throw new Error();
  }
  const privateKey = createPrivateKey(privatePem);
  stage = 'public_key_not_parseable';
  const publicKey = createPublicKey(publicPem);
  stage = 'wrong_curve';
  if ([publicKey, privateKey].some(key =>
    key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')) throw new Error();
  const derived = createPublicKey(privateKey).export({ format:'der', type:'spki' });
  const expected = publicKey.export({ format:'der', type:'spki' });
  stage = 'public_key_mismatch';
  if (derived.length !== expected.length || !timingSafeEqual(derived,expected)) throw new Error();
  stage = 'signature_verification_failed';
  const challenge = randomBytes(32);
  const signature = sign('sha256', challenge, { key:privateKey, dsaEncoding:'ieee-p1363' });
  if (signature.length !== 64 || !verify('sha256',challenge,{ key:publicKey,dsaEncoding:'ieee-p1363' },signature))
    throw new Error();
  console.log('PET QA 007: chave pública confere e assinatura ECDSA P-256 verificada.');
} catch {
  console.error('PET_QA_KEY_PAIR_TEST_FAILED', stage);
  process.exitCode = 1;
}
