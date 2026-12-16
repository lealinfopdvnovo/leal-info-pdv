import os,json,email,hashlib,subprocess,pathlib,requests,time,re
from email import policy
from patch_runtime import patch_auth,patch_gateway,patch_entry
from google.auth.transport.requests import AuthorizedSession
import google.auth
root=pathlib.Path(__file__).resolve().parent
BASE='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/'
G='leal-pdv-hotmart37';A='leal-pdv-apk-auth-006'
EXPECTED={G:'f6c6d310-4a4c-48fd-b5b0-5c38417643b4',A:'e2851283-b44a-48f0-b687-488242ef370c'}
HASHES={G:{'01b44d3aa6bd46cb87c5752c9c36dff587d87d1e-home.html':'931b0428bbbf1fb8b1a71b6fb2eb149dc778f89582ef8781257c1774b0f5456f','9853a34123fae686f0342ddc520ae9e29a1b045e-original-seller-public.pem':'0fe604110fc73149aedc2c73a366e7448b28315a52885c8c9ec0aea23673399f','9c99f7da881b5a865352a85d30a57a0188914c70-politica-de-privacidade.html':'280a34125e962e74f5faacb37408f65456eef6abce1e5773ec90c7388f8797a7','apk-mail-gateway.mjs':'61378e3f7a68784439984cacd67ba0f1d7fa7c867201b3f94a5dd0480ce4f667','panel-license-mail.mjs':'3cd5cad752c2f5c99250809c6f6566ee75d3888d7bb09a88cfe3b61e0b2e8408','worker.js':'fae0be4f9256d4eb5d20f1159ea87b3786e5ecae277ff60a0be9985cdf336702','apk-auth-core.mjs':'fdcf2478e5a2cb9cdda48e6a0c92014ac41e44af8efc3764e4e96963e11473db'},A:{'worker.js':'07a1174f3604309e12d68d3e4aa31c8d53fec5ca5d1ef7466661900528b58c3c'}}
TOKENS={G:os.environ['MAIL_TOKEN'],A:os.environ['AUTH_TOKEN']}
def api(name,path='',method='GET',**kw):
 assert name in (G,A)
 r=requests.request(method,BASE+name+path,headers={'Authorization':'Bearer '+TOKENS[name]},timeout=60,**kw)
 if not r.ok:raise RuntimeError('Cloudflare '+name+' '+str(r.status_code))
 return r
def active(name):
 v=api(name,'/deployments').json()['result']['deployments'][0]['versions'];assert len(v)==1 and v[0]['percentage']==100;return v[0]['version_id']
def modules(name):
 r=api(name);m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default);assert m.is_multipart()
 return {p.get_filename() or p.get_param('name',header='content-disposition'):(p.get_payload(decode=True),p.get_content_type()) for p in m.iter_parts()}
def hashes(parts):return {n:hashlib.sha256(v[0]).hexdigest() for n,v in parts.items()}
def settings(name):return api(name,'/settings').json()['result']
def version(name,parts,s):
 md={k:s[k] for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement') if s.get(k)}
 md.update(main_module=s.get('main_module') or 'worker.js',keep_bindings=['secret_text','plain_text'],bindings=[b for b in s['bindings'] if b['type'] not in ('secret_text','plain_text')],annotations={'workers/message':'APK 0.2.26 per-license authentication only, legacy routes retained'})
 f={'metadata':(None,json.dumps(md),'application/json')};f.update({n:(n,data,'application/javascript+module' if n.endswith(('.js','.mjs')) else typ) for n,(data,typ) in parts.items()})
 return api(name,'/versions','POST',files=f).json()['result']['id']
def deploy(name,v):api(name,'/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':v,'percentage':100}]});assert active(name)==v
def smoke():
 result={}
 for path in ('/','/privacidade','/health'):
  r=requests.get('https://'+G+'.lealinfopdvnovo.workers.dev'+path,timeout=30)
  if path=='/health':assert r.status_code==200 and r.json()=={'ready':True,'configured':True}
  result[path]=(r.status_code,hashlib.sha256(r.content).hexdigest())
 return result
def authHealth():
 r=requests.get('https://'+A+'.lealinfopdvnovo.workers.dev/health',timeout=45)
 assert r.status_code==200 and r.json()=={'service':A,'enabled':True,'ready':True}
