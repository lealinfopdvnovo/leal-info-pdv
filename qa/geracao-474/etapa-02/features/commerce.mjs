// Isolated 474 business rules. Not a deployed route.
// auth() MUST resolve current signed 474 licence, company and role on the server.
// store.transaction() MUST atomically commit or roll back all writes.
const plans=new Set(['standard','plus','pro']);
const roles=new Set(['owner','operator']);
const deny=()=>{throw new Error('denied');};
const key=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(s);
const validDate=s=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;
};
function text(v){
 if(typeof v!=='string')throw Error('invalid name');
 const display=v.normalize('NFKC').trim().replace(/\s+/gu,' ');
 if(!display||display.length>180||/[\p{Cc}\p{Cf}]/u.test(display))throw Error('invalid name');
 const normalized=display.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu,'');
 return {display,normalized};
}
export function commerce({auth,store}){
 async function actor(credential,device){
  const s=await auth(credential);
  if(!s||s.generation!=='474'||s.active!==true||!key(s.company)||!key(s.activation)||!key(s.user)||
     !plans.has(s.plan)||!roles.has(s.role)||s.device!==device)deny();
  if(device==='apk'&&s.plan==='standard')deny();
  return s;
 }
 const scope=s=>[s.company,s.activation];
 return {
  async recordMissing(credential,{requestId,name,quantity=1}){
   const s=await actor(credential,'desktop'),p=text(name);
   if(!key(requestId)||!Number.isSafeInteger(quantity)||quantity<1||quantity>999)throw Error('invalid request');
   return store.transaction(tx=>tx.recordMissing(scope(s),requestId,p,quantity));
  },
  async listMissing(credential,device){
   const s=await actor(credential,device);
   return store.transaction(tx=>tx.listMissing(scope(s)));
  },
  // Called only after the authenticated PDV has committed the daily close.
  // closingSource is local trusted integration, never a client-provided body.
  async confirmClose(credential,closingSource,closureId){
   const s=await actor(credential,'desktop');
   if(!key(closureId))throw Error('invalid close id');
   if(s.plan==='standard')return {queued:false};
   const c=await closingSource.committed(scope(s),closureId);
   if(!c||c.id!==closureId||c.status!=='committed'||!validDate(c.businessDay)||
      !Number.isSafeInteger(c.totalSoldCents)||c.totalSoldCents<0)deny();
   if(!key(c.ownerUser))deny();
   return store.transaction(tx=>tx.enqueueClose(scope(s),c));
  },
  async ownerAlerts(credential){
   const s=await actor(credential,'apk');
   if(s.role!=='owner')deny();
   return store.transaction(tx=>tx.ownerAlerts(scope(s),s.user));
  },
  async acknowledge(credential,closureId){
   const s=await actor(credential,'apk');
   if(s.role!=='owner'||!key(closureId))deny();
   return store.transaction(tx=>tx.acknowledge(scope(s),s.user,closureId));
  }
 };
}
