import os,json,email,hashlib,subprocess,pathlib,tempfile,time,requests,google.auth
from email import policy
from google.auth.transport.requests import AuthorizedSession
BASE='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
HEAD={'Authorization':'Bearer '+os.environ['CLOUDFLARE_API_TOKEN']}
EXPECTED_VERSION='a69195a6-2c14-4d03-a481-7663d49fc9c6'
EXPECTED_HASH='d8f14f4251bc9f33503a6c917d542fdab4fdbaf54587805611fc9dcd5a54d44f'
def api(path='',method='GET',**kw):
 r=requests.request(method,BASE+path,headers=HEAD,timeout=60,**kw)
 if not r.ok:
  try:print('CF_ERRORS',[(e.get('code'),str(e.get('message',''))[:350]) for e in r.json().get('errors',[])])
  except ValueError:pass
  raise RuntimeError('CF HTTP '+str(r.status_code))
 return r
def active():
 a=api('/deployments').json()['result']['deployments'][0]['versions'];assert len(a)==1 and a[0]['percentage']==100;return a[0]['version_id']
assert active()==EXPECTED_VERSION,'Live worker changed; no mutation'
settings=api('/settings').json()['result'];r=api()
m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default);assert m.is_multipart()
parts={}
for p in m.iter_parts():
 n=p.get_filename() or p.get_param('name',header='content-disposition');assert n and '/' not in n and n not in parts
 parts[n]=(p.get_payload(decode=True),p.get_content_type())
name='apk-mail-gateway.mjs';original=parts[name][0];assert hashlib.sha256(original).hexdigest()==EXPECTED_HASH
source=original.decode()
old="  const identity=await license(email);\n  if(!identity||identity.clientCode!==clientCode||!equal(identity.binding,binding))return null;"
new="  const identity=await byCode(clientCode);\n  if(!identity||identity.email!==email||identity.clientCode!==clientCode||!equal(identity.binding,binding))return null;"
assert source.count(old)==1;source=source.replace(old,new)
old="  if(!codeOk(code))return null;";assert source.count(old)==1
source=source.replace(old,"  if(!codeOk(code)||['004','006','008'].includes(code))return null;")
parts[name]=(source.encode(),parts[name][1])
with tempfile.TemporaryDirectory() as tmp:
 for n,(data,typ) in parts.items():pathlib.Path(tmp,n).write_bytes(data)
 pathlib.Path(tmp,'test.mjs').write_bytes(pathlib.Path('qa/gateway-fix/test.mjs').read_bytes())
 subprocess.run(['node',str(pathlib.Path(tmp,'test.mjs'))],check=True)
# Read-only production credentials; do not save or print emails, serials, tokens or bindings.
creds,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);fs=AuthorizedSession(creds)
rows=[]
for code in ['009','007']:
 r=fs.get('https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/clients/'+code,timeout=30);r.raise_for_status()
 d={k:next(iter(v.values())) for k,v in r.json()['fields'].items()};assert d['active'] is True
 rows.append((code,d['email'],d['activationSerial'],d['publishedActivationId']))
metadata={k:settings[k] for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement') if settings.get(k)}
main=settings.get('main_module')
if not main:
 candidates=[n for n,(data,_) in parts.items() if b'export class ApkMailGateway' in data];assert len(candidates)==1;main=candidates[0]
metadata.update(main_module=main,keep_bindings=['secret_text','plain_text'],bindings=[b for b in settings['bindings'] if b['type'] not in ('secret_text','plain_text')],annotations={'workers/message':'Host session validates signed code + email/serial; duplicate-email clients isolated; retired denied'})
files={'metadata':(None,json.dumps(metadata),'application/json')};files.update({n:(n,data,'application/javascript+module' if n==main or n.endswith('.mjs') else typ) for n,(data,typ) in parts.items()})
assert active()==EXPECTED_VERSION
candidate=api('/versions','POST',files=files).json()['result']['id'];assert active()==EXPECTED_VERSION
print('CANDIDATE_VERSION',candidate,flush=True)
try:
 api('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':candidate,'percentage':100}]})
 assert active()==candidate
 # Only host-session is exercised. Existing rooms and phone pairings are untouched.
 for code,mail,serial,binding in rows:
  for attempt in range(6):
   r=requests.post('https://leal-pdv-mobile.lealinfopdvnovo.workers.dev/host-session',json={'email':mail,'serial':serial,'clientCode':code},timeout=40)
   if r.status_code==200:break
   if attempt<5:time.sleep(3)
  assert r.status_code==200,code+' host-session HTTP '+str(r.status_code)
  v=r.json();assert v['clientCode']==code and v['activationId']==binding and v.get('token')
  print('PASS',code,'live host-session HTTP 200; signed code/activation match; existing room/pairing untouched.',flush=True)
 after=api('/settings').json()['result'];assert sorted(after['bindings'],key=lambda x:x['name'])==sorted(settings['bindings'],key=lambda x:x['name'])
 # Confirm all module bytes except the authorized gateway remained exact.
 r=api();m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default)
 actual={p.get_filename() or p.get_param('name',header='content-disposition'):p.get_payload(decode=True) for p in m.iter_parts()}
 assert actual=={n:v[0] for n,v in parts.items()}
 print('PASS existing HTTP modules and bindings byte-for-byte preserved; license records not changed.')
 pathlib.Path('receipt.json').write_text(json.dumps({'previous':EXPECTED_VERSION,'active':candidate,'gatewayBefore':EXPECTED_HASH,'gatewayAfter':hashlib.sha256(source.encode()).hexdigest(),'installerUnchanged':True,'physicalSync':'PENDING'}))
except:
 if active()==candidate:
  api('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':EXPECTED_VERSION,'percentage':100}]});print('ROLLED_BACK',EXPECTED_VERSION)
 raise
