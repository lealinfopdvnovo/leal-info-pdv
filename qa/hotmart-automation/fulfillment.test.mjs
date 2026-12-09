import offer from './offer.json' with {type:'json'};
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import {approvedOrder,identityFor,signLicense,deliveryMessage,receive,deliver} from './fulfillment.mjs';
const pair=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});
const config={priceCents:offer.priceCents,hottok:'synthetic-test-token-only',productId:9163231,offerCode:'1sgkszfo',plan:'standard',computerLimit:2,sellerContact:'suporte@example.invalid',releaseValidated:true,downloadUrl:'https://downloads.example.invalid/Setup.exe',allowedDownloadHosts:['downloads.example.invalid']};
const event=()=>({version:'2.0.0',event:'PURCHASE_APPROVED',data:{product:{id:9163231},buyer:{email:' BUYER@example.invalid '},purchase:{transaction:'SYNTHETIC_12345',status:'APPROVED',offer:{code:'1sgkszfo'},price:{currency_value:'BRL',value:config.priceCents / 100},payment:{type:'PIX',installments_number:1}}}});
const signer=(o,i,a)=>signLicense(o,i,a,pair.privateKey,pair.publicKey,config);
class MemoryTransactionFixture {
  orders=new Map(); next=100; delivered=0; tail=Promise.resolve(); leased=new Set();
  async transaction(fn){
    const execute=async()=>{
      const staged=new Map(this.orders);let next=this.next;
      const result=await fn({getOrder:async id=>staged.get(id),reserveNewClient:async()=>({clientCode:String(++next),revision:1}),createFulfillment:async r=>{assert(!staged.has(r.id));staged.set(r.id,r);}});
      this.orders=staged;this.next=next;return result;
    };
    const job=this.tail.then(execute);this.tail=job.catch(()=>{});return job;
  }
  async claimOutbox(id){const r=this.orders.get(id);if(!r||r.status==='delivered'||this.leased.has(id))return null;this.leased.add(id);return {...r,lease:'synthetic-lease'};}
  async markDelivered(id,lease,receipt){assert.equal(lease,'synthetic-lease');this.orders.get(id).status='delivered';this.orders.get(id).receipt=receipt;this.leased.delete(id);this.delivered++;}
  async releaseOutbox(id){this.leased.delete(id);}
}
test('approved payload binds correct product, offer, price and normalized buyer',()=>{
  const order=approvedOrder(event(),config.hottok,config);assert.equal(order.email,'buyer@example.invalid');assert.equal(order.id.length,64);
});
for(const [name,mutate,code] of [
  ['pending',e=>e.data.purchase.status='WAITING_PAYMENT','purchase_not_approved'],
  ['unapproved event',e=>e.event='PURCHASE_BILLET_PRINTED','event_not_approved'],
  ['refund',e=>e.event='PURCHASE_REFUNDED','event_not_approved'],
  ['other product',e=>e.data.product.id=123,'wrong_product'],
  ['other offer',e=>e.data.purchase.offer.code='another','wrong_offer'],
  ['higher price',e=>e.data.purchase.price.value=(config.priceCents + 1) / 100,'wrong_price'],
 ['discounted price',e=>e.data.purchase.price.value=(config.priceCents - 1) / 100,'wrong_price'],
  ['comma price',e=>e.data.purchase.price.value='300,00','invalid_amount'],
  ['wrong currency',e=>e.data.purchase.price.currency_value='USD','wrong_price'],
  ['installments',e=>{e.data.purchase.payment.type='CREDIT_CARD';e.data.purchase.payment.installments_number=2;},'installments_not_allowed'],
  ['email header injection',e=>e.data.buyer.email='buyer@example.invalid\r\nBcc: other@example.invalid','invalid_email'],
  ['wrong schema',e=>e.version='1.0.0','unsupported_schema']
])test(`reject ${name}`,()=>{const e=event();mutate(e);assert.throws(()=>approvedOrder(e,config.hottok,config),{code});});
test('forged token rejected before allocation',async()=>{const s=new MemoryTransactionFixture();await assert.rejects(receive(event(),'forged',config,s,signer),{code:'unauthorized'});assert.equal(s.next,100);});
test('cryptographic license has correct email binding and lifetime terms',async()=>{const o=approvedOrder(event(),config.hottok,config),i=identityFor(o),l=await signer(o,i,{clientCode:'101',revision:1});assert.equal(l.terms.ServerSerial,'EMAIL1-'+i.fingerprint);assert.equal(l.terms.ExpiresUtc,null);assert.equal(l.terms.Plan,'standard');assert.equal(l.terms.ComputerLimit,2);assert.match(i.serial,/^LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}$/);assert.notEqual(identityFor(o).serial,i.serial);});
test('mismatched signing key rejected',async()=>{const other=generateKeyPairSync('rsa',{modulusLength:2048});const o=approvedOrder(event(),config.hottok,config);await assert.rejects(()=>signLicense(o,identityFor(o),{clientCode:'101',revision:1},other.privateKey,pair.publicKey,config),{code:'wrong_signing_key'});});
test('concurrent duplicate approval creates one license and one outbox',async()=>{const s=new MemoryTransactionFixture();const results=await Promise.all(Array.from({length:15},()=>receive(event(),config.hottok,config,s,signer)));assert.equal(results.filter(r=>!r.duplicate).length,1);assert.equal(s.orders.size,1);assert.equal(s.next,101);});
test('same purchase cannot transfer license to another buyer',async()=>{const s=new MemoryTransactionFixture();await receive(event(),config.hottok,config,s,signer);const e=event();e.data.buyer.email='other@example.invalid';await assert.rejects(receive(e,config.hottok,config,s,signer),{code:'order_identity_conflict'});assert.equal(s.orders.size,1);});
test('signing failure rolls back allocation and transaction',async()=>{const s=new MemoryTransactionFixture();await assert.rejects(receive(event(),config.hottok,config,s,()=>{throw Error('synthetic failure');}));assert.equal(s.next,100);assert.equal(s.orders.size,0);});
test('unvalidated installer cannot be delivered',()=>{const o=approvedOrder(event(),config.hottok,config);assert.throws(()=>deliveryMessage({...o,...identityFor(o)},{...config,releaseValidated:false}),{code:'installer_not_validated'});});
test('standard delivery offers the manual Plus upgrade below the download button',()=>{const o=approvedOrder(event(),config.hottok,config),r={...o,...identityFor(o)};const m=deliveryMessage(r,config);assert.match(m.text,/QUER MIGRAR PARA O PLANO PLUS\?/);assert.match(m.text,/R\$ 100,00/);assert.ok(m.html.indexOf('BAIXAR PROGRAMA')<m.html.indexOf('QUER MIGRAR PARA O PLANO PLUS?'));assert.match(m.html,/href="https:\/\/wa\.me\/5524988636129\?text=Quero%20migrar%20para%20o%20Plus"/);assert.match(m.text,/wa\.me\/5524988636129/);});
test('plus delivery does not offer the upgrade',()=>{const o=approvedOrder(event(),config.hottok,config),r={...o,...identityFor(o)};const m=deliveryMessage(r,{...config,plan:'plus'});assert.doesNotMatch(m.text,/MIGRAR/);assert.doesNotMatch(m.html,/MIGRAR/);});
test('download link rejects untrusted destinations and signed query secrets',()=>{const o=approvedOrder(event(),config.hottok,config),r={...o,...identityFor(o)};for(const downloadUrl of ['http://downloads.example.invalid/a.exe','https://evil.example.invalid/a.exe','https://downloads.example.invalid/a.exe?token=private'])assert.throws(()=>deliveryMessage(r,{...config,downloadUrl}),{code:'invalid_download_url'});});
test('mail retry reuses same serial and durable provider key',async()=>{const s=new MemoryTransactionFixture(),r=await receive(event(),config.hottok,config,s,signer),seen=[];const provider={supportsDurableIdempotency:true,send:async(m,o)=>{seen.push({m,o});if(seen.length===1)throw Error('synthetic mail outage');return{id:'test-receipt'};}};await assert.rejects(deliver(r.id,config,s,provider));await deliver(r.id,config,s,provider);assert.equal(seen[0].o.idempotencyKey,seen[1].o.idempotencyKey);assert.equal(seen[0].m.text,seen[1].m.text);assert.match(seen[1].m.html,/BAIXAR PROGRAMA/);assert.equal((await deliver(r.id,config,s,provider)).sent,false);assert.equal(s.delivered,1);});
test('plain SMTP without durable deduplication is refused',async()=>{const s=new MemoryTransactionFixture(),r=await receive(event(),config.hottok,config,s,signer);await assert.rejects(deliver(r.id,config,s,{send:()=>assert.fail()}),{code:'mail_idempotency_not_supported'});});

 test('commercial single-computer offer preserves existing network envelope',async()=>{const o=approvedOrder(event(),config.hottok,config);await assert.rejects(()=>signLicense(o,identityFor(o),{clientCode:'101',revision:1},pair.privateKey,pair.publicKey,{...config,computerLimit:1}),{code:'existing_network_contract_required'});});

test("new sale signs universal product entitlement without a customer PET dependency",async()=>{const o=approvedOrder(event(),config.hottok,config);assert.equal((await signer(o,identityFor(o),{clientCode:"101",revision:1})).terms.DistributionProfile,"universal-v1");});
