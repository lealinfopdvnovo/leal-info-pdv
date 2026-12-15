import email,gzip,hashlib,json,os,pathlib,subprocess,time
from email import policy
import google.auth
from google.auth.transport.requests import AuthorizedSession
import requests
from patch_panel import patch_app,patch_index

ROOT=pathlib.Path(__file__).parent
OUT=pathlib.Path('license-email-evidence');OUT.mkdir(exist_ok=True)
PROJECT='novo-91da7436'
SITE='https://'+PROJECT+'.web.app'
WORKER='https://leal-pdv-hotmart37.lealinfopdvnovo.workers.dev'
BASE='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
EXPECTED='e71791cb-ac53-486f-948d-bad2870cdbe0'
assert os.environ['PROJECT_ID']==PROJECT
CF_HEADERS={'Authorization':'Bearer '+os.environ['CF_TOKEN']}
def cf(path='',method='GET',**kw):
    r=requests.request(method,BASE+path,headers=CF_HEADERS,timeout=60,**kw)
    if not r.ok: raise RuntimeError('Cloudflare HTTP '+str(r.status_code))
    return r
def active():
    v=cf('/deployments').json()['result']['deployments'][0]['versions']
    assert len(v)==1 and v[0]['percentage']==100
    return v[0]['version_id']
def modules():
    r=cf()
    m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default)
    assert m.is_multipart()
    return {p.get_filename() or p.get_param('name',header='content-disposition'):(p.get_payload(decode=True),p.get_content_type()) for p in m.iter_parts()}
def deploy_cf(v):
    cf('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':v,'percentage':100}]})
    assert active()==v
credentials,_=google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
session=AuthorizedSession(credentials)
API='https://firebasehosting.googleapis.com/v1beta1/'
RULES=f'https://firebaserules.googleapis.com/v1/projects/{PROJECT}/releases/cloud.firestore'
def api(method,url,*,params=None,body=None,data=None):
    r=session.request(method,url,params=params,json=body,data=data,headers={'Content-Type':'application/octet-stream'} if data is not None else None,timeout=60)
    if not r.ok:raise RuntimeError(method+' '+url.split('?')[0]+': HTTP '+str(r.status_code))
    return r.json() if r.content else {}
def latest():
    return api('GET',API+f'sites/{PROJECT}/releases',params={'pageSize':1})['releases'][0]['version']['name']
def files_for(version):
    files={};token=''
    while True:
        r=api('GET',API+version+'/files',params={'pageSize':1000,'pageToken':token})
        files.update({item['path']:item['hash'] for item in r.get('files',[])})
        token=r.get('nextPageToken','')
        if not token:return files
def public(path,**params):
    r=requests.get(SITE+path,params=params,timeout=30,headers={'Cache-Control':'no-cache'});r.raise_for_status();return r.content
def release(version,message):
    return api('POST',API+f'sites/{PROJECT}/releases',params={'versionName':version},body={'message':message})
def source_hash(x):
    return hashlib.sha1(b'blob '+str(len(x)).encode()+b'\0'+x).hexdigest()

# Read current versions, stop on divergence. Neither production service is changed here.
old_host=latest(); old_mapping=files_for(old_host); mapping=old_mapping.copy()
configuration=api('GET',API+old_host).get('config',{});rules_before=api('GET',RULES)['rulesetName']
app=public('/licencas/app.js',review=os.environ['GITHUB_SHA'])
index=public('/licencas/index.html',review=os.environ['GITHUB_SHA'])
assert source_hash(app) in {'585b31fa7ffc7cbfc8e5f8c2de3e25f8ddde138c','df48c9202b6114b84ba37ae6ed7583f83190698c'},'Live panel app differs from reviewed source; no deployment'
assert source_hash(index) in {'dd71276a502ddb703076a2fee8e0a015f74d3c2a','d573e0f328e98cb19a69391a5874cbadaa132cd2'},'Live panel index differs from reviewed source; no deployment'
changed={'/licencas/app.js':patch_app(app.decode()).encode(),'/licencas/index.html':patch_index(index.decode()).encode()}
(OUT/'app.previous.js').write_bytes(app);(OUT/'index.previous.html').write_bytes(index)
(OUT/'app.candidate.mjs').write_bytes(changed['/licencas/app.js']);(OUT/'index.candidate.html').write_bytes(changed['/licencas/index.html'])
subprocess.run(['node','--check',str(OUT/'app.candidate.mjs')],check=True)
subprocess.run(['node','--test',str(ROOT/'panel-license-mail.test.mjs')],check=True)

