"""Stage 1 only: inventory live hosting/rules before the authorized licence publication."""
import gzip, hashlib, json, os, secrets, time
from pathlib import Path
import requests
import google.auth
from google.auth.transport.requests import AuthorizedSession

PROJECT = 'novo-91da7436'
assert os.environ['PROJECT_ID'] == PROJECT
credentials, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
session = AuthorizedSession(credentials)
def api(url):
    response = session.get(url, timeout=45)
    if not response.ok:
        raise RuntimeError(f'API read failed: {response.status_code} {url.split("?")[0]}')
    return response.json()
out = Path('stage1-evidence'); out.mkdir(exist_ok=True)
base = 'https://firebasehosting.googleapis.com/v1beta1/'
releases = api(base + f'sites/{PROJECT}/releases?pageSize=1')
release = releases['releases'][0]
version = api(base + release['version']['name'])
files = []; token = ''
while True:
    result = api(base + version['name'] + '/files?pageSize=1000' + ('&pageToken='+token if token else ''))
    files.extend(result.get('files', []))
    token = result.get('nextPageToken', '')
    if not token: break
rule_release = api(f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}/releases/cloud.firestore')
ruleset = api('https://firebaserules.googleapis.com/v1/' + rule_release['rulesetName'])
snapshot = dict(HostingRelease=release,HostingVersion=version,HostingFiles=files,RuleRelease=rule_release,Ruleset=ruleset)
(out/'before.json').write_text(json.dumps(snapshot,indent=2))
summary = dict(Published=False,Stage=1,FileCount=len(files),Paths=[f['path'] for f in files],RuleFiles=[f['name'] for f in ruleset['source']['files']],HostingVersion=version['name'],Ruleset=rule_release['rulesetName'])
(out/'summary.json').write_text(json.dumps(summary,indent=2))
print(json.dumps(summary,indent=2))

# Publish only the already-reviewed licence screen. All other live files and
# hosting configuration are retained by immutable hashes, not reconstructed.
expected = json.loads(Path('qa/email-license/live-original-sha.json').read_text())
for name, wanted in expected.items():
    response = requests.get(f'https://{PROJECT}.web.app/licencas/{name}',params={'stage1':os.environ['GITHUB_SHA']},timeout=30)
    response.raise_for_status()
    raw = response.content
    (out/('before-'+name)).write_bytes(raw)
    actual = hashlib.sha256((raw.decode('utf-8-sig').replace('\r\n','\n').rstrip()+'\n').encode()).hexdigest()
    assert actual == wanted, f'Live licence panel differs from reviewed baseline: {name}; publication stopped'
old_rules = ruleset['source']['files']
assert len(old_rules)==1 and old_rules[0]['name']=='firestore.rules'
new_rules = Path('qa/email-license/cloud/firestore.rules').read_text()
old = old_rules[0]['content'].replace('\r\n','\n')
start=new_rules.index('    // 128-bit random serial')
end=new_rules.index('    match /system/{document}',start)
assert (new_rules[:start]+new_rules[end:]).rstrip()==old.rstrip(), 'Rules differ beyond the authorized activation collection'
if os.environ.get('STAGE1_PUBLISH')!='true':
    print('PASS readonly preservation; publication disabled')
    raise SystemExit(0)

def change(method,url,body=None,data=None):
    response=session.request(method,url,json=body,data=data,headers={'Content-Type':'application/octet-stream'} if data is not None else None,timeout=60)
    if not response.ok: raise RuntimeError(f'Publication API failed: {response.status_code} {url.split("?")[0]}')
    return response.json() if response.content else {}

new_rule = change('POST',f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}/rulesets',{'source':{'files':[{'name':'firestore.rules','content':new_rules}]}})
new_version = change('POST',base+f'sites/{PROJECT}/versions',{'config':version.get('config',{})})
mapping={f['path']:f['hash'] for f in files}
changed={};compressed={}
for name in ['app.js','index.html','activation-model.mjs']:
    raw=Path('qa/email-license/cloud/public',name).read_bytes()
    gz=gzip.compress(raw,mtime=0); digest=hashlib.sha256(gz).hexdigest()
    mapping['/licencas/'+name]=digest; compressed[digest]=gz; changed['/licencas/'+name]=raw
