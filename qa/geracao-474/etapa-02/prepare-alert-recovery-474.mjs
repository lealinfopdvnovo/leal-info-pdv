// Resume only a server-selected fictional 474 identity; do not create a new business scope.
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const old=read(process.argv[2]),fixed=read(process.argv[3]);
const rand=()=>randomBytes(32).toString('base64url'),sha=x=>createHash('sha256').update(x).digest('hex');
const {company,activation,ownerUser,terminalId,serialHash}=fixed,client='900000474';
if(old.generation!=='474'||![old.desktop,old.apk].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x))||old.desktop===old.apk||
 ![company,activation,ownerUser,terminalId].every(x=>typeof x==='string'&&/^QA474_[A-Za-z0-9_-]{43}$/.test(x))||!/^[a-f0-9]{64}$/.test(serialHash))throw Error('invalid recovery scope');
const expires=Date.now()+45*60000,{publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const payload=Buffer.from(JSON.stringify({generation:'474',profile:'universal-474-v1',binding:'email-serial-v1',active:true,client,company,activation,ownerUser,serialHash,plan:'plus',expires}));
const signature=sign('sha256',Buffer.concat([Buffer.from('474:licence\0'),payload]),privateKey).toString('base64');
const desktop=rand(),apk=rand(),challenge=rand();
const data={expires,challenge,publicKey:publicKey.export({type:'spki',format:'pem'}),company,activation,ownerUser,terminalId,client,serialHash,payload:payload.toString('base64'),signature,desktop,apk,recovery:true,oldDesktopHash:sha(old.desktop),oldApkHash:sha(old.apk)};
if(!process.argv[4]||!process.argv[5])throw Error('private temp outputs required');
writeFileSync(process.argv[4],JSON.stringify(data),{mode:0o600,flag:'wx'});
writeFileSync(process.argv[5],JSON.stringify({generation:'474',expires:new Date(expires).toISOString(),desktop,apk}),{mode:0o600,flag:'wx'});
