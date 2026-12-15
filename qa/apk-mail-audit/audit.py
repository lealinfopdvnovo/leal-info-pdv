import os,json,email,hashlib,requests,google.auth
from email import policy
from google.auth.transport.requests import AuthorizedSession
base='https://api.cloudflare.com/client/v4/accounts/ae33c41dc4b2b697c601c2442ce0cdba/workers/scripts/leal-pdv-hotmart37'
h={'Authorization':'Bearer '+os.environ['CF_TOKEN']}
r=requests.get(base+'/deployments',headers=h,timeout=30);r.raise_for_status();print('ACTIVE',r.json()['result']['deployments'][0]['versions'])
r=requests.get(base,headers=h,timeout=60);r.raise_for_status();m=email.message_from_bytes(('Content-Type: '+r.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+r.content,policy=policy.default)
parts={p.get_filename() or p.get_param('name',header='content-disposition'):p.get_payload(decode=True) for p in m.iter_parts()}
s=parts['apk-mail-gateway.mjs'].decode();print('GATEWAY_SHA256',hashlib.sha256(parts['apk-mail-gateway.mjs']).hexdigest())
a=s.index(' async function license(');b=s.index(' async function hostSession(',a);print('ACTIVE_EMAIL_RULE',s[a:b])
a=s.index('async sendCode(');print('ACTIVE_SEND_RULE',s[a:s.index('await send(',a)])
creds,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);fs=AuthorizedSession(creds)
u='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents:runQuery'
q={'structuredQuery':{'from':[{'collectionId':'clients'}],'where':{'fieldFilter':{'field':{'fieldPath':'email'},'op':'EQUAL','value':{'stringValue':'lealinfoconectado@gmail.com'}}},'select':{'fields':[{'fieldPath':v} for v in ['active','plan']]}}}
r=fs.post(u,json=q,timeout=30);r.raise_for_status();rows=[x['document'] for x in r.json() if 'document' in x]
print('EXACT_EMAIL_MATCH_COUNT',len(rows))
for d in rows:print('MATCH',d['name'].split('/')[-1],d.get('fields',{}))
assert 'matches.length!==1' in s
if len(rows)>1:print('CONFIRMED: active gateway rejects duplicate email before send; no Gmail send is attempted by sendCode for this address')
print('READ_ONLY: no mail sent; no licenses, worker deployments or configuration changed')
