import { createPrivateKey } from 'node:crypto';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createManifest, maxPackageBytes } from './pilot.mjs';

const [metadataPath, zipPath, outputPath] = process.argv.slice(2);
if (!metadataPath || !zipPath || !outputPath || !process.env.PET_QA_SIGNING_KEY_PEM)
  throw new Error('metadata, ZIP, output and PET_QA_SIGNING_KEY_PEM are required');
if ((await stat(zipPath)).size > maxPackageBytes) throw new Error('package_too_large');
const privateKey = createPrivateKey(process.env.PET_QA_SIGNING_KEY_PEM);
if (privateKey.asymmetricKeyType !== 'ec' || privateKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw new Error('invalid_pet_signing_key_type');
const metadata = JSON.parse(await readFile(metadataPath, 'utf8'));
if (metadata.clientCode !== '007') throw new Error('wrong_pilot_client');
const envelope = createManifest(metadata, await readFile(zipPath), privateKey);
await writeFile(outputPath, JSON.stringify(envelope, null, 2) + '\n', { flag:'wx' });
