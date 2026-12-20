// Actual SQLite persistence for the disposable 474 test harness only.
// No dependency on existing PDV database, Firebase or production data.
import {DatabaseSync} from 'node:sqlite';
export function sqliteQa(file){
 const db=new DatabaseSync(file);
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS demand(company TEXT, activation TEXT, normalized TEXT, name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), PRIMARY KEY(company,activation,normalized)) STRICT;
 CREATE TABLE IF NOT EXISTS demand_requests(company TEXT, activation TEXT, request_id TEXT, normalized TEXT NOT NULL, quantity INTEGER NOT NULL, PRIMARY KEY(company,activation,request_id)) STRICT;
 CREATE TABLE IF NOT EXISTS close_outbox(company TEXT, activation TEXT, close_id TEXT, owner TEXT NOT NULL, business_day TEXT NOT NULL, cents INTEGER NOT NULL CHECK(cents>=0), delivered INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(company,activation,close_id)) STRICT;`);
 const stmt=s=>db.prepare(s);
 const tx={
  recordMissing(k,id,p,q){
   const prior=stmt('SELECT normalized,quantity FROM demand_requests WHERE company=? AND activation=? AND request_id=?').get(...k,id);
   if(prior){
    if(prior.normalized!==p.normalized||prior.quantity!==q)throw Error('request conflict');
    return {duplicate:true};
   }
   stmt('INSERT INTO demand_requests VALUES(?,?,?,?,?)').run(...k,id,p.normalized,q);
   stmt('INSERT INTO demand VALUES(?,?,?,?,?) ON CONFLICT(company,activation,normalized) DO UPDATE SET quantity=quantity+excluded.quantity').run(...k,p.normalized,p.display,q);
   return {duplicate:false};
  },
  listMissing(k){return stmt('SELECT name,quantity FROM demand WHERE company=? AND activation=? ORDER BY quantity DESC,normalized ASC').all(...k).map(x=>({...x}));},
  enqueueClose(k,c){
   const p=stmt('SELECT owner,business_day,cents FROM close_outbox WHERE company=? AND activation=? AND close_id=?').get(...k,c.id);
   if(p){
    if(p.owner!==c.ownerUser||p.business_day!==c.businessDay||p.cents!==c.totalSoldCents)throw Error('close conflict');
    return {queued:false,duplicate:true};
   }
   stmt('INSERT INTO close_outbox(company,activation,close_id,owner,business_day,cents) VALUES(?,?,?,?,?,?)').run(...k,c.id,c.ownerUser,c.businessDay,c.totalSoldCents);
   return {queued:true};
  },
  ownerAlerts(k,user){return stmt('SELECT close_id AS closureId,business_day AS businessDay,cents AS totalSoldCents FROM close_outbox WHERE company=? AND activation=? AND owner=? AND delivered=0 ORDER BY business_day, close_id').all(...k,user).map(x=>({...x}));},
  acknowledge(k,user,id){return {acknowledged:stmt('UPDATE close_outbox SET delivered=1 WHERE company=? AND activation=? AND owner=? AND close_id=? AND delivered=0').run(...k,user,id).changes===1};}
 };
 return {transaction(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn(tx);db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},close(){db.close();}};
}
