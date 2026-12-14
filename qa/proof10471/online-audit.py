import os,json,email,hashlib,requests
from email import policy
base='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
h={'Authorization':'Bearer '+os.environ['CLOUDFLARE_API_TOKEN']}
r=requests.get(base,headers=h,timeout=60);r.raise_for_status()
m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default)
assert m.is_multipart()
for p in m.iter_parts():
 n=p.get_filename() or p.get_param('name',header='content-disposition')
 if n and 'gateway' in n:
  data=p.get_payload(decode=True);s=data.decode();print('MODULE',n,'SHA256',hashlib.sha256(data).hexdigest())
  begin=s.find('async function hostSession');end=s.find('async function authorizeHost',begin)
  if begin>=0 and end>begin:print(s[begin:end])
  print('HAS_FIXED_009',"'009'" in s or '"009"' in s)
  # No bindings or credentials are included in gateway source.

r=requests.get(base+'/deployments',headers=h,timeout=30);r.raise_for_status();print('ACTIVE_VERSIONS',[(v['version_id'],v['percentage']) for v in r.json()['result']['deployments'][0]['versions']])
