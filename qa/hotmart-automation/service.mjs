import {createServer} from 'node:http';
import {receive,deliver,authenticate,Rejected} from './fulfillment.mjs';
export function createHandler({config,store,signer,mail}){
  return async (req,res)=>{
    const reply=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
    if(req.method==='GET'&&req.url==='/healthz')return reply(200,{ready:config.releaseValidated===true&&!!store&&!!signer&&!!mail});
    if(req.method!=='POST'||!['/hotmart','/internal/drain'].includes(req.url))return reply(404,{error:'not_found'});
    try{
      if(req.url==='/internal/drain'){
        authenticate(req.headers['x-worker-token'],config.workerToken);
        if(config.releaseValidated!==true||!store||!signer||!mail)return reply(503,{error:'fulfillment_not_ready'});
        let sent=0;
        for(const id of await store.pendingIds(1)){const result=await deliver(id,config,store,mail);if(result.sent)sent++;}
        return reply(200,{sent});
      }
      authenticate(req.headers['x-hotmart-hottok'],config.hottok);
      if(config.releaseValidated!==true||!store||!signer||!mail)return reply(503,{error:'fulfillment_not_ready'});
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'json_required'});
      let bytes=0;const chunks=[];
      for await(const chunk of req){bytes+=chunk.length;if(bytes>65536){reply(413,{error:'payload_too_large'});req.resume();return;}chunks.push(chunk);}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reply(400,{error:'invalid_json'});}
      if(body.event!=='PURCHASE_APPROVED')return reply(200,{ignored:true});
      const result=await receive(body,req.headers['x-hotmart-hottok'],config,store,signer);
      // Complete before returning: never depend on CPU after the HTTP response.
      // A Hotmart retry is safe: the same transaction and outbox are reused.
      const delivery=await deliver(result.id,config,store,mail);
      return reply(delivery.sent?200:202,{accepted:true,duplicate:result.duplicate});
    }catch(e){
      // Do not return or log raw error messages, buyer data, tokens or license contents.
      if(e instanceof Rejected)return reply(e.code==='unauthorized'?401:422,{error:e.code});
      return reply(503,{error:'fulfillment_temporarily_unavailable'});
    }
  };
}
export function startServer(dependencies,{port=8080,host='0.0.0.0'}={}){
  const server=createServer(createHandler(dependencies));server.requestTimeout=30000;server.headersTimeout=15000;
  return server.listen(port,host);
}
