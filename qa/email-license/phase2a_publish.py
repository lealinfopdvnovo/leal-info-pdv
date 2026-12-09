import gzip, hashlib, json, os, subprocess, time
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
out = Path('phase2a-publication-evidence'); out.mkdir(exist_ok=True)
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
baseline = '65a6a542d743623287dc8de8b51a16cb0f23a81b'
def baseline_file(path):
    return subprocess.check_output(['git', 'show', f'{baseline}:{path}'])
for name in ['app.js', 'index.html']:
    response = requests.get(f'https://{PROJECT}.web.app/licencas/{name}',
                            params={'phase2a':os.environ['GITHUB_SHA']}, timeout=30)
    response.raise_for_status()
    assert response.content == baseline_file('qa/email-license/cloud/public/' + name), f'Live file changed: {name}'
old_rules = ruleset['source']['files']
assert len(old_rules) == 1 and old_rules[0]['name'] == 'firestore.rules'
def normalize(text):
    return text.replace('\r\n', '\n').rstrip()
expected = baseline_file('qa/email-license/cloud/firestore.rules').decode('utf-8-sig')
assert normalize(old_rules[0]['content']) == normalize(expected), 'Live Firestore rules changed'
new_rules = Path('qa/email-license/cloud/firestore.rules').read_text(encoding='utf-8-sig')

def change(method,url,body=None,data=None):
    response=session.request(method,url,json=body,data=data,headers={'Content-Type':'application/octet-stream'} if data is not None else None,timeout=60)
    if not response.ok: raise RuntimeError(f'Publication API failed: {response.status_code} {url.split("?")[0]}')
    return response.json() if response.content else {}

new_rule = change('POST',f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}/rulesets',{'source':{'files':[{'name':'firestore.rules','content':new_rules}]}})
new_version = change('POST',base+f'sites/{PROJECT}/versions',{'config':version.get('config',{})})
mapping={f['path']:f['hash'] for f in files}
changed={};compressed={}
for name in ['app.js','index.html','hotmart-plan-upgrade.mjs']:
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
    release_new=change('POST',base+f'sites/{PROJECT}/releases?versionName='+new_version['name'],{'message':'Fase 2A: painel PET e upgrade Hotmart'})
    released=True
    for path,raw in changed.items():
        matched=False
        for attempt in range(8):
            response=requests.get(f'https://{PROJECT}.web.app'+path,params={'stage1':os.environ['GITHUB_SHA'],'attempt':attempt},timeout=30)
            if response.ok and response.content==raw: matched=True;break
            time.sleep(2)
        assert matched, 'Published bytes did not match reviewed file: '+path
    latest_files = []; token = ''
    while True:
        result = api(base + new_version['name'] + '/files?pageSize=1000' + ('&pageToken=' + token if token else ''))
        latest_files.extend(result.get('files', []))
        token = result.get('nextPageToken', '')
        if not token: break
    assert api(rule_url)['rulesetName'] == new_rule['name']
    assert api(base + f'sites/{PROJECT}/releases?pageSize=1')['releases'][0]['version']['name'] == new_version['name']
    after={f['path']:f['hash'] for f in latest_files}
    assert after==mapping
    preserved=[p for p in mapping if p not in changed]
    assert all(after[p]==next(f['hash'] for f in files if f['path']==p) for p in preserved)
    proof=dict(Published=True,Stage=1,HostingVersion=new_version['name'],Ruleset=new_rule['name'],ChangedPaths=list(changed),PreservedPaths=preserved,PreviousHostingVersion=version['name'],PreviousRuleset=rule_release['rulesetName'],GlobalPetFeedsChanged=False,ClientInstallsChanged=False,ActualOwnerLicenceValidated=False)
    (out/'publication.json').write_text(json.dumps(proof,indent=2))
    print('PASS Phase 2A publication; reviewed bytes verified; all other hosting files retained')
except Exception:
    if released: change('POST',base+f'sites/{PROJECT}/releases?versionName='+version['name'],{'message':'Rollback Fase 2A: verificacao nao aprovada'})
    set_rules(rule_release['rulesetName'])
    print('Previous hosting/rules restored after failed validation')
    raise

