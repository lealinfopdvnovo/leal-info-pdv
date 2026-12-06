import {JSDOM} from 'jsdom';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';

// Execute the actual panel module against a local DOM and disposable SDK double.
// No browser session, production customer or Firebase network call is used.
const appUrl=new URL('./cloud/public/app.js',import.meta.url);
const html=await readFile(new URL('./cloud/public/index.html',import.meta.url),'utf8');
const dom=new JSDOM(html,{url:'https://example.test/licencas/index.html'});
globalThis.window=dom.window;globalThis.document=dom.window.document;
window.FIREBASE_CONFIG={apiKey:'QA',projectId:'qa-disposable'};window.confirm=()=>true;
const records=new Map([
 ['clients/001',{code:'001',sequence:1,name:'QA LOJA',active:true,plan:'pro',serial:'PRESERVAR',lastRevision:100}],
 ['clients/005',{code:'005',sequence:5,name:'QA VIDROS',active:true,plan:'standard',serial:'PRESERVAR-005'}],
 ['system/clientCounter',{lastIssued:5}]
]);
const before=structuredClone(records.get('clients/001'));
const snapshot=path=>({id:path.split('/').at(-1),exists:()=>records.has(path),data:()=>structuredClone(records.get(path))});
const api={
 initializeApp:()=>({}),getAuth:()=>({}),getFirestore:()=>({}),
 collection:(_db,path)=>({path}),doc:(_db,...parts)=>({path:parts.join('/')}),
 query:(ref)=>ref,orderBy:()=>({}),limit:()=>({}),
 getDoc:async ref=>snapshot(ref.path),
 getDocs:async ref=>({empty:false,docs:[...records.keys()].filter(k=>k.startsWith(ref.path+'/')).map(snapshot)}),
 serverTimestamp:()=>123,
 runTransaction:async(_db,action)=>action({
  get:async ref=>snapshot(ref.path),
  set:(ref,value,options)=>records.set(ref.path,options?.merge?{...records.get(ref.path),...value}:value),
  update:(ref,value)=>records.set(ref.path,{...records.get(ref.path),...value})
 }),
 onAuthStateChanged:(_auth,callback)=>{globalThis.authDone=Promise.resolve().then(()=>callback({email:'qa@example.test',uid:'qa-owner',emailVerified:true}));},
 createUserWithEmailAndPassword:()=>{throw Error('Unexpected signup');},signInWithEmailAndPassword:()=>{throw Error('Unexpected login');},sendEmailVerification:()=>{},signOut:()=>{},setDoc:()=>{},writeBatch:()=>{}
};
globalThis.qaPanelApi=api;
const folder=await mkdtemp(join(tmpdir(),'wallet-dom-'));
try {
 const stub=join(folder,'firebase-stub.mjs');
 await writeFile(stub,Object.keys(api).map(k=>`export const ${k}=globalThis.qaPanelApi.${k};`).join('\n'));
 let source=await readFile(appUrl,'utf8');
 source=source.replace(/from "https:\/\/www\.gstatic\.com\/firebasejs\/[^"\n]+"/g,'from '+JSON.stringify(pathToFileURL(stub).href));
 source=source.replace(/from "(\.\/[^"\n]+)"/g,(_,spec)=>'from '+JSON.stringify(new URL(spec,appUrl).href));
 const file=join(folder,'panel.mjs');await writeFile(file,source);await import(pathToFileURL(file).href);await globalThis.authDone;
 const buttons=()=>[...document.querySelectorAll('#clients-body td:nth-child(5) button')];
 assert.deepEqual(buttons().map(b=>b.textContent),['EXCLUIR','EXCLUIR']);
 console.log('PASS actual panel renders EXCLUIR in every Acoes cell');
 buttons()[0].dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
 for(let i=0;i<50&&buttons().length!==1;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(buttons().length,1);assert.equal(records.get('clients/001').walletArchived,true);
 for(const [key,value]of Object.entries(before))assert.deepEqual(records.get('clients/001')[key],value);
 const view=document.getElementById('wallet-view');view.value='excluded';view.dispatchEvent(new window.Event('change'));
 assert.deepEqual(buttons().map(b=>b.textContent),['RESTAURAR']);
 buttons()[0].dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
 for(let i=0;i<50&&buttons().length!==0;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(records.get('clients/001').walletArchived,false);
 view.value='current';view.dispatchEvent(new window.Event('change'));
 assert.equal(buttons().length,2);console.log('PASS actual button clicks exclude/restore only disposable clients and preserve licence fields');
 const script=document.querySelector('script[type="module"]').getAttribute('src');
 assert.match(script,/^app\.js\?v=[0-9a-f]{12}$/);console.log('PASS panel script URL is versioned to prevent stale JavaScript');
}finally{dom.window.close();await rm(folder,{recursive:true,force:true});}
