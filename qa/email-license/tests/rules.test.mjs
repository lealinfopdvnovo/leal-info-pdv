import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,getDocs,collection,setDoc,updateDoc} from 'firebase/firestore';
const env=await initializeTestEnvironment({projectId:'demo-leal-email',firestore:{rules:await readFile('qa/email-license/cloud/firestore.rules','utf8')}});
try {
 const id='a'.repeat(64);const enabled={signedLicense:'QA signed document',enabled:true};
 const owner=env.authenticatedContext('owner',{email:'lealinfopdvnovo@gmail.com',email_verified:true}).firestore();
 const stranger=env.authenticatedContext('stranger',{email:'other@example.com',email_verified:true}).firestore();
 const client=env.unauthenticatedContext().firestore();
 await assertSucceeds(setDoc(doc(owner,'activationKeys',id),enabled));
 await assertSucceeds(getDoc(doc(client,'activationKeys',id)));
 await assertFails(getDocs(collection(client,'activationKeys')));
 await assertFails(setDoc(doc(client,'activationKeys',id),enabled));
 await assertFails(setDoc(doc(stranger,'activationKeys',id),enabled));
 await assertFails(getDocs(collection(client,'clients')));
 await assertFails(getDoc(doc(client,'system','signingKey')));
 await assertFails(getDoc(doc(client,'clients','001')));
 await assertFails(setDoc(doc(owner,'activationKeys','b'.repeat(64)),{...enabled,privateKey:'not allowed'}));
 await assertSucceeds(updateDoc(doc(owner,'activationKeys',id),{enabled:false}));
 await assertFails(getDoc(doc(client,'activationKeys',id)));
 console.log('PASS Firestore: exact activation lookup; owner-only issuance; no public listing/write/client/signing-key access; inactive key denied.');
}finally{await env.cleanup();}
