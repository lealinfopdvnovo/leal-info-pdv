import test from 'node:test';import assert from 'node:assert/strict';
import {makeFeatureHttp} from './feature-http.mjs';import {sqliteQa} from './sqlite-qa.mjs';import {commerce} from './commerce.mjs';
import {createServer} from 'node:http';import {Readable} from 'node:stream';
const a='a'.repeat(43),b='b'.repeat(43),c='c'.repeat(43),d='d'.repeat(43);
const owner='fictional-owner-0001';const id='fictional-close-0001';
const session={generation:'474',active:true,company:'fictional-company-1',activation:'fictional-license-1',user:owner,plan:'plus',device:'desktop',role:'owner'};
test('real local HTTP requests through 474 route, persistent domain and no public close',async t=>{
 const store=sqliteQa(':memory:'),auth=async x=>({[a]:session,[b]:{...session,device:'apk'},[c]:{...session,device:'apk',role:'operator'},[d]:{...session,device:'apk',company:'fictional-company-2'}}[x]);
 const handler=makeFeatureHttp({store,auth});const server=createServer(async(req,res)=>{try{const response=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,body:Readable.toWeb(req),duplex:'half'}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());}catch{res.writeHead(500).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();store.close();});
 async function call(path,token,data={}){const r=await fetch('http://127.0.0.1:'+server.address().port+'/474/v1/features/'+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data)});return [r.status,await r.json()];}
 assert.equal((await call('desktop/missing/record',a,{requestId:id,name:'Produto novo',quantity:4}))[0],200);
 assert.deepEqual(await call('apk/missing/list',b),[200,{rows:[{name:'Produto novo',quantity:4}]}]);
 assert.deepEqual(await call('apk/missing/list',d),[200,{rows:[]}]);
 assert.equal((await call('apk/missing/list',b,{company:'fictional-company-2'}))[0],400);
 assert.equal((await call('desktop/missing/record',b,{requestId:id,name:'Produto novo',quantity:4}))[0],403);
 assert.equal((await call('desktop/close',a,{closureId:id}))[0],404);
 await commerce({auth,store}).confirmClose(a,{committed:async()=>({id,status:'committed',businessDay:'2026-12-20',totalSoldCents:12345,ownerUser:owner})},id);
 assert.deepEqual(await call('apk/alerts/list',b),[200,{rows:[{closureId:id,businessDay:'2026-12-20',totalSoldCents:12345}]}]);
 assert.equal((await call('apk/alerts/list',c))[0],403);
 assert.deepEqual(await call('apk/alerts/list',d),[200,{rows:[]}]);
 assert.deepEqual(await call('apk/alerts/ack',b,{closureId:id}),[200,{acknowledged:true}]);
 assert.deepEqual(await call('apk/alerts/list',b),[200,{rows:[]}]);
});