population=change('POST',base+new_version['name']+':populateFiles',{'files':mapping})
for digest in population.get('uploadRequiredHashes',[]):
    assert digest in compressed, 'Existing hosting file unexpectedly unavailable; nothing released'
    change('POST',population['uploadUrl']+'/'+digest,data=compressed[digest])
change('PATCH',base+new_version['name']+'?updateMask=status',{'status':'FINALIZED'})
assert api(base+f'sites/{PROJECT}/releases?pageSize=1')['releases'][0]['version']['name']==version['name'], 'Concurrent hosting change'
rule_url=f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}/releases/cloud.firestore'
assert api(rule_url)['rulesetName']==rule_release['rulesetName'], 'Concurrent rules change'
def set_rules(name):
    return change('PATCH',rule_url,{'release':{'name':rule_release['name'],'rulesetName':name},'updateMask':'rulesetName'})
released=False
try:
    set_rules(new_rule['name'])
    release_new=change('POST',base+f'sites/{PROJECT}/releases?versionName='+new_version['name'],{'message':'Etapa 1 autorizada: ativacao email + serial; paginas restantes preservadas'})
    released=True
    for path,raw in changed.items():
        matched=False
        for attempt in range(8):
            response=requests.get(f'https://{PROJECT}.web.app'+path,params={'stage1':os.environ['GITHUB_SHA'],'attempt':attempt},timeout=30)
            if response.ok and response.content==raw: matched=True;break
            time.sleep(2)
        assert matched, 'Published bytes did not match reviewed file: '+path
    latest_files=api(base+new_version['name']+'/files?pageSize=1000')['files']
    after={f['path']:f['hash'] for f in latest_files}
    assert after==mapping
    preserved=[p for p in mapping if p not in changed]
    assert all(after[p]==next(f['hash'] for f in files if f['path']==p) for p in preserved)
    proof=dict(Published=True,Stage=1,HostingVersion=new_version['name'],Ruleset=new_rule['name'],ChangedPaths=list(changed),PreservedPaths=preserved,PreviousHostingVersion=version['name'],PreviousRuleset=rule_release['rulesetName'],GlobalPetFeedsChanged=False,ClientInstallsChanged=False,ActualOwnerLicenceValidated=False)
    (out/'publication.json').write_text(json.dumps(proof,indent=2))
    print('PASS stage 1 publication; reviewed bytes verified; all other hosting files retained')
except Exception:
    if released: change('POST',base+f'sites/{PROJECT}/releases?versionName='+version['name'],{'message':'Rollback etapa 1: verificacao nao aprovada'})
    set_rules(rule_release['rulesetName'])
    print('Previous hosting/rules restored after failed validation')
    raise

# Temporary transport probe: deliberately not a valid licence and never issued
# into clients/.../licenses. Only this fresh disposable test document is deleted.
doc_root=f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/'
probe=secrets.token_hex(32)
probe_url=doc_root+'activationKeys/'+probe
body={'fields':{'signedLicense':{'stringValue':'QA-INVALID-SIGNATURE-NOT-A-LICENCE'},'enabled':{'booleanValue':True}}}
created=False
try:
    change('POST',doc_root+'activationKeys?documentId='+probe,body);created=True
    statuses={}
    for attempt in range(10):
        response=requests.get(probe_url,timeout=30)
        if response.status_code==200:break
        time.sleep(3)
    statuses['ExactLookup']=response.status_code
    assert response.status_code==200 and response.json()['fields']['signedLicense']['stringValue']=='QA-INVALID-SIGNATURE-NOT-A-LICENCE'
    statuses['PublicList']=requests.get(doc_root+'activationKeys',timeout=30).status_code
    statuses['SigningKeyRead']=requests.get(doc_root+'system/signingKey',timeout=30).status_code
    statuses['PublicWrite']=requests.patch(probe_url,json=body,timeout=30).status_code
    assert all(statuses[k]==403 for k in ['PublicList','SigningKeyRead','PublicWrite'])
    proof['LiveTransportTests']=statuses
    print('PASS live Firestore exact lookup; listing, signing-key read and public write denied. This is not owner-licence validation.')
finally:
    if created: change('DELETE',probe_url)
    proof['DisposableProbeRemoved']=created
    (out/'publication.json').write_text(json.dumps(proof,indent=2))

