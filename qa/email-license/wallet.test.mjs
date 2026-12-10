import test from 'node:test';
import assert from 'node:assert/strict';
import {walletClients,setWalletArchived} from './cloud/public/client-wallet.mjs';
test('exclude/restore preserves client, licence, email and original serial',async()=>{
 const original={code:'001',active:true,plan:'pro',email:'qa@example.com',activationSerial:'QA-SERIAL',lastRevision:100,publishedActivationId:'capability',history:['signed licence']};
 const state=structuredClone(original);let writes=0;
 const api={doc:(_db,collection,code)=>{assert.equal(collection,'clients');assert.equal(code,'001');return code;},serverTimestamp:()=>123,runTransaction:async(_db,action)=>action({get:async()=>({exists:()=>true,data:()=>structuredClone(state)}),update:(_ref,patch)=>{for(const key of Object.keys(patch))assert.ok(['walletArchived','walletArchivedAt','walletRestoredAt'].includes(key));Object.assign(state,patch);writes++;}})};
 await setWalletArchived({},'001',true,api);
 assert.equal(walletClients([state]).length,0);assert.equal(walletClients([state],true).length,1);
 await setWalletArchived({},'001',true,api);assert.equal(writes,1);
 await setWalletArchived({},'001',false,api);assert.equal(walletClients([state]).length,1);
 for(const [key,value] of Object.entries(original))assert.deepEqual(state[key],value);
});
test('legacy and inactive clients remain visible until explicitly excluded',()=>{
 assert.deepEqual(walletClients([{code:'001'},{code:'002',active:false},{code:'005',walletArchived:true}]).map(c=>c.code),['001','002']);
});
test('missing or malformed client never receives a write',async()=>{
 let writes=0;const api={doc:()=>({}),serverTimestamp:()=>0,runTransaction:async(_,action)=>action({get:async()=>({exists:()=>false}),update:()=>{writes++;}})};
 await assert.rejects(setWalletArchived({},'001',true,api),/não encontrado/);
 await assert.rejects(setWalletArchived({},'../system',true,api),/inválido/);
 assert.equal(writes,0);
});
