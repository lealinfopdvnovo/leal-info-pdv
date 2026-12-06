import json,os,pathlib
import google.auth
from google.auth.transport.requests import AuthorizedSession
assert os.environ['PROJECT_ID']=='novo-91da7436'
c,_=google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform']);s=AuthorizedSession(c)
p='novo-91da7436';report={'readOnly':True,'project':p,'checks':{}}
urls={'billing':'https://cloudbilling.googleapis.com/v1/projects/'+p+'/billingInfo','cloudRunService':'https://run.googleapis.com/v2/projects/'+p+'/locations/us-central1/services/leal-pdv-hotmart37','serviceIdentity':'https://iam.googleapis.com/v1/projects/'+p+'/serviceAccounts/hotmart-delivery37@'+p+'.iam.gserviceaccount.com'}
for name in ['hottok','signing-passphrase','drain-token','gmail-client-id','gmail-client-secret','gmail-refresh-token']:
 urls['secretMetadata:'+name]='https://secretmanager.googleapis.com/v1/projects/'+p+'/secrets/hotmart37-'+name
for name,url in urls.items():
 r=s.get(url,timeout=30);value={'http':r.status_code}
 if not r.ok:
  error=r.json().get('error',{});value['status']=error.get('status');value['reasons']=[d.get('reason') for d in error.get('details',[]) if isinstance(d,dict) and d.get('reason')]
 if name=='billing' and r.ok:value['billingEnabled']=bool(r.json().get('billingEnabled'))
 report['checks'][name]=value
pathlib.Path('hotmart-readiness').mkdir(exist_ok=True);pathlib.Path('hotmart-readiness/resources.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
