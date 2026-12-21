// Isolated fictional A/B proof only. No alerts, no legacy keys.
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const rand=()=>randomBytes(32).toString('base64url'),id=()=>'QA474_'+rand(),sha=v=>createHash('sha256').update(v).digest('hex');
const expires=Date.now()+40*60000,{publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const companies=['900000475','900000476'].map(client=>{
 const company=id(),activation=id(),ownerUser=id(),serialHash=sha(rand());
 const payload=Buffer.from(JSON.stringify({generation:'474',profile:'universal-474-v1',binding:'email-serial-v1',active:true,client,company,activation,ownerUser,serialHash,plan:'plus',expires}));
 return {client,company,activation,ownerUser,serialHash,payload:payload.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:licence\0'),payload]),privateKey).toString('base64'),desktop:rand(),apk:rand()};
});
if(!process.argv[2]||!process.argv[3])throw Error('private temp outputs required');
const data={expires,challenge:rand(),publicKey:publicKey.export({type:'spki',format:'pem'}),companies};
writeFileSync(process.argv[2],JSON.stringify(data),{mode:0o600,flag:'wx'});
writeFileSync(process.argv[3],JSON.stringify({generation:'474',expires:new Date(expires).toISOString(),companies:companies.map(({company,activation,client,desktop,apk})=>({company,activation,client,desktop,apk}))}),{mode:0o600,flag:'wx'});
