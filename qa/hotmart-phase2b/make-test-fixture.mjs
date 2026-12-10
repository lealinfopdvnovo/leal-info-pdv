import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createManifest } from './pilot.mjs';
const output = process.argv[2];
mkdirSync(output,{recursive:true});
const pair = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const bytes = Buffer.from('synthetic bytes for hash verification');
const envelope = createManifest({activationId:'a'.repeat(64), petVersion:'1.1',
  minCoreVersion:'10.469', maxCoreVersion:'10.470', petApiVersion:2},bytes,pair.privateKey);
writeFileSync(join(output,'manifest.json'),JSON.stringify(envelope));
writeFileSync(join(output,'public.pem'),pair.publicKey.export({type:'spki',format:'pem'}));
writeFileSync(join(output,'pet-007.zip'),bytes);
