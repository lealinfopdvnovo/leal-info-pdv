import os,json,email,hashlib,subprocess,pathlib,requests
from email import policy
BASE='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
HEAD={'Authorization':'Bearer '+os.environ['CF_TOKEN']}
EXPECTED='751cb1c9-02ec-463b-b97d-3f222e4019f5'
root=pathlib.Path('qa/apk-mailbox-deploy');out=pathlib.Path('delivery');out.mkdir(exist_ok=True)
def api(path='',method='GET',**kw):
 r=requests.request(method,BASE+path,headers=HEAD,timeout=60,**kw)
 if not r.ok:raise RuntimeError('Cloudflare HTTP '+str(r.status_code))
 return r
def active():
 v=api('/deployments').json()['result']['deployments'][0]['versions'];assert len(v)==1 and v[0]['percentage']==100;return v[0]['version_id']
def modules():
 r=api();m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default);assert m.is_multipart()
 return {p.get_filename() or p.get_param('name',header='content-disposition'):(p.get_payload(decode=True),p.get_content_type()) for p in m.iter_parts()}
assert active()==EXPECTED,'Live version changed; not deploying'
settings=api('/settings').json()['result'];parts=modules()
old=out/'previous';old.mkdir();new=out/'candidate'
for n,(data,typ) in parts.items():assert n and '/' not in n;(old/n).write_bytes(data)
subprocess.run(['python',str(root/'deployment/prepare-gateway.py'),str(old),str(new)],check=True)
subprocess.run(['node','--test',*map(str,(root/'auth').glob('*.test.mjs'))],check=True)
for n in ['worker.js','apk-mail-gateway.mjs']:parts[n]=((new/n).read_bytes(),parts[n][1])
# Exercise the exact module generated for production, with the original core module.
for p in (root/'auth').glob('*.test.mjs'):
 if p.name=='mailbox-gateway.test.mjs':
  q=new/p.name;q.write_text(p.read_text().replace("'./mail-gateway.mjs'","'./apk-mail-gateway.mjs'").replace("'./core.mjs'","'./apk-auth-core.mjs'"));subprocess.run(['node','--test',str(q)],check=True)
metadata={k:settings[k] for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement') if settings.get(k)}
metadata.update(main_module=settings.get('main_module') or 'worker.js',keep_bindings=['secret_text','plain_text'],bindings=[b for b in settings['bindings'] if b['type'] not in ('secret_text','plain_text')],annotations={'workers/message':'Authorized APK v2 mailbox and phone session RPC; legacy HTTP and licenses preserved'})
files={'metadata':(None,json.dumps(metadata),'application/json')};files.update({n:(n,data,'application/javascript+module' if n.endswith(('.js','.mjs')) else typ) for n,(data,typ) in parts.items()})
assert active()==EXPECTED
candidate=api('/versions','POST',files=files).json()['result']['id'];assert active()==EXPECTED
print('CANDIDATE',candidate,flush=True)
try:
 api('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':candidate,'percentage':100}]});assert active()==candidate
 actual=modules();assert {n:p[0] for n,p in actual.items()}=={n:p[0] for n,p in parts.items()}
 after=api('/settings').json()['result'];assert sorted(after['bindings'],key=lambda x:x['name'])==sorted(settings['bindings'],key=lambda x:x['name'])
 receipt={'previous':EXPECTED,'active':candidate,'modules':{n:hashlib.sha256(p[0]).hexdigest() for n,p in parts.items()},'licensesChanged':False,'panelChanged':False,'officialInstallerChanged':False,'physicalTests':'PENDING'}
 (out/'receipt.json').write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt),flush=True)
except:
 if active()==candidate:api('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':EXPECTED,'percentage':100}]});print('ROLLED_BACK',EXPECTED)
 raise
