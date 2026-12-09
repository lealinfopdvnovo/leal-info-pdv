import {createPrivateKey, sign} from 'node:crypto';

export const PROJECT = 'novo-91da7436';
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const API = 'https://firestore.googleapis.com/v1/';
const STAMP = Symbol('server-timestamp');
export const FieldValue = {serverTimestamp: () => STAMP};

export function encode(v) {
  if (v === null) return {nullValue: null};
  if (v instanceof Date) return {timestampValue:v.toISOString()};
  if (typeof v === 'string') return {stringValue: v};
  if (typeof v === 'boolean') return {booleanValue: v};
  if (typeof v === 'number' && Number.isFinite(v)) return Number.isSafeInteger(v) ? {integerValue:String(v)} : {doubleValue:v};
  if (Array.isArray(v)) return {arrayValue:{values:v.map(encode)}};
  if (v && Object.getPrototypeOf(v) === Object.prototype) return {mapValue:{fields:fields(v)}};
  throw Error('unsupported_firestore_value');
}
function fields(v) { return Object.fromEntries(Object.entries(v).map(([k,x]) => [k,encode(x)])); }
export function decode(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) { const n=Number(v.integerValue); if(!Number.isSafeInteger(n))throw Error('unsafe_integer'); return n; }
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return data(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  throw Error('unsupported_firestore_type');
}
function data(f) { return Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v)])); }
function snapshot(doc) { return {exists:!!doc, data:()=>doc?data(doc.fields||{}):undefined}; }
function pathName(path) {
  if(typeof path!=='string'||!/^[-\w]+(?:\/[-\w]+)*$/.test(path))throw Error('invalid_firestore_path');
  return ROOT+'/'+path;
}

// Dedicated service identity only; never accepts the existing Firebase Admin key.
export function tokenProvider(secret, fetcher=fetch, clock=Date.now) {
  const c=JSON.parse(secret);
  if(c.project_id!==PROJECT || c.client_email!==`hotmart-delivery-37@${PROJECT}.iam.gserviceaccount.com`)throw Error('restricted_identity_required');
  createPrivateKey(c.private_key);
  const key=c.private_key;
  let cached, expires=0, refreshing;
  return async () => {
    if(cached && clock()<expires)return cached;
    if(refreshing)return refreshing;
    refreshing=(async()=>{
      const now=Math.floor(clock()/1000);
      const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
      const unsigned=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:c.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
      const assertion=unsigned+'.'+sign('RSA-SHA256',Buffer.from(unsigned),key).toString('base64url');
      const r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw Error('datastore_authorization_failed');
      const result=await r.json();
      if(!result.access_token || !Number.isFinite(Number(result.expires_in)))throw Error('invalid_datastore_authorization');
      cached=result.access_token;expires=clock()+Math.max(0,Number(result.expires_in)-120)*1000;return cached;
    })();
    try{return await refreshing;}finally{refreshing=undefined;}
  };
}

class Ref {
  constructor(db,path){this.db=db;this.path=path;this.name=db.root+'/'+path;pathName(path);this.id=path.split('/').at(-1);}
  collection(name){return this.db.collection(this.path+'/'+name);}
  get(){return this.db.read(this);}
}
class Query {
  constructor(db,path,query={}){this.db=db;this.path=path;this.query=query;}
  doc(id){return this.db.doc(this.path+'/'+id);}
  orderBy(name,direction){if(direction!=='desc')throw Error('unsupported_query');return new Query(this.db,this.path,{...this.query,orderBy:[{field:{fieldPath:name},direction:'DESCENDING'}]});}
  where(name,operator,value){if(operator!=='==')throw Error('unsupported_query');return new Query(this.db,this.path,{...this.query,where:{fieldFilter:{field:{fieldPath:name},op:'EQUAL',value:encode(value)}}});}
  limit(n){if(!Number.isSafeInteger(n)||n<1||n>10)throw Error('invalid_query_limit');return new Query(this.db,this.path,{...this.query,limit:n});}
  get(){return this.db.read(this);}
}

