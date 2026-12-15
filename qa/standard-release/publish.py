import os,json,pathlib,hashlib,email,urllib.parse,re,requests,subprocess,tempfile,base64
from email import policy
REPO='lealinfopdvnovo/leal-info-pdv';TAG='pdv-10.471-r4-standart-gold-20261215';NAME='LEAL INFO PDV STANDART.EXE'
OLD='https://github.com/lealinfopdvnovo/leal-info-pdv/releases/download/hotmart-universal-r5/Leal_Info_PDV_Setup_Universal_R5.zip'
# Preserve literal spaces in the downloaded filename using a permanent Git tree.
# GitHub release assets normalize spaces to dots; application bytes remain exact.
binary=pathlib.Path('delivery',NAME).read_bytes()
expected=json.loads(pathlib.Path('delivery/verification.json').read_text(encoding='utf-8-sig'))['installerSHA256']
assert hashlib.sha256(binary).hexdigest()==expected
branch='distribution/standart-r4-gold-20261215'
api='https://api.github.com/repos/'+REPO
headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Accept':'application/vnd.github+json'}
r=requests.get(api+'/git/ref/heads/'+branch,headers=headers,timeout=60)
if r.status_code==404:
 with tempfile.TemporaryDirectory() as tmp:
  root=pathlib.Path(tmp);(root/NAME).write_bytes(binary)
  for name in ['SHA256.txt','verification.json','installed-payload-sha256.json']:(root/name).write_bytes(pathlib.Path('delivery',name).read_bytes())
  for args in [['init'],['config','user.name','LEAL INFO Release'],['config','user.email','release@users.noreply.github.com'],['add','.'],['commit','-m','Exact approved R4 payload, gold-black installer, requested filename']]:
   subprocess.run(['git','-C',tmp]+args,check=True,stdout=subprocess.DEVNULL)
  env=os.environ.copy();env.update(GIT_CONFIG_COUNT='1',GIT_CONFIG_KEY_0='http.https://github.com/.extraheader',GIT_CONFIG_VALUE_0='AUTHORIZATION: basic '+base64.b64encode(('x-access-token:'+os.environ['GH_TOKEN']).encode()).decode())
  subprocess.run(['git','-C',tmp,'push','https://github.com/'+REPO+'.git','HEAD:refs/heads/'+branch],env=env,check=True)
  commit=subprocess.check_output(['git','-C',tmp,'rev-parse','HEAD'],text=True).strip()
else:
 r.raise_for_status();commit=r.json()['object']['sha']
r=requests.get(api+'/git/trees/'+commit,headers=headers,timeout=60);r.raise_for_status()
entry=next(x for x in r.json()['tree'] if x['path']==NAME)
assert entry['sha']==hashlib.sha1(('blob '+str(len(binary))+'\0').encode()+binary).hexdigest()
NEW='https://github.com/'+REPO+'/raw/'+commit+'/'+urllib.parse.quote(NAME,safe='')

PREVIOUS='8a333f07-8598-494f-a387-dfbd3156c246'
BASE='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
HEAD={'Authorization':'Bearer '+os.environ['CF_TOKEN']}
def cf(path='',method='GET',**kw):
 r=requests.request(method,BASE+path,headers=HEAD,timeout=120,**kw);r.raise_for_status();return r

def active():
 v=cf('/deployments').json()['result']['deployments'][0]['versions'];assert len(v)==1 and v[0]['percentage']==100;return v[0]['version_id']
def modules():
 r=cf();m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default);assert m.is_multipart()
 return {(p.get_filename() or p.get_param('name',header='content-disposition')):(p.get_payload(decode=True),p.get_content_type()) for p in m.iter_parts()}
