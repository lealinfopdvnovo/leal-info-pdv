import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const [archive, metadataFile, output] = process.argv.slice(2);
if (!archive || !metadataFile || !output || !process.env.PET_PROD_SIGNING_KEY_PEM)
  throw new Error('Private approved signing inputs required');
const key = createPrivateKey(process.env.PET_PROD_SIGNING_KEY_PEM);
const publicKey = createPublicKey(key);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const expected = (await readFile(new URL('../global-unificada/pet-prod-public/pet-prod-spki-sha256.txt', import.meta.url),'ascii')).trim();
assert.equal(key.asymmetricKeyDetails?.namedCurve,'prime256v1');
assert.equal(digest(publicKey.export({format:'der',type:'spki'})),expected,'Not the approved production signing key');
const input = JSON.parse(await readFile(metadataFile,'utf8'));
assert.equal(input.clientCode,'009');
assert.equal(input.version,'1.20');
assert.equal(input.sha256,'3fa79bd0dc5405e7327122b204a542c412ce87bf80da7dac6a90cd53319932b2');
assert.equal(input.coreVersion,'10.470');
assert.match(input.activationId,/^[a-f0-9]{64}$/);
assert.match(input.version,/^1\.[0-9]+(?:\.[0-9]+)*$/);
assert.match(input.coreVersion,/^10\.(?:47[0-9]|4[89][0-9]|[5-9][0-9]{2}|[1-9][0-9]{3,})$/);
const bytes = await readFile(archive);
assert.ok(bytes.length > 0 && bytes.length <= 100 * 1024 * 1024);
assert.equal(digest(bytes),input.sha256,'Unapproved package bytes');
const manifest = {
  schemaVersion:2, clientCode:input.clientCode, activationId:input.activationId, petVersion:input.version,
  sha256:input.sha256, size:bytes.length, minCoreVersion:input.coreVersion, maxCoreVersion:input.coreVersion, petApiVersion:1
};
const signature = sign('sha256',Buffer.from(JSON.stringify(manifest)),{key,dsaEncoding:'ieee-p1363'}).toString('base64');
await writeFile(output, JSON.stringify({manifest,signature})+'\n',{flag:'wx',mode:0o600});
