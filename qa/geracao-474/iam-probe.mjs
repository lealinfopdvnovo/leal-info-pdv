// QA connectivity probe - do not print tokens, document bodies or secrets.
// No real data writes; the only POST is IAM's read-only testIamPermissions.
// Requires a short-lived access token from an explicitly authorized principal.
import { pathToFileURL } from 'node:url';
const project='leal-info-pdv-474';
const permissionTest='https://cloudresourcemanager.googleapis.com/v1/projects/'+project+':testIamPermissions';
const firestore='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/generations/474/catalog474/qa-read-probe-do-not-create';
const allow='datastore.entities.get';
const deny=['datastore.entities.list','datastore.entities.create','datastore.entities.update','datastore.entities.delete','datastore.entities.allocateIds','datastore.databases.update','datastore.databases.delete','resourcemanager.projects.setIamPolicy','iam.serviceAccountKeys.create'];
const failure=()=>{throw Error('474 IAM probe failed');};
export async function probe({accessToken,federatedBinding,fetchImpl=fetch}){
 const federated=typeof federatedBinding?.fetch==='function';
 if(federated ? accessToken!==undefined : (federatedBinding!==undefined||typeof accessToken!=='string'||accessToken.length<10||/[\r\n]/.test(accessToken)))failure();
 const headers={'content-type':'application/json'};
 if(!federated)headers.authorization='Bearer '+accessToken;
 const options={headers,redirect:'error',signal:AbortSignal.timeout(15000)};
 const transport=federated ? (url,opts)=>federatedBinding.fetch(url,opts) : fetchImpl;
 const r=await transport(permissionTest,{...options,method:'POST',body:JSON.stringify({permissions:[allow,...deny]})});
 if(!r.ok)failure();
 const j=await r.json();
 if(!Array.isArray(j.permissions)||j.permissions.length!==1||j.permissions[0]!==allow)failure();
 const doc=await transport(firestore,{...options,method:'GET'});
 // The predefined path is intentionally nonexistent; a 200 could indicate
 // accidental production data, and we do NOT read or log the response body.
 if(doc.status!==404)failure();
 return Object.freeze({project,permission:allow,denied:deny.length,readProbe:404,mutationPerformed:false});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const result=await probe({accessToken:process.env.GCP_474_ACCESS_TOKEN});
  console.log(JSON.stringify(result));
 }catch{console.error('474 IAM probe failed; no mutation attempted');process.exitCode=1;}
}
