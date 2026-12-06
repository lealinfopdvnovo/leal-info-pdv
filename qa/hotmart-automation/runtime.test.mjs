import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
test('packaged runtime starts without credentials and refuses unvalidated release',async()=>{
 const reserve=createServer().listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));
 const child=spawn(process.execPath,['main.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),HOTMART_HOTTOK:'synthetic-runtime-token-only',GOOGLE_APPLICATION_CREDENTIALS:'/nonexistent/qa-no-credentials.json'},stdio:['ignore','pipe','pipe']});
 let timer;
 try{
   await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Unexpected runtime exit');}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Runtime startup timeout')),8000);})]);
   const url='http://127.0.0.1:'+port;
   assert.equal((await(await fetch(url+'/healthz')).json()).ready,false);
   assert.equal((await fetch(url+'/hotmart',{method:'POST',headers:{'x-hotmart-hottok':'synthetic-runtime-token-only','content-type':'application/json'},body:'{}'})).status,503);
 }finally{clearTimeout(timer);child.kill('SIGTERM');await once(child,'exit');}
});
