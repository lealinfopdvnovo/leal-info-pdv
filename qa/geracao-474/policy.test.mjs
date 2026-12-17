import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { authorize, verifyDownload, authorizeApk } from './policy.mjs';
const pairs=Object.fromEntries(['licence','PET','GLOBAL','APK','legacy'].map(k=>[k,generateKeyPairSync('ec',{namedCurve:'prime256v1'})]));
const keys=Object.fromEntries(Object.entries(pairs).map(([k,v])=>[k,v.publicKey]));
const now=1700000000000,expires=now+100000;
const body=Buffer.from('fixture-only'),sha256=createHash('sha256').update(body).digest('hex');
const cert='a'.repeat(64),serialHash='b'.repeat(64);
const seal=(domain,value,key)=>{const bytes=Buffer.from(JSON.stringify(value));return {payload:bytes.toString('base64'),signature:sign('sha256',Buffer.concat([Buffer.from(domain+'\0'),bytes]),pairs[key].privateKey).toString('base64')}};
const licence={generation:'474',profile:'universal-474-v1',active:true,binding:'email-serial-v1',client:'015',activation:'qa-activation-015-0001',serialHash,plan:'plus',expires};
const install={generation:'474',client:licence.client,activation:licence.activation,serialHash,core:'10.474',pet:null,component:'PET'};
const pet={generation:'474',component:'PET',client:licence.client,activation:licence.activation,version:'1.0',minCore:'10.474',maxCoreExclusive:'10.475',sha256,expires};
const run=(l=licence,m=pet,i=install,k=i.component)=>authorize({licence:seal('474:licence',l,'licence'),offer:seal('474:'+i.component,m,k),install:i,keys,now});
test('first PET plus and SHA-256 download',()=>{assert.equal(run().version,'1.0');assert.equal(verifyDownload(run(),body),true);assert.throws(()=>verifyDownload(run(),Buffer.from('modified')))});
test('new codes and all three plans share contract, no fixed client list',()=>{for(const client of ['015','016','017','999','1000'])for(const plan of ['standard','plus','pro']){let activation='qa-activation-'+client+'-001';assert.equal(run({...licence,client,activation,plan},{...pet,client,activation},{...install,client,activation}).client,client)}});
test('subsequent PET update',()=>assert.equal(run(licence,{...pet,version:'1.2'},{...install,pet:'1.1'}).version,'1.2'));
for(const [name,l,m,i,k] of [
 ['legacy generation',{...licence,generation:'37'},pet,install],
 ['legacy profile',{...licence,profile:'universal-v1'},pet,install],
 ['inactive licence',{...licence,active:false},pet,install],
 ['expired licence',{...licence,expires:now},pet,install],
 ['old client',{...licence,client:'014'},pet,install],
 ['other client',licence,{...pet,client:'016'},install],
 ['other activation',licence,{...pet,activation:'qa-activation-016-0001'},install],
 ['other serial',licence,pet,{...install,serialHash:'c'.repeat(64)}],
 ['old core',licence,pet,{...install,core:'10.470'}],
 ['wrong channel',licence,{...pet,generation:'34'},install],
 ['wrong signature',licence,pet,install,'legacy'],
 ['expired offer',licence,{...pet,expires:now},install],
 ['first version jump',licence,{...pet,version:'1.1'},install],
 ['wrong core upper bound',licence,pet,{...install,core:'10.475'}],
 ['downgrade',licence,pet,{...install,pet:'1.1'}],
 ['replay',licence,pet,{...install,pet:'1.0'}]
])test('deny '+name,()=>assert.throws(()=>run(l,m,i,k)));
test('GLOBAL signature isolated, no individual target allowed',()=>{const g={generation:'474',component:'GLOBAL',client:null,activation:null,version:'10.475',expires,sha256};let i={...install,component:'GLOBAL'};assert.equal(run(licence,g,i).version,'10.475');assert.throws(()=>run(licence,{...g,client:'015'},i));assert.throws(()=>run(licence,g,i,'PET'));assert.throws(()=>run(licence,pet,i))});
test('APK independently checks package, signer, generation, monotonic version and payload hash',()=>{const m={generation:'474',component:'APK',package:'br.example.qa474',certSha256:cert,versionCode:37,expires,sha256};const check=(v,key='APK')=>authorizeApk({offer:seal('474:APK',v,key),key:keys.APK,installed:36,expectedPackage:m.package,expectedCert:cert,now});assert.equal(check(m).version,37);assert.equal(verifyDownload(check(m),body),true);for(const bad of [{package:'other'},{certSha256:'f'.repeat(64)},{versionCode:36},{generation:'37'},{component:'PET'},{expires:now}])assert.throws(()=>check({...m,...bad}));assert.throws(()=>check(m,'PET'))});
