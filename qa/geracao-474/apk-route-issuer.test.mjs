import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,verify} from 'node:crypto';
import {issueRouteTicket,routeMessage} from './apk-route-issuer.mjs';
const k=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),now=1700000000000,opaqueToken='c'.repeat(64);
const tokenHash=createHash('sha256').update(opaqueToken).digest('hex');
function setup(p={},q={}){
 const s={role:'apk',revoked:false,client:'015',binding:'a'.repeat(64),serialHash:'b'.repeat(64),activation:'synthetic-activation-015',expires:now+60000,...p};
 const m={...s,state:'committed',generation:'474',active:true,verifiedLicence:true,plan:'plus',...q};
 return ()=>issueRouteTicket({opaqueToken,key:k.privateKey,clock:()=>now,lookupSession:async h=>h===tokenHash?s:null,lookupMigration:async a=>a===s.activation?m:null});
}
test('signed proof includes exact customer and session, TTL bounded',async()=>{const t=await setup()();assert.equal(t.client,'015');assert.equal(t.sessionHash,tokenHash);assert.equal(t.expires,now+60000);assert.ok(verify('sha256',routeMessage(t),k.publicKey,Buffer.from(t.signature,'base64')));});
for(const [name,p,q] of [
 ['reservation no issuance',{}, {state:'reserved'}],['unverified licence',{}, {verifiedLicence:false}],['different generation',{}, {generation:'37'}],['another binding',{}, {binding:'f'.repeat(64)}],['another serial',{}, {serialHash:'f'.repeat(64)}],['another activation',{}, {activation:'synthetic-activation-017'}],['another client',{}, {client:'017'}],['revoked session',{revoked:true},{}],['desktop session',{role:'desktop'},{}],['standard plan',{}, {plan:'standard'}],['expired signed licence',{}, {expires:now}],['legacy customer',{client:'014'},{}]
])test(name,async()=>assert.rejects(setup(p,q)()));
