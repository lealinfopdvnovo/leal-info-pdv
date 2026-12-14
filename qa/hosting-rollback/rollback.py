"""Restore an existing Hosting version. Firestore operations are GET-only."""
import hashlib,json,time
from pathlib import Path
import google.auth,requests
from google.auth.transport.requests import AuthorizedSession
PROJECT='novo-91da7436'
API='https://firebasehosting.googleapis.com/v1beta1/'
DB=f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/'
creds,_=google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
s=AuthorizedSession(creds)
def get(url,params=None):
 r=s.get(url,params=params,timeout=40)
 if r.status_code==404:return None
 r.raise_for_status();return r.json()
def versions_files(name):
 result={};token=''
 while True:
  page=get(API+name+'/files',{'pageSize':1000,'pageToken':token})
  result.update({f['path']:f['hash'] for f in page.get('files',[])})
  token=page.get('nextPageToken','')
  if not token:return result
def snapshot():
 result={}
 for code in ['001','002','003','005','007','009']:
  c=get(DB+'clients/'+code);result['clients/'+code]=c
  aid=(c or {}).get('fields',{}).get('publishedActivationId',{}).get('stringValue')
  if aid:result['activationKeys/'+aid]=get(DB+'activationKeys/'+aid)
 return result
history=get(API+f'sites/{PROJECT}/releases',{'pageSize':100})['releases']
current=history[0]
assert current.get('message')=='Redução de plano somente mediante confirmação explícita do vendedor', 'Hosting changed since the downgrade deployment; stop without changes'
old=history[1]['version']['name'];now=current['version']['name']
a=versions_files(old);b=versions_files(now)
changed={k for k in a.keys()|b.keys() if a.get(k)!=b.get(k)}
expected={'/licencas/index.html','/licencas/app.js','/licencas/email-serial-plan-change.mjs'}
assert changed==expected, 'Historical rollback would modify unrelated Hosting files; stopped'
assert get(API+old).get('config',{})==get(API+now).get('config',{}), 'Hosting configuration differs'
before=snapshot()
assert get(API+f'sites/{PROJECT}/releases',{'pageSize':1})['releases'][0]['version']['name']==now
r=s.post(API+f'sites/{PROJECT}/releases',params={'versionName':old},json={'message':'Restaurar histórico anterior à redução de plano — autorização do proprietário'},timeout=60)
r.raise_for_status()
assert get(API+f'sites/{PROJECT}/releases',{'pageSize':1})['releases'][0]['version']['name']==old
hashes=json.loads(Path('qa/downgrade-panel/before.json').read_text())
for name,expected_hash in hashes.items():
 for attempt in range(10):
  response=requests.get(f'https://{PROJECT}.web.app/licencas/'+name,params={'restore':old.rsplit('/',1)[-1],'try':attempt},headers={'Cache-Control':'no-cache'},timeout=30)
  if response.ok and hashlib.sha256(response.content).hexdigest()==expected_hash:break
  time.sleep(2)
 else:raise RuntimeError('Restored public bytes not yet verified: '+name)
 assert hashlib.sha256(response.content).hexdigest()==expected_hash
 print('PASS original asset:',name)
after=snapshot();assert before==after, 'A monitored license changed during operation; investigate external changes'
c=after['clients/009']['fields'];aid=c['publishedActivationId']['stringValue'];act=after['activationKeys/'+aid]['fields']
import base64
e=json.loads(act['signedLicense']['stringValue']);terms=json.loads(base64.b64decode(e['Payload']))
print('Restored historical Hosting version:',old)
print('Previous Hosting version:',now)
print('PASS only three /licencas assets changed; configuration and all other site assets identical')
print('PASS 001/002/003/005/007/009 and their activation documents unchanged byte-for-byte')
print('009 signed status:',json.dumps({'code':terms['ClientCode'],'plan':terms['Plan'],'active':terms['Active'],'activationEnabled':act['enabled']['booleanValue'],'emailMatchesRequested':terms.get('LicensedEmail','').lower()=='lealtodavida@gmail.com','emailMatchesPreviousTest':terms.get('LicensedEmail','').lower()=='lealinfopdvnovo@gmail.com','serialUnchanged':True}))
