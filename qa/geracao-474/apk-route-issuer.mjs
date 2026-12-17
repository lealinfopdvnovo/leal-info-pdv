// Offline candidate; no handler, database, deployment or production keys.
// Inputs come ONLY from trusted session and migration adapters, never request JSON.
import {createHash,sign} from 'node:crypto';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const code=v=>typeof v==='string'&&/^(?:[0-9]{3}|[1-9][0-9]{3,8})$/.test(v)&&Number(v)>=15;
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43,128}$/.test(v);
const deny=()=>{throw Error('route denied');};
const hash=v=>createHash('sha256').update(v,'ascii').digest('hex');
export function routeMessage(t){
 if(t?.generation!=='474'||!code(t.client)||!hex(t.binding)||!hex(t.sessionHash)||!Number.isSafeInteger(t.issued)||
    !Number.isSafeInteger(t.expires)||t.issued<0||t.expires<=t.issued||t.expires-t.issued>300000)deny();
 return Buffer.from(['leal-apk-route-v1\0'+t.generation,t.client,t.binding,t.sessionHash,t.issued,t.expires].join('\n'),'ascii');
}
export async function issueRouteTicket({opaqueToken,lookupSession,lookupMigration,key,clock=Date.now}){
 if(!token(opaqueToken)||!key||typeof lookupSession!=='function'||typeof lookupMigration!=='function')deny();
 const now=clock(),sessionHash=hash(opaqueToken);
 if(!Number.isSafeInteger(now)||now<0)deny();
 const s=await lookupSession(sessionHash);
 if(!s||s.role!=='apk'||s.revoked!==false||!code(s.client)||!hex(s.binding)||!hex(s.serialHash)||
    typeof s.activation!=='string'||s.activation.length<16||!Number.isSafeInteger(s.expires)||s.expires<=now)deny();
 // This adapter must return a committed, authenticated migration registration
 // plus the currently verified signed 474 licence. Reservations never qualify.
 const m=await lookupMigration(s.activation);
 if(!m||m.state!=='committed'||m.generation!=='474'||m.active!==true||m.verifiedLicence!==true||
    m.client!==s.client||m.binding!==s.binding||m.activation!==s.activation||m.serialHash!==s.serialHash||
    !['plus','pro'].includes(m.plan)||!Number.isSafeInteger(m.expires)||m.expires<=now)deny();
 const t={generation:'474',client:s.client,binding:s.binding,sessionHash,issued:now,expires:Math.min(now+300000,s.expires,m.expires)};
 return Object.freeze({...t,signature:sign('sha256',routeMessage(t),key).toString('base64')});
}
