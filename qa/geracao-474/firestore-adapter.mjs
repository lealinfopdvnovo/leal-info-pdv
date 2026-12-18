// Isolated candidate: read-only Google Firestore REST + private artifact binding.
// No credentials, live writes, listing, query, or fallback to other generations.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
const PROJECT='leal-info-pdv-474';
const ROOT='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/';
const DOCROOT='projects/'+PROJECT+'/databases/(default)/documents/';
const hash=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const code=x=>typeof x==='string'&&/^(?:[0-9]{3}|[1-9][0-9]{3,8})$/.test(x)&&Number(x)>=15;
const component=x=>['GLOBAL','PET','APK'].includes(x);
const fail=()=>{throw Error('invalid 474 storage');};
const activation=x=>typeof x==='string'&&x.length>=16&&x.length<=256;
function scopeKey(c,s){
  if(!component(c))fail();
  if(c==='PET'){if(!s||!code(s.client)||!activation(s.activation))fail();return 'PET-'+s.client+'-'+hash(s.activation);}
  if(s!==null)fail();
  return c;
}
function field(doc,key,type){
 const v=doc?.fields?.[key];
 if(!v||typeof v!=='object'||Object.keys(v).length!==1||!Object.hasOwn(v,type))fail();
 return v[type];
}
const str=(d,k)=>{const v=field(d,k,'stringValue');if(typeof v!=='string')fail();return v;};
const bool=(d,k)=>{const v=field(d,k,'booleanValue');if(typeof v!=='boolean')fail();return v;};
const integer=(d,k)=>{const raw=field(d,k,'integerValue');if(typeof raw!=='string'||!/^\d{1,16}$/.test(raw))fail();const n=Number(raw);if(!Number.isSafeInteger(n))fail();return n;};
const envelope=d=>({payload:str(d,'payload'),signature:str(d,'signature')});
function version(s,major){
 if(typeof s!=='string'||!/^\d+\.\d+(?:\.\d+){0,2}$/.test(s))fail();
 const v=s.split('.').map(Number);if(v[0]!==major||v.some(n=>!Number.isSafeInteger(n)||n>2147483647))fail();
 return [...v,0,0].slice(0,4);
}
const compare=(a,b)=>a.reduce((n,v,i)=>n||Math.sign(v-b[i]),0);
export function makeFirestoreStorage({tokenProvider,federatedBinding,artifactBinding,fetchImpl=fetch,maxArtifactBytes=32*1024*1024}){
 const federated=typeof federatedBinding?.fetch==='function';
 if(federated ? tokenProvider!==undefined : (federatedBinding!==undefined||typeof tokenProvider!=='function'))fail();
 if(typeof artifactBinding?.get!=='function'||!Number.isSafeInteger(maxArtifactBytes)||maxArtifactBytes<1)fail();
 async function get(collection,id){
  if(!['sessions474','licences474','catalog474'].includes(collection)||!/^[-a-zA-Z0-9]{1,100}$/.test(id))fail();
  const path='generations/474/'+collection+'/'+id;
  const options={method:'GET',redirect:'error',headers:{accept:'application/json'},signal:AbortSignal.timeout(10000)};
  let res;
  if(federated){
   res=await federatedBinding.fetch(ROOT+path,options);
  }else{
   const token=await tokenProvider();
   if(typeof token!=='string'||!token||/[\r\n]/.test(token))fail();
   res=await fetchImpl(ROOT+path,{...options,headers:{...options.headers,authorization:'Bearer '+token}});
  }
  if(res.status===404)return null;
  if(!res.ok)fail();
  const doc=await res.json();
  if(doc?.name!==DOCROOT+path||str(doc,'generation')!=='474')fail();
  return doc;
 }
 return {
  async session(tokenDigest){
   if(!hex(tokenDigest))fail();
   const d=await get('sessions474',tokenDigest);if(!d)return null;
   return {generation:'474',client:str(d,'client'),activation:str(d,'activation'),serialHash:str(d,'serialHash'),role:str(d,'role'),revoked:bool(d,'revoked'),expires:integer(d,'expires')};
  },
  async activeLicence(id){
   if(!activation(id))fail();
   const d=await get('licences474',hash(id));if(!d||bool(d,'active')!==true||str(d,'activation')!==id)return null;
   return envelope(d);
  },
  async catalog(c,s,v){
   const d=await get('catalog474',scopeKey(c,s));if(!d)return null;
   if(str(d,'component')!==c||!bool(d,'published'))return null;
   if(c==='PET'&&(str(d,'client')!==s.client||str(d,'activation')!==s.activation))fail();
   // Metadata only selects a candidate; signed envelope, scope and version
   // are independently checked by gateway.mjs before any offer/download.
   if(c==='APK'){if(integer(d,'versionCode')<=v.versionCode)return null;}
   else {
    const next=version(str(d,'version'),c==='GLOBAL'?10:1);
    const installed=c==='GLOBAL'?version(v.core,10):v.pet===null?[0,0,0,0]:version(v.pet,1);
    if(compare(next,installed)<=0)return null;
   }
   return envelope(d);
  },
  async blob(c,s,digest){
   if(!hex(digest))fail();
   const key='474/'+scopeKey(c,s)+'/'+digest;
   const obj=await artifactBinding.get(key);
   if(!obj||obj.key!==key||!Number.isSafeInteger(obj.size)||obj.size<1||obj.size>maxArtifactBytes)fail();
   const buf=Buffer.from(await obj.arrayBuffer());
   if(buf.length!==obj.size||buf.length>maxArtifactBytes||hash(buf)!==digest)fail();
   return buf;
  }
 };
}
