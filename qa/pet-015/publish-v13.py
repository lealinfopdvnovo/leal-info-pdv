import json,os,re,hashlib,zipfile,subprocess,base64
from pathlib import Path
import google.auth
from google.auth.transport.requests import AuthorizedSession
folder=Path("qa-input")
codes=("015",)
expected={"015":"lealinfopdvnovo+qa015@gmail.com"}
creds,_=google.auth.default(scopes=["https://www.googleapis.com/auth/datastore"])
s=AuthorizedSession(creds)
root="https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/"
def get(path,missing=False):
 r=s.get(root+path,timeout=25)
 if missing and r.status_code==404:return None
 r.raise_for_status()
 return r.json()
def val(f,k,typ): return f.get(k,{}).get(typ)
# Nothing is written until the 015 active identity and exact prior catalog entry pass.
previous={}
for code in codes:
 d=get("clients/"+code);f=d["fields"]
 assert val(f,"active","booleanValue") is True, "Client not active: "+code
 assert (val(f,"email","stringValue") or "").strip().lower()==expected[code], "Client email mismatch: "+code
 activation=val(f,"publishedActivationId","stringValue")
 assert activation and re.fullmatch("[a-f0-9]{64}",activation), "Missing activation: "+code
 key=get("activationKeys/"+activation)["fields"]
 assert val(key,"enabled","booleanValue") is True,"Activation disabled: "+code
 signed=json.loads(val(key,"signedLicense","stringValue"))
 payload=json.loads(base64.b64decode(signed["Payload"]))
 assert str(payload["ClientCode"])==code and payload["Active"] is True
 assert payload["LicensedEmail"].strip().lower()==expected[code]
 assert payload["ServerSerial"]=="EMAIL1-"+activation
 assert payload["Plan"]=="plus" and payload["ActivationBinding"]=="email-serial-v1" and payload["DistributionProfile"]=="universal-v1"
 old=get("petProdHomologation/"+code)
 oldfields=old["fields"]
 oldmanifest=val(val(oldfields,"envelope","mapValue")["fields"],"manifest","mapValue")["fields"]
 assert val(oldfields,"suspended","booleanValue") is False
 assert val(oldmanifest,"clientCode","stringValue")==code and val(oldmanifest,"activationId","stringValue")==activation
 assert val(oldmanifest,"petVersion","stringValue")=="1.2"
 assert val(oldmanifest,"sha256","stringValue")=="db6a2d78217bdcf1ae8861f5e7b7981b148dde069471690e650eb0ff29c6f573"
 assert val(oldmanifest,"minCoreVersion","stringValue")==val(oldmanifest,"maxCoreVersion","stringValue")=="10.474"
 assert old.get("updateTime"),"Missing prior update time"
 previous[code]=old["updateTime"]
 package=folder/f"pet-{code}.zip"
 with zipfile.ZipFile(package) as z:
  assert sorted(z.namelist())==["Extensions/PET/Pet.dll","Extensions/PET/manifest.json"]
  m=json.loads(z.read("Extensions/PET/manifest.json"))
  assert (m["Identity"],m["TargetClientCode"],m["Version"],m["MinGlobalVersion"],m["MaxGlobalVersionExclusive"],m["ApiVersion"],m["Assembly"])==(code,code,"1.3","10.474","10.475",1,"Pet.dll")
  assert hashlib.sha256(z.read("Extensions/PET/Pet.dll")).hexdigest()==m["Sha256"]=="51ed1f165cb135e1026b604100acd12981a536b7edd294e27fc018bc021b3603"
 meta={"clientCode":code,"activationId":activation,"version":"1.3","coreVersion":"10.474","sha256":hashlib.sha256(package.read_bytes()).hexdigest()}
 (folder/f"pet-{code}-meta.json").write_text(json.dumps(meta))
 print("PASS active 015 licence and exact prior v1.2 catalog:",code)
# Sign exclusively the 015 package; key is only in protected environment.
for code in codes:
 subprocess.run(["node","qa/global-unificada/homologation/sign-015-v13.mjs",str(folder/f"pet-{code}.zip"),str(folder/f"pet-{code}-meta.json"),str(folder/f"pet-{code}-signed.json")],check=True)
# Publish immutable private package assets, only after the 015 license check passed.
repo="lealinfopdvnovo/leal-info-pdv-pets"
def gh(*a):
 return subprocess.check_output(["gh",*a],text=True).strip()
assert json.loads(gh("api","repos/"+repo))["private"] is True
tag="pet-homol-015-v1.3-"+os.environ["GITHUB_RUN_ID"]
gh("release","create",tag,"--repo",repo,"--prerelease","--latest=false","--title","PET 015 - 1.3",*[str(folder/f"pet-{code}.zip") for code in codes])
release=json.loads(gh("release","view",tag,"--repo",repo,"--json","assets,isDraft,isPrerelease"))
assert release["isPrerelease"] and not release["isDraft"]
assets={a["name"]:a["apiUrl"].split("/")[-1] for a in release["assets"]}
def field(v):
 if isinstance(v,bool):return {"booleanValue":v}
 if isinstance(v,int):return {"integerValue":str(v)}
 if isinstance(v,str):return {"stringValue":v}
 if isinstance(v,dict):return {"mapValue":{"fields":{k:field(x) for k,x in v.items()}}}
 raise TypeError(type(v))
writes=[]
for code in codes:
 env=json.loads((folder/f"pet-{code}-signed.json").read_text())
 asset=assets[f"pet-{code}.zip"];assert re.fullmatch("[1-9][0-9]*",asset)
 doc={"suspended":False,"envelope":env,"assetId":asset}
 writes.append({"update":{"name":"projects/novo-91da7436/databases/(default)/documents/petProdHomologation/"+code,"fields":{k:field(v) for k,v in doc.items()}},"updateMask":{"fieldPaths":["suspended","envelope","assetId"]},"currentDocument":{"updateTime":previous[code]}})
# Compare-and-swap only the existing 015 catalog entry; preserve other fields.
r=s.post(root.rstrip("/")+":commit",json={"writes":writes},timeout=25)
r.raise_for_status()
assert len(r.json()["writeResults"])==1
for code in codes:
 f=get("petProdHomologation/"+code)["fields"]
 assert val(f,"suspended","booleanValue") is False and val(f,"assetId","stringValue")==assets[f"pet-{code}.zip"]
 m=val(val(f,"envelope","mapValue")["fields"],"manifest","mapValue")["fields"]
 assert val(m,"clientCode","stringValue")==code and val(m,"petVersion","stringValue")=="1.3"
 assert val(m,"sha256","stringValue")=="79427e20cd2c7cce2644a7d0f3613ee0a349001b43e4bd0eac97804b166400e7"
 assert val(m,"minCoreVersion","stringValue")==val(m,"maxCoreVersion","stringValue")=="10.474"
 print("PASS catalog active:",code,"PET 1.3; core 10.474")
