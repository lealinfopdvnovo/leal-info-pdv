// 474-only FCM HTTP v1; no credentials in source, no topic broadcasts.
// The push is a wake-up only: the app must fetch the already authenticated
// Firestore alert before revealing a balance. A provider ACK is not delivery.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(x);
export const fcmToken=x=>typeof x==='string'&&/^[A-Za-z0-9_:-]{40,2048}$/.test(x);
export function makeOwnerPush({auth,registry,binding}){
 if(typeof auth!=='function'||typeof registry?.register!=='function'||typeof registry?.claim!=='function'||typeof binding?.fetch!=='function')throw Error('missing push dependencies');
 return {
  async register(credential,token){
   const s=await auth(credential);
   if(!s||s.generation!=='474'||!s.active||s.device!=='apk'||s.role!=='owner'||!['plus','pro'].includes(s.plan)||s.user!==s.ownerUser||!fcmToken(token))throw Error('denied');
   await registry.register(s,credential,token);
   return {registered:true};
  },
  async afterClose(credential,closureId){
   const s=await auth(credential);
   if(!s||s.generation!=='474'||!s.active||s.device!=='desktop'||!['plus','pro'].includes(s.plan)||!id(s.ownerUser)||!id(closureId))throw Error('denied');
   const claim=await registry.claim(s,closureId);
   if(!claim)return {push:'not_sent'};
   // Claim is durable before calling FCM. No resend after ambiguous response.
   // Alert remains available through the authenticated pull route.
   let status='uncertain';
   try{
    const r=await binding.fetch('https://fcm.googleapis.com/v1/projects/leal-info-pdv-474/messages:send',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify({message:{token:claim.token,data:{generation:'474',event:'owner_close',closureId},
        android:{priority:'HIGH',ttl:'300s'}}})
    });
    if(r.ok){const answer=await r.json();if(typeof answer.name==='string'&&answer.name.startsWith('projects/leal-info-pdv-474/messages/'))status='accepted_by_fcm';}
    else {status='rejected_by_fcm';let code='unknown';try{const x=await r.json();if(['PERMISSION_DENIED','INVALID_ARGUMENT','UNREGISTERED','UNAUTHENTICATED','QUOTA_EXCEEDED','NOT_FOUND','SENDER_ID_MISMATCH','UNAVAILABLE','INTERNAL'].includes(x?.error?.status))code=x.error.status;}catch{}console.info(JSON.stringify({event:'qa474_fcm_rejected',status:r.status,code}));}
   }catch{/* preserve uncertainty, do not retry */}
   console.info(JSON.stringify({event:'qa474_fcm_result',status}));
   return {push:status};
  }
 };
}
