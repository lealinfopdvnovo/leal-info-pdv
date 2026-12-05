"""Check only the presence of the existing encrypted signing key; never export it."""
import json, os
from pathlib import Path
import google.auth
from google.auth.transport.requests import AuthorizedSession

assert os.environ['PROJECT_ID']=='novo-91da7436'
credentials,_=google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
session=AuthorizedSession(credentials)
url='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/system/signingKey'
response=session.get(url,timeout=30)
if response.status_code not in (200,404):raise RuntimeError(f'Cannot check protected signing key: HTTP {response.status_code}')
fields=response.json().get('fields',{}) if response.status_code==200 else {}
ready=all(fields.get(k,{}).get('stringValue') for k in ['cipher','salt','iv']) and fields.get('iterations',{}).get('integerValue') is not None
result={'EncryptedSigningKeyPresent':bool(ready),'HttpStatus':response.status_code,'KeyChanged':False,'PrivateKeyExported':False,'Published':False}
out=Path('secret-only-evidence');out.mkdir(exist_ok=True)
(out/'key-status.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
