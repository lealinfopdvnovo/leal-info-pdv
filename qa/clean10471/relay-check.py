# Only 009 is read. No licence, catalog, customer or deployment writes.
import json,base64,google.auth,requests
from google.auth.transport.requests import AuthorizedSession
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding
creds,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore'])
s=AuthorizedSession(creds)
base='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
def doc(path):
 r=s.get(base+path,timeout=25);r.raise_for_status()
 return {k:next(iter(v.values())) for k,v in r.json()['fields'].items()}
cl=doc('clients/009');assert cl['active'] is True and cl.get('retirementStatus')!='aposentado'
a=doc('activationKeys/'+cl['publishedActivationId']);assert a['enabled'] is True
envelope=json.loads(a['signedLicense']);raw=base64.b64decode(envelope['Payload']);terms=json.loads(raw)
key=serialization.load_pem_public_key(open('reference/qa/hotmart-automation/original-seller-public.pem','rb').read())
key.verify(base64.b64decode(envelope['Signature']),raw,padding.PSS(mgf=padding.MGF1(hashes.SHA256()),salt_length=32),hashes.SHA256())
assert terms['ClientCode']=='009' and terms['Active'] is True and terms['Plan'] in ('standard','plus','pro')
assert terms['ServerSerial']=='EMAIL1-'+cl['publishedActivationId']
response=requests.post('https://leal-pdv-mobile.lealinfopdvnovo.workers.dev/host-session',json={'email':cl['email'],'serial':cl['activationSerial'],'clientCode':'009'},timeout=35)
if terms['Plan']=='standard':
 assert response.status_code==403, 'Standard must remain blocked'
 print('PASS 009 Standard: signed license and host-session HTTP 403; no sync access granted.')
else:
 assert response.status_code==200, '009 host-session HTTP '+str(response.status_code)
 v=response.json();assert v['clientCode']=='009' and v['activationId']==cl['publishedActivationId'] and v.get('token')
 print('PASS 009 Plus/Pro: signed license and host-session HTTP 200. Physical phone PENDING.')
