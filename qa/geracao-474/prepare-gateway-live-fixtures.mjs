// Generate disposable synthetic data only. Never commit generated bundle or bearer tokens.
import { randomBytes, generateKeyPairSync, createHash, sign } from 'node:crypto';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Buffer } from 'node:buffer';
const sha=b=>createHash('sha256').update(b).digest('hex');
const random=()=>randomBytes(32).toString('base64url');
export function prepareFixtures(now=Date.now()){
 const expires=now+45*60*1000;
 const keypairs=Object.fromEntries(['licence','GLOBAL','PET','APK'].map(k=>[k,generateKeyPairSync('ec',{namedCurve:'prime256v1'})]));
 const seal=(k,v)=>{const b=Buffer.from(JSON.stringify(v));return {payload:b.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from('474:'+k+'\0'),b]),keypairs[k].privateKey).toString('base64')};};
 const docs={}, kv={}, requests=[];
 const scope='474'; const packageName='br.example.qa474.fixture'; const cert=sha('fixture-only-not-an-apk');
 const generation={generation:scope};
 function doc(collection,id,obj){if(!/^[-a-zA-Z0-9]{1,100}$/.test(id))throw Error('bad ID');docs['generations/474/'+collection+'/'+id]=Object.fromEntries(Object.entries({...generation,...obj}).map(([k,v])=>[k,typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]));}
 function artifact(key,contents){const bytes=Buffer.from(contents);const digest=sha(bytes), prefix='474/'+key+'/'+digest;kv[prefix+'/part/0/'+digest]=bytes.toString('utf8');kv[prefix+'/manifest']=JSON.stringify({generation:'474',sha256:digest,size:bytes.length,chunks:[digest]});return digest;}
 const globalDigest=artifact('GLOBAL','synthetic 474 shared GLOBAL fixture');
 doc('catalog474','GLOBAL',{component:'GLOBAL',published:true,version:'10.474.1',...seal('GLOBAL',{...generation,component:'GLOBAL',client:null,activation:null,version:'10.474.1',sha256:globalDigest,expires})});
 for(const client of ['900000001','900000002']){
  const activation='qa474-fixture-'+random();const serialHash=sha(random());const token=random();const apkToken=random();const digest=artifact('PET-'+client+'-'+sha(activation),'synthetic 474 isolated PET '+client);
  doc('licences474',sha(activation),{active:true,activation,...seal('licence',{...generation,profile:'universal-474-v1',active:true,binding:'email-serial-v1',client,activation,serialHash,plan:client.endsWith('1')?'plus':'standard',expires})});
  for(const [role,t] of [['desktop',token],['apk',apkToken]])doc('sessions474',sha(t),{client,activation,serialHash,role,revoked:false,expires});
  doc('catalog474','PET-'+client+'-'+sha(activation),{component:'PET',published:true,client,activation,version:'1.0',...seal('PET',{...generation,component:'PET',client,activation,version:'1.0',minCore:'10.474',maxCoreExclusive:'10.475',sha256:digest,expires})});
  requests.push({client,token,apkToken,digest});
 }
 const apkDigest=artifact('APK','synthetic 474 APK-channel fixture, not an APK');
 doc('catalog474','APK',{component:'APK',published:true,versionCode:2,...seal('APK',{...generation,component:'APK',package:packageName,certSha256:cert,versionCode:2,sha256:apkDigest,expires})});
 return {project:'leal-info-pdv-474',namespace:'a36bfa7973254df1b08626e4ae86df87',expires,docs,kv,proof:{expires,requests,globalDigest,apkDigest,packageName,cert,publicKeys:Object.fromEntries(Object.entries(keypairs).map(([k,v])=>[k,v.publicKey.export({type:'spki',format:'pem'})]))}};
}
if(process.argv[1]&&resolve(process.argv[1])===new URL(import.meta.url).pathname){
 if(!process.argv[2])throw Error('private output directory required');
 const dest=resolve(process.argv[2]);if(existsSync(dest))throw Error('refusing overwrite');mkdirSync(dest,{mode:0o700});
 const b=prepareFixtures();
 writeFileSync(dest+'/firestore.json',JSON.stringify(b.docs),{mode:0o600,flag:'wx'});
 writeFileSync(dest+'/kv.json',JSON.stringify(b.kv),{mode:0o600,flag:'wx'});
 writeFileSync(dest+'/proof.secret.json',JSON.stringify(b.proof),{mode:0o600,flag:'wx'});
 console.log('Synthetic fixture generated; no secret value printed. '+Object.keys(b.docs).length+' documents, '+Object.keys(b.kv).length+' KV keys; expires '+new Date(b.expires).toISOString());
}