assert active()==PREVIOUS,'Active worker changed; no deployment allowed'
settings=cf('/settings').json()['result'];parts=modules();before={n:v[0] for n,v in parts.items()}
assert 'worker.js' in parts and before['worker.js'].count(OLD.encode())==1
assert sum(d.count(OLD.encode()) for d in before.values())==1
source=before['worker.js'].replace(OLD.encode(),NEW.encode())
assert source.replace(NEW.encode(),OLD.encode())==before['worker.js']
parts['worker.js']=(source,parts['worker.js'][1])
# Exercise the exact bundled email renderer locally. No mail or license is created.
s=source.decode();start=s.index('function deliveryMessage(');end=s.index('__name(deliveryMessage',start)
js='const fail=(x)=>{throw Error(x)};const email=x=>x;const escapeHtml=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");\n'+s[start:end]
js+='\nconst out=deliveryMessage({email:"test@example.invalid",serial:"LEAL-00112233-44556677-8899AABB-CCDDEEFF"},{releaseValidated:true,downloadUrl:'+json.dumps(NEW)+',allowedDownloadHosts:["github.com"],plan:"standard"});if(!out.html.includes('+json.dumps(NEW)+'))throw Error("Wrong email download URL");console.log("PASS existing email renderer points to exact renamed EXE; no message sent");'
subprocess.run(['node','--input-type=module','-e',js],check=True)
report=json.loads(pathlib.Path('delivery/verification.json').read_text(encoding='utf-8-sig'));assert report['allInstalledFilesIdentical'] is True
b=pathlib.Path('delivery',NAME).read_bytes();sha=hashlib.sha256(b).hexdigest();assert sha==report['installerSHA256']
def gh(path,method='GET',**kw):
 r=requests.request(method,'https://api.github.com/repos/'+REPO+path,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Accept':'application/vnd.github+json'},timeout=180,**kw)
 return r
r=gh('/releases/tags/'+TAG)
if r.status_code==404:
 r=gh('/releases','POST',json={'tag_name':TAG,'target_commitish':os.environ['GITHUB_SHA'],'name':'LEAL INFO PDV STANDART — R4 homologado, ícone dourado e preto','body':'Mesmo conteúdo instalado do R4 homologado, conferido arquivo a arquivo no Windows. Alterações autorizadas: nome externo e ícone do instalador. Nenhuma recompilação do PDV. Nomes/pastas internos TESTE preservados. SHA256: '+sha+'\nBase homologada: 29a65f1ee399438dfdfd1e93a565839a93e93885.\nNão atualiza clientes antigos automaticamente. APK intacto.','draft':False,'prerelease':False,'make_latest':'false'})
r.raise_for_status();rel=r.json()
for p in [pathlib.Path('delivery',NAME),pathlib.Path('delivery/SHA256.txt'),pathlib.Path('delivery/verification.json'),pathlib.Path('delivery/installed-payload-sha256.json'),pathlib.Path('qa/standard-release/lealinfo-gold-black.ico')]:
 data=p.read_bytes();existing=next((a for a in rel['assets'] if a['name']==p.name or a['name']==p.name.replace(' ','.')),None)
 if existing:
  assert existing.get('digest')=='sha256:'+hashlib.sha256(data).hexdigest(),'Existing archive differs; refusing overwrite'
 else:
  r=requests.post(rel['upload_url'].split('{')[0]+'?name='+urllib.parse.quote(p.name,safe=''),headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Content-Type':'application/octet-stream'},data=data,timeout=240);r.raise_for_status();a=r.json();assert a['digest']=='sha256:'+hashlib.sha256(data).hexdigest()
r=requests.get(NEW,timeout=180);r.raise_for_status();assert hashlib.sha256(r.content).hexdigest()==sha
print('PASS public download SHA256',sha,flush=True)
metadata={k:settings[k] for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement') if settings.get(k)}
main=settings.get('main_module')
if not main:
 candidates=[n for n,(data,_) in parts.items() if b'export class ApkMailGateway' in data];assert len(candidates)==1;main=candidates[0]
metadata.update(main_module=main,keep_bindings=['secret_text','plain_text'],bindings=[v for v in settings['bindings'] if v['type'] not in ('secret_text','plain_text')],annotations={'workers/message':'Owner approved: replace installer download URL only; R4 exact PDV payload, gold-black installer icon'})
files={'metadata':(None,json.dumps(metadata),'application/json')};files.update({n:(n,data,'application/javascript+module' if n==main or n.endswith('.mjs') else typ) for n,(data,typ) in parts.items()})
assert active()==PREVIOUS
candidate=cf('/versions','POST',files=files).json()['result']['id'];assert active()==PREVIOUS
receipt={'previousWorkerVersion':PREVIOUS,'candidateWorkerVersion':candidate,'previousDownload':OLD,'download':NEW,'installerSHA256':sha,'release':rel['html_url'],'onlyWorkerChange':'offer.downloadUrl','oldWorkerModuleSHA256':hashlib.sha256(before['worker.js']).hexdigest(),'newWorkerModuleSHA256':hashlib.sha256(source).hexdigest(),'installedPayloadIdenticalToR4':True,'licensesChanged':False,'pricingChanged':False,'oldClientChannelsChanged':False,'hotmartPurchaseTest':'NOT PERFORMED'}
try:
 cf('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':candidate,'percentage':100}]})
 assert active()==candidate
 after=modules();assert {n:v[0] for n,v in after.items()}=={n:v[0] for n,v in parts.items()}
 updated=cf('/settings').json()['result'];assert sorted(updated['bindings'],key=lambda x:x['name'])==sorted(settings['bindings'],key=lambda x:x['name'])
 for k in ('compatibility_date','compatibility_flags','observability','logpush','tail_consumers','placement'):
  assert updated.get(k)==settings.get(k),k
 receipt['status']='published';pathlib.Path('delivery/receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
 print('PASS active worker changed ONLY download URL; all other module bytes, bindings and settings preserved. No license/panel/price/old-channel writes.',flush=True)
 print('ACTIVE_VERSION',candidate);print('DOWNLOAD',NEW);print('FINAL_SHA256',sha)
except:
 if active()==candidate:
  cf('/deployments','POST',json={'strategy':'percentage','versions':[{'version_id':PREVIOUS,'percentage':100}]});receipt['status']='rolled_back';pathlib.Path('delivery/receipt.json').write_text(json.dumps(receipt,indent=2));print('ROLLED_BACK',PREVIOUS)
 raise
# Archive the deployment receipt without changing a release asset.
p=pathlib.Path('delivery/receipt.json');r=requests.post(rel['upload_url'].split('{')[0]+'?name=receipt.json',headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Content-Type':'application/json'},data=p.read_bytes(),timeout=60);r.raise_for_status()
