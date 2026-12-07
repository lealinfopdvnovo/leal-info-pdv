"""Read-only prerequisite check for the existing Hotmart 37 deployment.
No secrets, IAM changes, credentials, API enablement or billing mutations.
"""
import json,os,pathlib
import google.auth
from google.auth.transport.requests import AuthorizedSession
p=os.environ["PROJECT_ID"];assert p=="novo-91da7436"
c,_=google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
s=AuthorizedSession(c)
wanted=["iam.serviceAccounts.create","resourcemanager.projects.setIamPolicy","serviceusage.services.enable","serviceusage.services.get","firebaseauth.configs.get","firebaseauth.configs.update"]
r=s.post("https://cloudresourcemanager.googleapis.com/v1/projects/"+p+":testIamPermissions",json={"permissions":wanted},timeout=30)
out={"project":p,"readOnly":True,"permissionsHttp":r.status_code,"allowed":[],"serviceStates":{}}
if r.ok:out["allowed"]=r.json().get("permissions",[])
for api in ["gmail.googleapis.com","iam.googleapis.com","identitytoolkit.googleapis.com"]:
 r=s.get("https://serviceusage.googleapis.com/v1/projects/"+p+"/services/"+api,timeout=30)
 v={"http":r.status_code}
 if r.ok:v["state"]=r.json().get("state")
 else:
  e=r.json().get("error",{})
  v["reasons"]=[d.get("reason") for d in e.get("details",[]) if isinstance(d,dict) and d.get("reason")]
 out["serviceStates"][api]=v
pathlib.Path("hotmart-access").mkdir(exist_ok=True)
pathlib.Path("hotmart-access/result.json").write_text(json.dumps(out,indent=2))
print(json.dumps(out,indent=2))
