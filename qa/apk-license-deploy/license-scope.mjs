import {Accounts,AuthError,emailOf} from './core.mjs';

// Keep the old email Durable Object and its original account for its matching
// signed activation. Additional installations get separate credential/session state.
export async function licenseAccount(store,mail,action,body,clock=Date.now){
 const email=emailOf(body.email);
 if(!email||!['start','verify','password','login','session','logout'].includes(action))throw new AuthError(400,'invalid_request');
 const {clientCode,binding}=body;
 if(clientCode!=null&&!/^[0-9]{3,9}$/.test(clientCode)||binding!=null&&!/^[a-f0-9]{64}$/.test(binding))throw new AuthError(400,'invalid_request');
 const identity=await mail.licenseFor(email,clientCode||'',binding||'');
 if(!identity||identity.email!==email||clientCode&&identity.clientCode!==clientCode||binding&&identity.binding!==binding)
   throw new AuthError(401,'license_selection');
 const selected=identity.binding;
 const unique=(await mail.license(email))?.binding===selected;
 const scope=s=>{
   // Existing credentials/challenge/session always stay in the original root
   // if they belong to this exact activation; never copy them to other clients.
   if(s.account?.binding===selected)return s;
   if(!s.account&&!s.licenseAccounts?.[selected]&&(s.challenge?.binding===selected||s.grant?.binding===selected))return s;
   if(!s.account&&!s.challenge&&!s.grant&&!s.licenseAccounts?.[selected]&&unique)return s;
   s.licenseAccounts??={};
   return s.licenseAccounts[selected]??={};
 };
 const scoped={read:async()=>scope(await store.read()),change:fn=>store.change(s=>fn(scope(s)))};
 const delegate={license:async()=>identity,sendCode:async(owner,code,id)=>mail.sendCodeFor(owner,code,id,identity.clientCode,selected)};
 const a=new Accounts(scoped,delegate,clock);
 const result=await a.handle(action,{...body,email});
 // start is not an authentication result: do not expose license identifiers
 // to an unauthenticated caller. Client retains its original selector.
 return result;
}