assert active()==EXPECTED,'Live Cloudflare version changed; no deployment'
settings=cf('/settings').json()['result'];parts=modules()
original_worker=parts['worker.js'][0]
s=original_worker.decode()
anchor='    async fetch(request, env2) {\n      const path = new URL(request.url).pathname;\n'
assert s.count(anchor)==1
route='''      if (path === "/v1/license-mail") return handlePanelMail(request, {
        verificationKey: () => crypto.subtle.importKey("spki", Buffer.from(originalPublicKey.replace(/-----[^-]+-----|\\s+/g, ""), "base64"), {name:"RSA-PSS",hash:"SHA-256"}, false, ["verify"]),
        load: async () => { const d = await deps(env2); return {db:d.store.db,mail:d.mail,manifest:d.config,deliveryMessage}; }
      });
'''
# Do not modify any existing route, binding, module, or secret.
patched=s.replace(anchor,anchor+route,1)+'\nimport {handlePanelMail} from "./panel-license-mail.mjs";\n'
assert patched.replace(anchor+route,anchor,1).removesuffix('\nimport {handlePanelMail} from "./panel-license-mail.mjs";\n')==s
assert 'panel-license-mail.mjs' not in parts
parts['worker.js']=(patched.encode(),parts['worker.js'][1]);parts['panel-license-mail.mjs']=((ROOT/'panel-license-mail.mjs').read_bytes(),'application/javascript+module')
(OUT/'worker.previous.mjs').write_bytes(original_worker);(OUT/'worker.candidate.mjs').write_bytes(patched.encode())
subprocess.run(['node','--check',str(OUT/'worker.candidate.mjs')],check=True)
assert requests.get(WORKER+'/health',timeout=30).json().get('ready') is True

# Prepare immutable Hosting candidate, preserving every other path and config.
compressed={}
for path,raw in changed.items():
    artifact=gzip.compress(raw,mtime=0);digest=hashlib.sha256(artifact).hexdigest();compressed[digest]=artifact;mapping[path]=digest
candidate_host=api('POST',API+f'sites/{PROJECT}/versions',body={'config':configuration})['name']
entries=list(mapping.items())
for offset in range(0,len(entries),1000):
    populated=api('POST',API+candidate_host+':populateFiles',body={'files':dict(entries[offset:offset+1000])})
    for digest in populated.get('uploadRequiredHashes',[]):
        assert digest in compressed,'Preserved file unavailable, aborting'
        api('POST',populated['uploadUrl']+'/'+digest,data=compressed[digest])
api('PATCH',API+candidate_host,params={'updateMask':'status'},body={'status':'FINALIZED'})
assert files_for(candidate_host)==mapping
assert set(k for k in mapping if mapping[k]!=old_mapping.get(k))==set(changed)

# Upload new Worker version without deploying.
metadata={k:settings[k] for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement') if settings.get(k)}
metadata.update(main_module=settings.get('main_module') or 'worker.js',keep_bindings=['secret_text','plain_text'],bindings=[b for b in settings['bindings'] if b['type'] not in ('secret_text','plain_text')],annotations={'workers/message':'Authorized license email only; existing routes, bindings and license contracts preserved'})
files={'metadata':(None,json.dumps(metadata),'application/json')}
files.update({n:(n,data,'application/javascript+module' if n.endswith(('.js','.mjs')) else typ) for n,(data,typ) in parts.items()})
assert active()==EXPECTED and latest()==old_host
candidate_cf=cf('/versions','POST',files=files).json()['result']['id']
assert active()==EXPECTED and latest()==old_host
receipt={'worker_previous':EXPECTED,'worker_candidate':candidate_cf,'hosting_previous':old_host,'hosting_candidate':candidate_host,'rules_unchanged':rules_before,'paths_changed':list(changed)}
(OUT/'receipt.json').write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt),flush=True)

try:
    deploy_cf(candidate_cf)
    actual=modules()
    assert {n:p[0] for n,p in actual.items()}=={n:p[0] for n,p in parts.items()}
    after=cf('/settings').json()['result']
    assert sorted(after['bindings'],key=lambda x:x['name'])==sorted(settings['bindings'],key=lambda x:x['name'])
    for attempt in range(10):
        try:
            if requests.get(WORKER+'/health',timeout=20).json().get('ready') is True:
                p=requests.options(WORKER+'/v1/license-mail',headers={'Origin':SITE},timeout=20)
                q=requests.post(WORKER+'/v1/license-mail',headers={'Origin':SITE},json={},timeout=20)
                if p.status_code==204 and p.headers.get('Access-Control-Allow-Origin')==SITE and q.status_code==400:break
        except requests.RequestException:pass
        time.sleep(3)
    else:raise RuntimeError('Worker readiness/unauthorized check failed')
    assert latest()==old_host
    release(candidate_host,'Authorized license email only')
    for attempt in range(12):
        try:
            if public('/licencas/index.html',verify=os.environ['GITHUB_SHA'],attempt=attempt)==changed['/licencas/index.html'] and public('/licencas/app.js',v='license-email-v1',verify=os.environ['GITHUB_SHA'],attempt=attempt)==changed['/licencas/app.js']:break
        except requests.RequestException:pass
        time.sleep(4)
    else:raise RuntimeError('Hosting candidate bytes not verified')
    assert latest()==candidate_host and active()==candidate_cf
    assert api('GET',RULES)['rulesetName']==rules_before
    print('PASS publication: only email route and 2 panel assets; live signed-in email test still pending.',flush=True)
except Exception:
    if latest()==candidate_host:release(old_host,'Rollback email-only panel');print('HOSTING ROLLED BACK',old_host)
    if active()==candidate_cf:deploy_cf(EXPECTED);print('WORKER ROLLED BACK',EXPECTED)
    raise
