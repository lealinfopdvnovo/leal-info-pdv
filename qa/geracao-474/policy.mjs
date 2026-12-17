// Generation 474 reference gate. Offline QA only: never deploy/import into a live worker.
import { verify, createHash } from 'node:crypto';
export const GENERATION = '474';
export const PROFILE = 'universal-474-v1';
const validCode = c => typeof c === 'string' && /^(?:[0-9]{3}|[1-9][0-9]{3,8})$/.test(c) && Number(c) >= 15;
const hash = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const cmp = (a,b) => a.reduce((n,v,i)=>n||Math.sign(v-(b[i]??0)),0);
function version(s,major) {
  if(typeof s!=='string'||!/^\d+\.\d+(?:\.\d+){0,2}$/.test(s)) throw Error('version');
  const v=s.split('.').map(Number); if(v[0]!==major||v.some(n=>!Number.isSafeInteger(n)||n<0||n>2147483647)) throw Error('version');
  return [...v,0,0].slice(0,4);
}
function requireThat(ok,reason){ if(!ok) throw Error(reason); }
function read(envelope,key,domain) {
  requireThat(envelope && typeof envelope.payload==='string' && typeof envelope.signature==='string' && envelope.payload.length<=65536 && envelope.signature.length<=4096,'envelope');
  const bytes=Buffer.from(envelope.payload,'base64');
  requireThat(bytes.toString('base64')===envelope.payload,'encoding');
  requireThat(verify('sha256',Buffer.concat([Buffer.from(domain+'\0'),bytes]),key,Buffer.from(envelope.signature,'base64')),'signature');
  const value=JSON.parse(bytes.toString('utf8')); requireThat(value&&typeof value==='object'&&!Array.isArray(value),'payload');
  return value;
}
export function authorize({licence,offer,install,keys,now=Date.now()}) {
  const l=read(licence,keys.licence,'474:licence');
  requireThat(l.generation===GENERATION&&l.profile===PROFILE&&l.active===true&&l.binding==='email-serial-v1','licence generation');
  requireThat(validCode(l.client)&&typeof l.activation==='string'&&l.activation.length>=16&&hash(l.serialHash)&&['standard','plus','pro'].includes(l.plan),'licence identity');
  requireThat(Number.isSafeInteger(l.expires)&&l.expires>now,'licence expiry');
  requireThat(install.generation===GENERATION&&l.client===install.client&&l.activation===install.activation&&l.serialHash===install.serialHash,'installation binding');
  const core=version(install.core,10); requireThat(cmp(core,[10,474,0,0])>=0,'core generation');
  // Select key from trusted caller intent, not a claim supplied by the offer.
  requireThat(['GLOBAL','PET'].includes(install.component),'component');
  const m=read(offer,keys[install.component],'474:'+install.component);
  requireThat(m.generation===GENERATION&&m.component===install.component&&hash(m.sha256)&&Number.isSafeInteger(m.expires)&&m.expires>now,'offer scope');
  if(m.component==='GLOBAL'){
    requireThat(m.client===null&&m.activation===null&&cmp(version(m.version,10),core)>0,'global scope/version');
  }else{
    requireThat(m.client===l.client&&m.activation===l.activation,'PET identity');
    const installed=install.pet===null?[0,0,0,0]:version(install.pet,1); // null only after verified empty directory
    const next=version(m.version,1);
    requireThat(install.pet!==null||cmp(next,[1,0,0,0])===0,'first PET must be 1.0');
    requireThat(cmp(next,installed)>0&&cmp(core,version(m.minCore,10))>=0&&cmp(core,version(m.maxCoreExclusive,10))<0,'PET version/core');
  }
  return Object.freeze({component:m.component,version:m.version,sha256:m.sha256,client:l.client});
}
export function verifyDownload(authorization,bytes) {
  requireThat(Buffer.isBuffer(bytes)&&createHash('sha256').update(bytes).digest('hex')===authorization.sha256,'download hash');
  return true;
}
// APK updates use a distinct signed catalogue and expected Android package/cert.
// Certificate comparison must be supplied by a real APK verifier in integration.
export function authorizeApk({offer,key,installed,expectedPackage,expectedCert,now=Date.now()}) {
  const m=read(offer,key,'474:APK');
  requireThat(m.generation===GENERATION&&m.component==='APK'&&m.package===expectedPackage&&hash(expectedCert)&&m.certSha256===expectedCert,'APK namespace');
  requireThat(Number.isSafeInteger(m.versionCode)&&m.versionCode>installed&&Number.isSafeInteger(m.expires)&&m.expires>now&&hash(m.sha256),'APK offer');
  return Object.freeze({version:m.versionCode,sha256:m.sha256,certSha256:m.certSha256});
}
