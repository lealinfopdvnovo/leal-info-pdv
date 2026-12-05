"""Stage 1 only: inventory live hosting/rules before the authorized licence publication."""
import json, os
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
