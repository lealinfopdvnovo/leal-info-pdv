import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const random=()=>randomBytes(32).toString('base64url'),id=()=> 'QA474_'+random();
const expires=Date.now()+12*60000,{publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
function make(client,operator){
 const company=id(),activation=id(),ownerUser=id(),serialHash=createHash('sha256').update(random()).digest('hex');
 const payload=Buffer.from(JSON.stringify({generation:'474',profile:'universal-474-v1',binding:'email-serial-v1',active:true,client,company,activation,ownerUser,serialHash,plan:'plus',expires}));
 const signature=sign('sha256',Buffer.concat([Buffer.from('474:licence\0'),payload]),privateKey).toString('base64');
 const sessions=[{token:random(),user:ownerUser,role:'owner',device:'desktop'},{token:random(),user:ownerUser,role:'owner',device:'apk'}];if(operator)sessions.push({token:random(),user:id(),role:'operator',device:'apk'});
 return {company,activation,client,ownerUser,serialHash,payload:payload.toString('base64'),signature,sessions};
}
if(!process.argv[2])throw Error('private temp output required');
writeFileSync(process.argv[2],JSON.stringify({expires,challenge:random(),publicKey:publicKey.export({type:'spki',format:'pem'}),a:make('900000101',true),b:make('900000102',false),requestId:id(),closureId:id(),day:new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})}),{mode:0o600});
