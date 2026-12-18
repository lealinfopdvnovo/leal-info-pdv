// Offline 474 preflight only. Never publishes, applies or redirects an update.
// Call only after independently verifying the signed active installation and
// signed GLOBAL offer. "empty" must be proven by the real local loader.
import {createHash} from 'node:crypto';
const version=(s,major)=>{
 if(typeof s!=='string'||!/^\d+\.\d+(?:\.\d+){0,2}$/.test(s))throw Error('invalid version');
 const a=s.split('.').map(Number);
 if(a[0]!==major||a.some(n=>!Number.isSafeInteger(n)||n>2147483647))throw Error('invalid version');
 return [...a,...Array(4-a.length).fill(0)];
};
const cmp=(a,b)=>{for(let i=0;i<4;i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;return 0;};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=b=>createHash('sha256').update(b).digest('hex');
export function preflightGlobal({client,core,target,pet}) {
 if(typeof client!=='string'||!/^\d{3,9}$/.test(client)||Number(client)<15)throw Error('identity');
 const current=version(core,10), next=version(target,10);
 if(cmp(current,[10,474,0,0])<0)throw Error('generation');
 if(cmp(next,current)<=0)return {eligible:false,reason:'no-newer-global'};
 if(pet?.state==='verified-empty')return {eligible:true,reason:'no-pet'};
 if(pet?.state!=='verified-present')throw Error('unknown or incomplete PET');
 const m=pet.manifest;
 if(!m||m.Identity!==client||m.TargetClientCode!==client||m.ApiVersion!==1||m.Assembly!=='Pet.dll'||!hex(m.Sha256)||!Buffer.isBuffer(pet.dll)||pet.dll.length===0||sha(pet.dll)!==m.Sha256)throw Error('PET integrity/identity');
 version(m.Version,1);
 const min=version(m.MinGlobalVersion,10), max=version(m.MaxGlobalVersionExclusive,10);
 if(cmp(min,max)>=0||cmp(current,min)<0||cmp(current,max)>=0)throw Error('installed PET incompatible');
 if(cmp(next,min)<0||cmp(next,max)>=0)return {eligible:false,reason:'preserve-pet-compatibility'};
 return {eligible:true,reason:'compatible-pet'};
}
