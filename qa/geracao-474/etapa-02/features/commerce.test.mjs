import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {commerce} from './commerce.mjs';
import {sqliteQa} from './sqlite-qa.mjs';
const identity=(company,activation,user,plan,device,role='owner')=>({generation:'474',active:true,company,activation,user,plan,device,role});
const a='fictional-company-A', b='fictional-company-B', x='fictional-license-A', y='fictional-license-B', u='fictional-owner-AAAA', v='fictional-owner-BBBB';
const sessions={
 a:identity(a,x,u,'plus','desktop'),
 ap:identity(a,x,u,'plus','apk'),
 ao:identity(a,x,'fictional-operator-A','plus','apk','operator'),
 otherOwner:identity(a,x,'fictional-other-owner','plus','apk'),
 b:identity(b,y,v,'pro','desktop'),
 bp:identity(b,y,v,'pro','apk'),
 st:identity(a,'fictional-standard',u,'standard','desktop'),
 sp:identity(a,'fictional-standard',u,'standard','apk'),
 old:{...identity(a,x,u,'plus','desktop'),generation:'37'},
 inactive:{...identity(a,x,u,'plus','desktop'),active:false}
};
const id=n=>'fictional-event-'+String(n).padStart(4,'0');
const closure={id:id(55),status:'committed',businessDay:'2026-12-20',totalSoldCents:123456,ownerUser:u};
async function setup(t){
 const dir=await mkdtemp(join(tmpdir(),'474-commerce-')),path=join(dir,'fictitious.sqlite');
 let store=sqliteQa(path);
 const service=()=>commerce({auth:async c=>sessions[c],store});
 t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
 return {get svc(){return service();},reopen(){store.close();store=sqliteQa(path);}};
}
test('Lista de Falta, sem cadastro, agrega acentos/espacos, ordena e persiste',async t=>{
 const s=await setup(t);
 await s.svc.recordMissing('a',{requestId:id(1),name:'Café artesanal'});
 await s.svc.recordMissing('a',{requestId:id(2),name:'  CAFE   ARTESANAL ',quantity:2});
 await s.svc.recordMissing('a',{requestId:id(3),name:'Leite'});
 s.reopen();
 assert.deepEqual(await s.svc.listMissing('ap','apk'),[{name:'Café artesanal',quantity:3},{name:'Leite',quantity:1}]);
});
test('empresas e licencas separadas, todos os planos Windows; APK somente Plus/Pro',async t=>{
 const {svc}=await setup(t);
 await svc.recordMissing('a',{requestId:id(1),name:'Café'});
 await svc.recordMissing('b',{requestId:id(1),name:'Pão',quantity:2});
 await svc.recordMissing('st',{requestId:id(1),name:'Queijo'});
 assert.deepEqual(await svc.listMissing('bp','apk'),[{name:'Pão',quantity:2}]);
 assert.deepEqual(await svc.listMissing('st','desktop'),[{name:'Queijo',quantity:1}]);
 await assert.rejects(svc.listMissing('sp','apk'));
 await assert.rejects(svc.recordMissing('ap',{requestId:id(2),name:'Pão'}));
 await assert.rejects(svc.recordMissing('old',{requestId:id(2),name:'Pão'}));
 await assert.rejects(svc.recordMissing('inactive',{requestId:id(2),name:'Pão'}));
});
test('repeticao de rede idempotente, outro pedido soma; conflito e entrada invalida negados',async t=>{
 const {svc}=await setup(t), req={requestId:id(1),name:'Café',quantity:2};
 await svc.recordMissing('a',req);
 assert.deepEqual(await svc.recordMissing('a',req),{duplicate:true});
 await assert.rejects(svc.recordMissing('a',{...req,quantity:3}));
 await assert.rejects(svc.recordMissing('a',{...req,name:' '}));
 await assert.rejects(svc.recordMissing('a',{...req,quantity:-1}));
 assert.deepEqual(await svc.listMissing('a','desktop'),[{name:'Café',quantity:2}]);
});
test('fechamento so apos confirmacao; alerta exclusivo dono, sem duplicacao e persistente',async t=>{
 const s=await setup(t);
 await assert.rejects(s.svc.confirmClose('a',{committed:async()=>({...closure,status:'open'})},closure.id));
 assert.deepEqual(await s.svc.ownerAlerts('ap'),[]);
 const closingSource={committed:async(k,id)=>k[0]===a&&k[1]===x&&id===closure.id?closure:null};
 assert.deepEqual(await s.svc.confirmClose('a',closingSource,closure.id),{queued:true});
 assert.deepEqual(await s.svc.confirmClose('a',closingSource,closure.id),{queued:false,duplicate:true});
 s.reopen();
 assert.deepEqual(await s.svc.ownerAlerts('ap'),[{closureId:closure.id,businessDay:closure.businessDay,totalSoldCents:123456}]);
 assert.deepEqual(await s.svc.ownerAlerts('bp'),[]);
 assert.deepEqual(await s.svc.ownerAlerts('otherOwner'),[]);
 await assert.rejects(s.svc.ownerAlerts('ao'));
 await assert.rejects(s.svc.ownerAlerts('a'));
 await assert.rejects(s.svc.ownerAlerts('sp'));
 assert.deepEqual(await s.svc.acknowledge('bp',closure.id),{acknowledged:false});
 assert.deepEqual(await s.svc.acknowledge('ap',closure.id),{acknowledged:true});
 assert.deepEqual(await s.svc.ownerAlerts('ap'),[]);
});
test('Standard nao enfileira, funcoes pendentes nao disparam alerta, total em centavos inteiro',async t=>{
 const {svc}=await setup(t);
 assert.deepEqual(await svc.confirmClose('st',{committed:async()=>{throw Error('must not read');}},closure.id),{queued:false});
 for(const c of [{...closure,totalSoldCents:1.1},{...closure,businessDay:'2026-02-31'},null]){
  await assert.rejects(svc.confirmClose('a',{committed:async()=>c},closure.id));
 }
 assert.deepEqual(await svc.ownerAlerts('ap'),[]);
});
