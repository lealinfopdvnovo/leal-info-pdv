import os,json,re,base64
import google.auth
from google.auth.transport.requests import AuthorizedSession
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore'])
s=AuthorizedSession(c)
b='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents'
def req(path,params=None):
 r=s.get(b+path,params=params,timeout=35); r.raise_for_status(); return r.json()
def docs(collection):
 token=None
 while True:
  p={'pageSize':100}
  if token:p['pageToken']=token
  r=req('/'+collection,p)
  yield from r.get('documents',[])
  token=r.get('nextPageToken')
  if not token:return
def scalar(f):
 for k in ('stringValue','timestampValue','integerValue','doubleValue','booleanValue'):
  if k in f:return f[k]
 return None
def relevant(fields):
 out={}
 for name,f in fields.items():
  v=scalar(f)
  if isinstance(v,str) and re.search('version|build|release|core|setup|installer|distribution',name,re.I) and (re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,3}',v) or re.fullmatch(r'(?:universal-v1|R4|r4|10\.471(?:\.0\.3)?(?:[-_ ]R4)?)',v)):out[name]=v
  elif re.search('activat|lastSeen|companySync|created|updated|registered|installed|signIn|lastAccess',name,re.I) and isinstance(v,str) and re.match(r'^20[0-9]{2}-[0-9]{2}-[0-9]{2}T',v):out[name]=v
 return out
rows=[]
for d in docs('clients'):
 code=d['name'].rsplit('/',1)[-1]
 if not re.fullmatch(r'[0-9]{3,9}',code):continue
 f=d.get('fields',{})
 row={'clientCode':code,'active':scalar(f.get('active',{})),'plan':scalar(f.get('plan',{})),'clientEvidence':relevant(f),'activationEvidence':{},'activationKeyExists':False}
 aid=scalar(f.get('publishedActivationId',{}))
 if isinstance(aid,str) and re.fullmatch(r'[a-fA-F0-9]{64}',aid):
  r=s.get(b+'/activationKeys/'+aid,timeout=35)
  if r.status_code==200:
   af=r.json().get('fields',{});row['activationKeyExists']=True;row['activationKeyEnabled']=scalar(af.get('enabled',{}));row['activationEvidence']=relevant(af)
  elif r.status_code!=404:r.raise_for_status()
 rows.append(row)
r=s.post(b+':listCollectionIds',json={'pageSize':100},timeout=35)
r.raise_for_status()
collections=[x for x in r.json().get('collectionIds',[]) if re.fullmatch(r'[A-Za-z0-9_-]{1,80}',x)]
# Search only service metadata; no event requests, no full document exports.
telemetry=[]
for collection in ('companySyncSessions','mobileHostSessions','petProvisioning','petProdHomologationReceipts','petProdHomologation','hotmartOrders'):
 counts=0;matches=[]
 for d in docs(collection):
  counts+=1;f=d.get('fields',{})
  code=None
  for k in ('clientCode','code','customerCode','identity','clientId','ClientCode'):
   v=scalar(f.get(k,{}))
   if isinstance(v,str) and re.fullmatch(r'[0-9]{3,9}',v):code=v;break
  metadata=relevant(f)
  if code and any(re.search('version|build|release|core|setup|installer|distribution',k,re.I) for k in metadata):
   matches.append({'clientCode':code,'metadata':metadata})
 telemetry.append({'collection':collection,'count':counts,'versionEvidence':matches})
result={'scope':'GET clients, activationKeys and service metadata; no activation endpoints','collectionNames':collections,'clientCount':len(rows),'clients':sorted(rows,key=lambda x:int(x['clientCode'])),'telemetry':telemetry}
# No identifiers except client code, plan and filtered evidence are exported.
raw=json.dumps(result,ensure_ascii=False,indent=2).encode()
key=os.urandom(32);nonce=os.urandom(12);public=serialization.load_pem_public_key("""-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAllIlpmNFLFsLfuj4WBrV
dyER0FlLppOoTSuyXbzkA7Xv57z8ANuOFMn3LsOzwURw2XdjCFqSYJLsI/Hfql9A
I5vgujGNx11g/QStUY6kvtwN+cVC79Dgl3qZ8xSbPETyAhUkXTGrM/itdDy7wKJb
bUdc1OSqu1dvXUGBWlUIR2V32bJ549eQfIYnvdHMet0dhU8RvklBYVMNVJvy3GUR
lIzoMpktqnUo7Cu0PI7jmpXMJz/K5YYRL5vVYUkYzjQ9HGGxAxXJmej0WFld37EE
6cse+NGipaoOBlTeFLAmMEPVsqREsdoL6JeBLS+vnv/1UyxZxvrABWn4UG79XTTD
alGOCJ6LPb+r62M3mzJ+t4b3TPw9XjEASnDWDW/CqC/+6K1vdz3gXUWh7RFHtUWu
JndxnRd2HpH/abu4UPv/ny+NbtNJsvht6GHvYbMY02y9ZCw6heAmuApGPcLweCMP
d4USi3x/z+Ns9mmMEf4qU7zNtWaA4aMSll6dE9zkp8U5AgMBAAE=
-----END PUBLIC KEY-----""".encode())
wrapped=public.encrypt(key,padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))
os.makedirs('audit',exist_ok=True)
open('audit/activation-readonly.enc','wb').write(wrapped+nonce+AESGCM(key).encrypt(nonce,raw,None))
print('READ ONLY: clients scanned',len(rows),'no activation requests or writes; encrypted report generated.')
