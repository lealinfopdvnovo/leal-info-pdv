import {randomUUID} from 'node:crypto';
export function firestoreStoreClass(FieldValue) { return class FirestoreStore {
  supportsAmbiguityQuarantine=true;
  constructor(db,{clock=Date.now,leaseMs=120000}={}){this.db=db;this.clock=clock;this.leaseMs=leaseMs;}
  async transaction(fn){
    return this.db.runTransaction(async raw=>{
      let allocation;
      return fn({
        getOrder:async id=>{const s=await raw.get(this.db.doc('hotmartOrders/'+id));return s.exists?s.data():null;},
        reserveNewClient:async()=>{
          const counterRef=this.db.doc('system/clientCounter');
          const counter=await raw.get(counterRef);
          const highest=await raw.get(this.db.collection('clients').orderBy('sequence','desc').limit(1));
          const last=Math.max(Number(counter.data()?.lastIssued||0),Number(highest.docs[0]?.data().sequence||0));
          if(!Number.isSafeInteger(last)||last<0||last>=999999999)throw Error('invalid_client_counter');
          let sequence=last+1,ref;
          for(let n=0;n<1000;n++,sequence++){
            ref=this.db.doc('clients/'+String(sequence).padStart(3,'0'));
            if(!(await raw.get(ref)).exists)break;
            if(n===999)throw Error('client_allocation_exhausted');
          }
          allocation={counterRef,ref,sequence,clientCode:ref.id,revision:this.clock()};
          return {clientCode:ref.id,revision:allocation.revision};
        },
        createFulfillment:async record=>{
          if(!allocation||record.clientCode!==allocation.clientCode)throw Error('allocation_mismatch');
          const activationRef=this.db.doc('activationKeys/'+record.fingerprint);
          if((await raw.get(activationRef)).exists)throw Error('activation_collision');
          const stamp=FieldValue.serverTimestamp();
          raw.set(allocation.counterRef,{lastIssued:allocation.sequence,updatedAt:stamp},{merge:true});
          raw.create(allocation.ref,{
            code:record.clientCode,sequence:allocation.sequence,name:'Cliente Hotmart '+record.clientCode,
            email:record.email,activationSerial:record.serial,activationBinding:'email-serial-v1',serial:'',
            plan:record.terms.Plan,billingMode:'unico',expiresLocalDate:'',active:true,
            additionalTerminals:0,sellerContact:record.terms.SellerContact,document:'',
            publishedActivationId:record.fingerprint,lastRevision:record.terms.Revision,
            source:'hotmart',fulfillmentId:record.id,distributionProfile:record.terms.DistributionProfile,petProvisioning:'not_required',createdAt:stamp,updatedAt:stamp
          });
          raw.create(allocation.ref.collection('licenses').doc(String(record.terms.Revision)),{
            revision:record.terms.Revision,signedLicense:record.signedLicense,terms:record.terms,generatedAt:stamp
          });
          raw.create(activationRef,{signedLicense:record.signedLicense,enabled:true});
          raw.create(this.db.doc('hotmartOrders/'+record.id),{...record,createdAt:stamp,updatedAt:stamp});
        }
      });
    });
  }
  async claimOutbox(id){
    const ref=this.db.doc('hotmartOrders/'+id);
    return this.db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)return null;const r=snap.data();
      if(r.status==='dispatching'){
        if(r.leaseUntil<this.clock())tx.update(ref,{status:'delivery_uncertain',updatedAt:FieldValue.serverTimestamp()});
        return null;
      }
      if(r.status!=='queued')return null;
      const lease=randomUUID(),leaseUntil=this.clock()+this.leaseMs;
      tx.update(ref,{status:'dispatching',lease,leaseUntil,updatedAt:FieldValue.serverTimestamp()});
      return {...r,lease};
    });
  }
  async pendingIds(limit=10){
    const snap=await this.db.collection('hotmartOrders').where('status','==','queued').limit(Math.min(10,limit)).get();
    return snap.docs.map(d=>d.id);
  }
  async markDelivered(id,lease,receipt){
    const ref=this.db.doc('hotmartOrders/'+id);
    await this.db.runTransaction(async tx=>{
      const r=(await tx.get(ref)).data();if(!r||r.lease!==lease||r.status!=='dispatching')throw Error('stale_delivery_lease');
      tx.update(ref,{status:'delivered',receipt,deliveredAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    });
  }
  async releaseOutbox(id,lease,{uncertain=false}={}){
    const ref=this.db.doc('hotmartOrders/'+id);
    await this.db.runTransaction(async tx=>{
      const r=(await tx.get(ref)).data();if(!r||r.lease!==lease||r.status!=='dispatching')return;
      tx.update(ref,{status:uncertain?'delivery_uncertain':'queued',updatedAt:FieldValue.serverTimestamp()});
    });
  }
}; }
