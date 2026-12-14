import json,base64,hashlib,google.auth
from google.auth.transport.requests import AuthorizedSession
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);s=AuthorizedSession(c)
b='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
def doc(path):
 r=s.get(b+path,timeout=30);r.raise_for_status();return {k:next(iter(v.values())) for k,v in r.json()['fields'].items()}
for code in ['009','007']:
 d=doc('clients/'+code);a=doc('activationKeys/'+d['publishedActivationId']);t=json.loads(base64.b64decode(json.loads(a['signedLicense'])['Payload']))
 checks={'active':d.get('active') is True,'client_plan_plus_pro':d.get('plan') in ['plus','pro'],'enabled':a.get('enabled') is True,'code':t.get('ClientCode')==code,'signed_active':t.get('Active') is True,'email':t.get('LicensedEmail','').strip().lower()==d.get('email','').strip().lower(),'server_serial':t.get('ServerSerial')=='EMAIL1-'+d['publishedActivationId'],'binding_mode':t.get('ActivationBinding')=='email-serial-v1','revision_equal_string':str(t.get('Revision'))==str(d.get('lastRevision')),'revision_client_type':type(d.get('lastRevision')).__name__,'plan_equal':t.get('Plan')==d.get('plan'),'expires_null':t.get('ExpiresUtc') is None,'fingerprint':hashlib.sha256(('LEAL-EMAIL-SERIAL-V1\n'+d['email'].strip().lower()+'\n'+d['activationSerial'].strip().upper()).encode()).hexdigest()==d['publishedActivationId']}
 print(code,json.dumps(checks))
