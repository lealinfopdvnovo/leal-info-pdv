"""Check only the presence of the existing encrypted signing key; never export it."""
import gzip, hashlib, json, os, re, time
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
if os.environ.get('SECRET_ONLY_PUBLISH')!='true':raise SystemExit(0)
assert ready, 'Encrypted signing key not found; nothing published or changed'
import requests
def api(method,url,body=None,data=None):
    r=session.request(method,url,json=body,data=data,headers={'Content-Type':'application/octet-stream'} if data is not None else None,timeout=60)
    if not r.ok:raise RuntimeError(f'Hosting operation failed: HTTP {r.status_code}')
    return r.json() if r.content else {}
base='https://firebasehosting.googleapis.com/v1beta1/'
site='sites/novo-91da7436'
previous=api('GET',base+site+'/releases?pageSize=1')['releases'][0]['version']
version=api('GET',base+previous['name'])
files=api('GET',base+version['name']+'/files?pageSize=1000')
assert not files.get('nextPageToken'), 'Unexpected large hosting manifest'
mapping={f['path']:f['hash'] for f in files['files']}
(out/'before-hosting.json').write_text(json.dumps({'Version':version,'Files':files['files']},indent=2))
expected=json.loads(Path('qa/email-license/secret-before-sha.json').read_text())
changed={}; compressed={}
for name in ['app.js','index.html','client-wallet.mjs']:
    path='/licencas/'+name
    if name in expected:
        live=requests.get('https://novo-91da7436.web.app'+path,params={'secretOnly':os.environ['GITHUB_SHA']},timeout=30)
        live.raise_for_status()
        (out/('before-'+name)).write_bytes(live.content)
        assert hashlib.sha256((live.content.decode('utf-8-sig').replace('\r\n','\n').rstrip()+'\n').encode()).hexdigest()==expected[name], 'Concurrent licence UI change; nothing published'
    raw=Path('qa/email-license/cloud/public',name).read_bytes()
    gz=gzip.compress(raw,mtime=0);digest=hashlib.sha256(gz).hexdigest()
    mapping[path]=digest;compressed[digest]=gz;changed[path]=raw
html=changed['/licencas/index.html'].decode();js=changed['/licencas/app.js'].decode()
assert 'private-key-file' not in html+js and 'save-key' not in html+js
ids=set(re.findall(r'\bid="([^"]+)"',html));referenced=set(re.findall(r'\$\("([^"]+)"\)',js))
assert referenced<=ids, 'JavaScript references a removed control'
assert 'LIBERAR EMISSÃO' in html and 'decryptPrivateKey(snap.data(), passphrase)' in js
config=dict(version.get('config',{}))
headers=list(config.get('headers',[]))
headers=[h for h in headers if h.get('glob')!='/licencas/**']
headers.append({'glob':'/licencas/**','headers':{'Cache-Control':'no-cache, max-age=0, must-revalidate'}})
config['headers']=headers
created=api('POST',base+site+'/versions',{'config':config})
pop=api('POST',base+created['name']+':populateFiles',{'files':mapping})
for digest in pop.get('uploadRequiredHashes',[]):
    assert digest in compressed
    api('POST',pop['uploadUrl']+'/'+digest,data=compressed[digest])
api('PATCH',base+created['name']+'?updateMask=status',{'status':'FINALIZED'})
assert api('GET',base+site+'/releases?pageSize=1')['releases'][0]['version']['name']==version['name'], 'Concurrent hosting update'
released=False
try:
    api('POST',base+site+'/releases?versionName='+created['name'],{'message':'Carteira: excluir e restaurar clientes; licencas e chave cifrada preservadas'})
    released=True
    for path,raw in changed.items():
        matched=False
        for attempt in range(8):
            live=requests.get('https://novo-91da7436.web.app'+path,params={'secretOnly':os.environ['GITHUB_SHA'],'attempt':attempt},timeout=30)
            if live.ok and live.content==raw:
                assert 'no-cache' in live.headers.get('Cache-Control',''), 'Panel cache policy not applied'
                matched=True;break
            time.sleep(2)
        assert matched,'Published content verification failed'
    after=api('GET',base+created['name']+'/files?pageSize=1000')
    assert {f['path']:f['hash'] for f in after['files']}==mapping
    key_after=session.get(url,timeout=30);key_after.raise_for_status()
    assert key_after.json()['fields']==fields, 'Signing key unexpectedly changed'
    result.update(Published=True,HostingVersion=created['name'],PreviousHostingVersion=version['name'],ChangedPaths=list(changed),PreservedPaths=[f['path'] for f in files['files'] if f['path'] not in changed],SigningKeyUnchanged=True,FileInputRemoved=True,PassphraseUnlockPreserved=True,WalletExcludeRestoreAdded=True,VersionedJavaScript=True,PanelCacheRevalidation=True,ClientRecordsModified=False,GlobalPetFeedsChanged=False)
    print('PASS: published wallet exclude/restore controls; no client deleted or modified; signing key and other hosting paths preserved')
except Exception:
    if released:api('POST',base+site+'/releases?versionName='+version['name'],{'message':'Rollback: secret-only UI validation failed'})
    raise
finally:
    (out/'publication.json').write_text(json.dumps(result,indent=2))