export class RestFirestore {
  constructor({token,fetcher=(input,init)=>fetch(input,init),sleep=ms=>new Promise(r=>setTimeout(r,ms)),retries=8,apiOrigin='https://firestore.googleapis.com',project=PROJECT}){
    if(apiOrigin!=='https://firestore.googleapis.com' && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(apiOrigin))throw Error('invalid_firestore_origin');
    if(project!==PROJECT && !(project.startsWith('demo-') && apiOrigin.startsWith('http://')))throw Error('invalid_firestore_project');
    this.api=apiOrigin+'/v1/';this.root=`projects/${project}/databases/(default)/documents`;
    this.token=token;this.fetcher=fetcher;this.sleep=sleep;this.retries=retries;
  }
  doc(path){return new Ref(this,path);}
  collection(path){pathName(path);return new Query(this,path);}
  async request(suffix,body,method='POST'){
    const accessToken=await this.token();
    let r;try{r=await this.fetcher(this.api+this.root+suffix,{method,headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(35000)});}catch{throw Error('firestore_transport_'+(suffix.includes(':')?suffix.slice(suffix.lastIndexOf(':')+1).split('?')[0]:'read'));}
    if(!r.ok){const error=Error('firestore_request_failed');error.status=r.status;throw error;}
    return r.status===204?{}:r.json();
  }
  async read(ref,transaction){
    if(ref instanceof Ref){
      if(transaction){
        const rows=await this.request(':batchGet',{documents:[ref.name],transaction});
        const row=rows.find(x=>x.found?.name===ref.name||x.missing===ref.name);
        if(!row)throw Error('firestore_incomplete_read');
        return snapshot(row.found||null);
      }
      try{return snapshot(await this.request('/'+ref.path,undefined,'GET'));}
      catch(e){if(e.status===404)return snapshot(null);throw e;}
    }
    if(!(ref instanceof Query))throw Error('invalid_firestore_reference');
    const parts=ref.path.split('/'),collectionId=parts.pop(),parent=parts.length?'/'+parts.join('/'):'';
    const rows=await this.request(parent+':runQuery',{structuredQuery:{from:[{collectionId}],...ref.query},...(transaction?{transaction}:{})});
    return {docs:rows.filter(x=>x.document).map(x=>({...snapshot(x.document),id:x.document.name.split('/').at(-1)}))};
  }
  write(ref,value,mode){
    const normal={},transforms=[];
    for(const [k,v] of Object.entries(value)){if(v===STAMP)transforms.push({fieldPath:k,setToServerValue:'REQUEST_TIME'});else normal[k]=v;}
    return {update:{name:ref.name,fields:fields(normal)},
      ...(mode==='merge'||mode==='update'?{updateMask:{fieldPaths:Object.keys(normal)}}:{}),
      ...(mode==='create'?{currentDocument:{exists:false}}:mode==='update'?{currentDocument:{exists:true}}:{}),
      ...(transforms.length?{updateTransforms:transforms}:{})};
  }
  async runTransaction(fn){
    for(let attempt=0;attempt<this.retries;attempt++){
      const {transaction}=await this.request(':beginTransaction',{options:{readWrite:{}}});
      const writes=[];let writing=false;
      try{
        const tx={get:ref=>{if(writing)throw Error('read_after_write');return this.read(ref,transaction);},
          set:(ref,value,options)=>{writing=true;writes.push(this.write(ref,value,options?.merge?'merge':'set'));},
          create:(ref,value)=>{writing=true;writes.push(this.write(ref,value,'create'));},
          delete:ref=>{writing=true;writes.push({delete:ref.name});},
          update:(ref,value)=>{writing=true;writes.push(this.write(ref,value,'update'));}};
        const result=await fn(tx);
        await this.request(':commit',{transaction,writes});return result;
      }catch(e){
        try{await this.request(':rollback',{transaction});}catch{}
        if(e.status!==409||attempt===this.retries-1)throw e;
        await this.sleep(20*(attempt+1));
      }
    }
  }
}

