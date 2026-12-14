import json,os,google.auth
from google.auth.transport.requests import AuthorizedSession
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);s=AuthorizedSession(c)
base='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
rows=[]
for code in ['009','007']:
 r=s.get(base+'clients/'+code,timeout=30);r.raise_for_status()
 d={k:next(iter(v.values())) for k,v in r.json()['fields'].items()}
 assert d['active'] is True and d.get('retirementStatus')!='aposentado'
 rows.append(dict(code=code,email=d['email'],serial=d['activationSerial']))
with open(os.path.join(os.environ['RUNNER_TEMP'],'real-licenses.json'),'w') as f:json.dump(rows,f)
print('Two real active pairs loaded privately; no customer record modified.')
