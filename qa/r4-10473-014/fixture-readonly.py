# Read-only copy of the existing signed 014 license into a disposable Windows test profile.
# No requests to activation or PET endpoints; never log or upload the signed license.
import json,os,base64,google.auth
from google.auth.transport.requests import AuthorizedSession
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);s=AuthorizedSession(c)
base='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
def read(p):
 r=s.get(base+p,timeout=30);r.raise_for_status();return r.json()['fields']
client=read('clients/014')
aid=client['publishedActivationId']['stringValue']
assert client['active']['booleanValue'] and len(aid)==64
act=read('activationKeys/'+aid)
assert act['enabled']['booleanValue']
def walk(v):
 if isinstance(v,dict):
  for x in v.values():yield from walk(x)
 elif isinstance(v,list):
  for x in v:yield from walk(x)
 elif isinstance(v,str):
  try:
   e=json.loads(v)
   if isinstance(e,dict) and 'Payload' in e and 'Signature' in e:yield v
  except (ValueError,TypeError):pass
for text in walk([act,client]):
 try:
  t=json.loads(base64.b64decode(json.loads(text)['Payload']))
  if t.get('ClientCode')!='014' or not t.get('Active') or t.get('ActivationBinding')!='email-serial-v1':continue
  serial=t['ServerSerial'];assert serial.startswith('EMAIL1-')
  path=os.path.join(os.environ['RUNNER_TEMP'],'qa014-license-fixture.json')
  with open(path,'w',encoding='utf-8') as f:json.dump({'SignedLicense':text,'ActivationFingerprint':serial[7:],'ActivationEmail':t['LicensedEmail'],'Devices':[]},f)
  print('Existing signed 014 envelope copied to isolated local fixture (not an activation).')
  break
 except (ValueError,KeyError,AssertionError):continue
else:raise SystemExit('No usable signed 014 envelope found; positive install not authorized by test.')
