"""Read only the authorized owner's new licence into the disposable runner.
No signing key, licence, serial, e-mail or activation capability is logged/exported.
"""
import hashlib, json, os, re
from pathlib import Path
import google.auth
from google.auth.transport.requests import AuthorizedSession

assert os.environ.get('GITHUB_ACTIONS')=='true'
assert os.environ['PROJECT_ID']=='novo-91da7436'
credentials,_=google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
session=AuthorizedSession(credentials)
root='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
def read(path):
    response=session.get(root+path,timeout=30)
    if not response.ok:raise RuntimeError(f'Protected licence read failed: HTTP {response.status_code}')
    return response.json()['fields']
def text(fields,key):return fields.get(key,{}).get('stringValue','')
client=read('clients/001')
assert text(client,'activationBinding')=='email-serial-v1', 'Owner licence not migrated to email/serial'
email=text(client,'email').strip().lower()
serial=text(client,'activationSerial').strip().upper()
assert email and re.fullmatch(r'LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}',serial)
fingerprint=hashlib.sha256(('LEAL-EMAIL-SERIAL-V1\n'+email+'\n'+serial).encode()).hexdigest()
assert text(client,'publishedActivationId')==fingerprint, 'Owner activation publication incomplete'
activation=read('activationKeys/'+fingerprint)
assert activation.get('enabled',{}).get('booleanValue') is True
signed=text(activation,'signedLicense'); assert signed
revision=int(client['lastRevision']['integerValue'])
target=Path(os.environ['RUNNER_TEMP'])/'owner-activation-private.json'
with target.open('x',encoding='utf-8') as handle:
    json.dump(dict(Email=email,Serial=serial,SignedLicense=signed,Revision=revision),handle)
print('PASS: authorized owner 001 activation fetched read-only; sensitive values omitted; signing key not accessed.')
