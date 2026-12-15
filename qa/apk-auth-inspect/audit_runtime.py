import os,json,email,hashlib,requests,re
from email import policy
root='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/'
h={'Authorization':'Bearer '+os.environ['CF_TOKEN']}
for worker in ['leal-pdv-apk-auth-006','leal-pdv-hotmart37']:
 r=requests.get(root+worker+'/deployments',headers=h,timeout=30)
 print('WORKER',worker,'READ_STATUS',r.status_code)
 if not r.ok:continue
 print('VERSIONS',json.dumps(r.json()['result']['deployments'][0]['versions']))
 r=requests.get(root+worker,headers=h,timeout=60);r.raise_for_status()
 m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default)
 for p in m.iter_parts():
  name=p.get_filename() or p.get_param('name',header='content-disposition');data=p.get_payload(decode=True)
  if name and name.endswith(('.mjs','.js')):
   print('MODULE',name,'SHA256',hashlib.sha256(data).hexdigest(),'BYTES',len(data))
   if name=='apk-mail-gateway.mjs':print('GATEWAY_SOURCE_BEGIN\n'+data.decode()+'\nGATEWAY_SOURCE_END')
   if worker=='leal-pdv-hotmart37' and b'export class ApkMailGateway' in data:
    s=data.decode();print('GATEWAY_ENTRYPOINT_SOURCE',s[s.index('export class ApkMailGateway'):])
print('READ_ONLY_NO_WRITES')
