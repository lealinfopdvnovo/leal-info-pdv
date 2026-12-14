import json,base64,google.auth,requests,re
from google.auth.transport.requests import AuthorizedSession
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore']);s=AuthorizedSession(c)
b='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
def doc(path):
 r=s.get(b+path,timeout=30);r.raise_for_status();return {k:next(iter(v.values())) for k,v in r.json()['fields'].items()}
for code in ['009','007']:
 d=doc('clients/'+code);a=doc('activationKeys/'+d['publishedActivationId']);t=json.loads(base64.b64decode(json.loads(a['signedLicense'])['Payload']))
 for label,v in [('signed_distribution_profile',t.get('DistributionProfile')),('client_distribution_profile',d.get('distributionProfile'))]:
  print(code,label,v if v is None or re.fullmatch('[A-Za-z0-9_-]{1,50}',str(v)) else 'present')
 q={'structuredQuery':{'from':[{'collectionId':'clients'}],'where':{'fieldFilter':{'field':{'fieldPath':'email'},'op':'EQUAL','value':{'stringValue':d['email']}}}}}
 r=s.post(b+':runQuery',json=q,timeout=30);r.raise_for_status()
 matches=[x['document'] for x in r.json() if 'document' in x]
 print(code,'same_email_document_count',len(matches),'same_email_active_count',sum(x.get('fields',{}).get('active',{}).get('booleanValue') is True for x in matches))
 r=requests.post('https://leal-pdv-mobile.lealinfopdvnovo.workers.dev/host-session',json={'email':d['email'],'serial':d['activationSerial'],'clientCode':code},timeout=40)
 print(code,'host_session_status',r.status_code)
 if r.status_code!=200:
  try:
   v=r.json()
   for k in ['error','stage']:
    value=v.get(k)
    if isinstance(value,str) and re.fullmatch('[A-Za-z0-9_ -]{1,80}',value):print(code,k,value)
  except ValueError:pass
