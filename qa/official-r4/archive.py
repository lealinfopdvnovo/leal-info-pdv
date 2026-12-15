import os,json,urllib.request,urllib.error,hashlib,zipfile,io,pathlib,email,re
from email import policy
class SafeRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  r=super().redirect_request(req,fp,code,msg,headers,newurl)
  if urllib.parse.urlparse(req.full_url).netloc != urllib.parse.urlparse(newurl).netloc:r.remove_header('Authorization')
  return r
urllib.request.install_opener(urllib.request.build_opener(SafeRedirect()))
REPO='lealinfopdvnovo/leal-info-pdv'; SHA='7fc203ff63aee1d8082b87863b53423ebb2ab61d06a18015827e145c4f7e6bc8'; TAG='pdv-10.471-r4-homologado-20261215'
def gh(path,data=None,method=None,raw=False):
 req=urllib.request.Request('https://api.github.com/repos/'+REPO+path,data=json.dumps(data).encode() if data is not None else None,method=method,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Accept':'application/vnd.github+json','Content-Type':'application/json'})
 with urllib.request.urlopen(req) as r: b=r.read()
 return b if raw else json.loads(b)
z=gh('/actions/artifacts/16882244769/zip',raw=True)
assert hashlib.sha256(z).hexdigest()=='8567b5a2f4275e952fcf62b2b459dddfec717e2b9d075ccb50e6ec95ded4619a'
f=zipfile.ZipFile(io.BytesIO(z)); names=[n for n in f.namelist() if n.endswith('.exe')]; assert len(names)==1,names
b=f.read(names[0]); assert hashlib.sha256(b).hexdigest()==SHA
name='Instalar_LEAL_INFO_PDV_10_471_HOMOLOGADO_R4.exe'
try: rel=gh('/releases/tags/'+TAG)
except urllib.error.HTTPError as e:
 if e.code!=404: raise
 rel=gh('/releases',{'tag_name':TAG,'target_commitish':'29a65f1ee399438dfdfd1e93a565839a93e93885','name':'PDV 10.471 R4 — homologado pelo proprietário','body':'Binário exato aprovado pelo proprietário em 15/12/2026 na loja, cliente 010 Pro. Sem recompilação. SHA256: '+SHA+'\nMantém nome/pasta internos TESTE do instalador homologado. Não altera canais de atualização dos clientes antigos. Fonte e receita: commit 29a65f1ee399438dfdfd1e93a565839a93e93885.','draft':False,'prerelease':False,'make_latest':'false'})
a=next((a for a in rel['assets'] if a['name']==name),None)
if not a:
 url=rel['upload_url'].split('{')[0]+'?name='+name
 req=urllib.request.Request(url,data=b,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Content-Type':'application/octet-stream'},method='POST')
 with urllib.request.urlopen(req,timeout=180) as r:a=json.load(r)
assert a['size']==len(b)
if a.get('digest'):assert a['digest']=='sha256:'+SHA
print('ARCHIVED',rel['html_url'],a['browser_download_url'],SHA)
# Read-only inspection of the existing Hotmart delivery route. No deployment/config writes.
base='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
def cf(path):
 req=urllib.request.Request(base+path,headers={'Authorization':'Bearer '+os.environ['CF_TOKEN']})
 with urllib.request.urlopen(req) as r:return r.headers,r.read()
h,s=cf('/settings'); settings=json.loads(s)['result']
for v in settings.get('bindings',[]):
 if v.get('type')=='plain_text' and re.search('DOWNLOAD|INSTALL|SETUP|RELEASE|GITHUB.*REPO',v.get('name',''),re.I):print('DELIVERY_BINDING',v['name'],v.get('text',''))
h,b=cf('');m=email.message_from_bytes(('Content-Type: '+h['Content-Type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+b,policy=policy.default)
for p in m.iter_parts():
 n=p.get_filename() or p.get_param('name',header='content-disposition');t=p.get_payload(decode=True).decode(errors='replace')
 lines=t.splitlines()
 for i,l in enumerate(lines):
  if re.search('download|installer|setup|releases/|BAIXAR PROGRAMA',l,re.I):print('DELIVERY_SOURCE',n,i+1,l[:1300])

 if n=='worker.js':
  for start,end in [(945,990),(1075,1105)]:
   print('DELIVERY_CONTEXT',start,'\n'.join(lines[start:end]))
  for i,l in enumerate(lines):
   if re.search('MAIL_CONFIG|mailConfig|emailConfig|releaseValidated|downloadUrl|config2 =|config2\)',l):print('CONFIG_USE',i+1,l[:1200])
h,b=cf('/deployments');print('ACTIVE',json.loads(b)['result']['deployments'][0]['versions'])