def auth_probe():
 # Obtains owner's email via GET only, never prints or changes a license.
 c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);sess=AuthorizedSession(c)
 q=sess.get('https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/clients/010',timeout=30);q.raise_for_status()
 owner=q.json()['fields']['email']['stringValue'].lower().strip()
 origin='https://'+A+'.lealinfopdvnovo.workers.dev'
 # Invalid-format PIN exits before any account/session mutation, but only AFTER
 # signed-license selection. These probes never create account, OTP, or session.
 for code in ('003','007','010'):
  r=requests.post(origin+'/auth/v3/login',json={'email':owner,'clientCode':code,'password':''},timeout=45)
  assert r.status_code==401 and r.json()=={'error':'invalid_login'},'Exact live license selection failed for '+code
  print('LIVE_SIGNED_LICENSE_SELECTED',code,'NO_LOGIN_OR_ACCOUNT_CHANGE')
 for body in ({'email':owner,'clientCode':'010','binding':'0'*64,'password':''},{'email':'invalid@example.invalid','clientCode':'010','password':''},{'email':owner,'password':''}):
  r=requests.post(origin+'/auth/v3/login',json=body,timeout=45)
  assert r.status_code==401 and r.json()=={'error':'license_selection'},'Incorrect scope was not rejected'
 print('LIVE_CROSS_LICENSE_REJECTED')
before=smoke();authHealth()
old={n:modules(n) for n in (G,A)};configs={n:settings(n) for n in (G,A)}
for n in (G,A):
 current=active(n); actual=hashes(old[n])
 print('RUNTIME_PRECHECK',n,current,json.dumps(actual,sort_keys=True),flush=True)
 assert current==EXPECTED[n] and actual==HASHES[n],'Runtime changed; refusing deployment: '+n
new={n:dict(old[n]) for n in (G,A)}
def edit(n,p,text):new[n][p]=(text.encode(),old[n][p][1])
scope=(root/'license-scope.mjs').read_text();gateway=(root/'license-selection-gateway.mjs').read_text()
edit(G,'apk-mail-gateway.mjs',patch_gateway(old[G]['apk-mail-gateway.mjs'][0].decode(),gateway))
edit(G,'worker.js',patch_entry(old[G]['worker.js'][0].decode()))
edit(A,'worker.js',patch_auth(old[A]['worker.js'][0].decode(),scope))
# Test byte-exact candidate backend before creating any versions.
(root/'runtime-auth.mjs').write_bytes(new[A]['worker.js'][0])
(root/'apk-mail-gateway.mjs').write_bytes(new[G]['apk-mail-gateway.mjs'][0])
(root/'apk-auth-core.mjs').write_bytes(old[G]['apk-auth-core.mjs'][0])
test=(root/'selected-gateway.test.mjs').read_text().replace("'./license-selection-gateway.mjs'","'./apk-mail-gateway.mjs'")
(root/'runtime-gateway.test.mjs').write_text(test)
subprocess.run(['node','--test',str(root/'runtime-route.test.mjs'),str(root/'runtime-gateway.test.mjs')],check=True)
assert all(new[G][n]==old[G][n] for n in old[G] if n not in ('apk-mail-gateway.mjs','worker.js'))
assert new[G]['apk-auth-core.mjs']==old[G]['apk-auth-core.mjs']
candidates={};changed=[]
try:
 for n in (G,A):
  assert active(n)==EXPECTED[n]
  candidates[n]=version(n,new[n],configs[n])
 for n in (G,A):
  assert active(n)==EXPECTED[n]
  changed.append(n);deploy(n,candidates[n])
  assert hashes(modules(n))==hashes(new[n])
  assert sorted(settings(n)['bindings'],key=lambda b:b['name'])==sorted(configs[n]['bindings'],key=lambda b:b['name'])
 assert smoke()==before,'Commercial HTTP smoke changed'
 authHealth();auth_probe()
 print('APK_LICENSE_AUTH_READY; LEGACY_AND_PANEL_CODE_PRESERVED; NO_LICENSE_WRITES',json.dumps(candidates),flush=True)
except BaseException:
 for n in reversed(changed):
  if active(n)==candidates[n]:deploy(n,EXPECTED[n]);print('ROLLED_BACK',n,EXPECTED[n],flush=True)
 raise
