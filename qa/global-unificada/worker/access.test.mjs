import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,sign,constants,createHash} from 'node:crypto';
const seller=generateKeyPairSync('rsa',{modulusLength:2048});
const pet=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
let source=readFileSync(new URL('./entry.mjs',import.meta.url),'utf8');
source=source.replace(/^import .* from '\.\/.*';$/gm,'')
 .replace(/^import petPem.*;$/m,'')
 + '\nexport {createWorker};';
source='const sellerPem='+JSON.stringify(seller.publicKey.export({type:'spki',format:'pem'}))+';\nconst petPem='+JSON.stringify(pet.publicKey.export({type:'spki',format:'pem'}))+';\nconst legacySessions=()=>({});\n'+source;
const {createWorker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const email='fixture@example.invalid',serial='LEAL-11111111-22222222-33333333-44444444';
const id=createHash('sha256').update('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial).digest('hex');
function fixture(code,changes={},clientChanges={},enabled=true){
 const terms={ClientCode:code,Active:true,Plan:'plus',Revision:1,ExpiresUtc:null,ServerSerial:'EMAIL1-'+id,ActivationBinding:'email-serial-v1',LicensedEmail:email,...changes};
 const payload=Buffer.from(JSON.stringify(terms));
 const signedLicense=JSON.stringify({Payload:payload.toString('base64'),Signature:sign('sha256',payload,{key:seller.privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64')});
 const docs=new Map([['clients/'+code,{active:true,plan:'plus',publishedActivationId:id,lastRevision:1,email,...clientChanges}],['activationKeys/'+id,{enabled,signedLicense}]]);
 const db={doc:path=>({path,get:async()=>({data:()=>docs.get(path)})}),write:(ref,value)=>({ref,value}),request:async(_,body)=>{for(const w of body.writes)docs.set(w.ref.path,w.value);}};
 return {handler:createWorker(db,{PET_PROD_MODE:'homologation',PET_PROD_HOMOLOGATION_CLIENTS:'006'}),docs};
}
const request=(code,body={email,serial})=>new Request('https://fixture.invalid/clients/'+code+'/pet/session/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
for(const code of ['009','010','011','014','123456789']){
 const r=await fixture(code).handler(request(code)); assert.equal(r.status,200); assert.equal((await r.json()).clientCode,code);
}
for(const code of ['004','006','008'])assert.equal((await fixture(code,{}, {retirementStatus:'aposentado'}).handler(request(code))).status,403);
for(const [terms,client,enabled] of [[{Active:false},{},true],[{}, {active:false},true],[{}, {},false],[{ExpiresUtc:'2020-01-01T00:00:00Z'},{},true],[{Revision:2},{},true],[{Plan:'pro'},{},true],[{ClientCode:'003'},{},true],[{ServerSerial:'EMAIL1-'+ '0'.repeat(64)},{},true]])assert.equal((await fixture('009',terms,client,enabled).handler(request('009'))).status,403);
assert.equal((await fixture('009').handler(request('010'))).status,403);
assert.equal((await fixture('009').handler(request('009',{email:'other@example.invalid',serial}))).status,403);
const bad=fixture('009');const env=JSON.parse(bad.docs.get('activationKeys/'+id).signedLicense);env.Signature='AAAA';bad.docs.get('activationKeys/'+id).signedLicense=JSON.stringify(env);assert.equal((await bad.handler(request('009'))).status,403);
console.log('PASS códigos dinâmicos, licença sem perfil, aposentados, assinatura, expiração, revisão, plano e isolamento.');
