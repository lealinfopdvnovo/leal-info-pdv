// Generates throwaway test proof; no private key is written or published.
import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {issueRouteTicket} from './apk-route-issuer.mjs';
const now=1700000000000,k=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const s={role:'apk',revoked:false,client:'015',binding:'a'.repeat(64),serialHash:'b'.repeat(64),activation:'synthetic-activation-015',expires:now+60000};
const t=await issueRouteTicket({opaqueToken:'c'.repeat(64),key:k.privateKey,clock:()=>now,lookupSession:async()=>s,lookupMigration:async()=>({...s,state:'committed',generation:'474',active:true,verifiedLicence:true,plan:'plus'})});
writeFileSync(process.argv[2],Object.entries({...t,publicKey:k.publicKey.export({type:'spki',format:'der'}).toString('base64')}).map(([key,value])=>key+'='+value).join('\n')+'\n',{mode:0o600});
