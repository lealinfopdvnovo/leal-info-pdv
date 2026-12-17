import json,os,re,hashlib,zipfile,subprocess,base64
from pathlib import Path
import google.auth
from google.auth.transport.requests import AuthorizedSession
folder=Path("qa-input")
codes=("014",)
expected={"014":"lealinfopdvnovo2@gmail.com"}
creds,_=google.auth.default(scopes=["https://www.googleapis.com/auth/datastore"])
s=AuthorizedSession(creds)
root="https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/"
def get(path,missing=False):
 r=s.get(root+path,timeout=25)
 if missing and r.status_code==404:return None
 r.raise_for_status()
 return r.json()
def val(f,k,typ): return f.get(k,{}).get(typ)
# Nothing is written until 014 identity and active v1.7 catalog pass.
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
 old=get("petProdHomologation/"+code)
 oldf=old["fields"]
 assert val(oldf,"suspended","booleanValue") is False
 oldenv=val(oldf,"envelope","mapValue")["fields"]
 oldm=val(oldenv,"manifest","mapValue")["fields"]
 assert val(oldm,"clientCode","stringValue")==code
 assert val(oldm,"activationId","stringValue")==activation
 assert val(oldm,"petVersion","stringValue")=="1.7"
 assert val(oldm,"minCoreVersion","stringValue")==val(oldm,"maxCoreVersion","stringValue")=="10.473"
 assert val(oldm,"schemaVersion","integerValue")=="2" and val(oldm,"petApiVersion","integerValue")=="1"
 assert val(oldm,"sha256","stringValue")=="86ac7d61166cf74273a13da2e1c9285d20138fbebb7348a27402d6134e60026e", "Current 1.7 package mismatch"
 assert val(oldenv,"signature","stringValue")
 previous[code]=old
 package=folder/f"pet-{code}.zip"
 with zipfile.ZipFile(package) as z:
  assert sorted(z.namelist())==["Extensions/PET/Pet.dll","Extensions/PET/manifest.json"]
  m=json.loads(z.read("Extensions/PET/manifest.json"))
  assert (m["Identity"],m["TargetClientCode"],m["Version"],m["MinGlobalVersion"],m["MaxGlobalVersionExclusive"],m["ApiVersion"],m["Assembly"])==(code,code,"1.8","10.473","10.474",1,"Pet.dll")
  assert hashlib.sha256(z.read("Extensions/PET/Pet.dll")).hexdigest()==m["Sha256"]
 meta={"clientCode":code,"activationId":activation,"version":"1.8","coreVersion":"10.473","sha256":hashlib.sha256(package.read_bytes()).hexdigest()}
 (folder/f"pet-{code}-meta.json").write_text(json.dumps(meta))
 print("PASS active licence and active 1.7 catalog entry:",code)
# Sign exclusively the 014 package; key is only in protected environment.
for code in codes:
 subprocess.run(["node","qa/global-unificada/homologation/sign-010-014.mjs",str(folder/f"pet-{code}.zip"),str(folder/f"pet-{code}-meta.json"),str(folder/f"pet-{code}-signed.json")],check=True)
# Publish immutable private package assets, only after the 014 license check passed.
repo="lealinfopdvnovo/leal-info-pdv-pets"
def gh(*a):
 return subprocess.check_output(["gh",*a],text=True).strip()
assert json.loads(gh("api","repos/"+repo))["private"] is True
tag="pet-homol-014-v1.8-"+os.environ["GITHUB_RUN_ID"]
gh("release","create",tag,"--repo",repo,"--prerelease","--latest=false","--title","PET 014 - 1.8",*[str(folder/f"pet-{code}.zip") for code in codes])
release=json.loads(gh("release","view",tag,"--repo",repo,"--json","assets,isDraft,isPrerelease"))
assert release["isPrerelease"] and not release["isDraft"]
assets={a["name"]:a["apiUrl"].split("/")[-1] for a in release["assets"]}
assert set(assets)=={"pet-014.zip"}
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
 doc={"envelope":env,"assetId":asset}
 writes.append({"update":{"name":"projects/novo-91da7436/databases/(default)/documents/petProdHomologation/"+code,"fields":{k:field(v) for k,v in doc.items()}},"updateMask":{"fieldPaths":["envelope","assetId"]},"currentDocument":{"updateTime":previous[code]["updateTime"]}})
# Atomic compare-and-swap: change only 014 envelope and assetId.
r=s.post(root.rstrip("/")+":commit",json={"writes":writes},timeout=25)
r.raise_for_status()
assert len(r.json()["writeResults"])==1
for code in codes:
 f=get("petProdHomologation/"+code)["fields"]
 assert val(f,"suspended","booleanValue") is False and val(f,"assetId","stringValue")==assets[f"pet-{code}.zip"]
 m=val(val(f,"envelope","mapValue")["fields"],"manifest","mapValue")["fields"]
 assert val(m,"petVersion","stringValue")=="1.8"
 assert val(m,"clientCode","stringValue")==code
 assert val(m,"sha256","stringValue")==hashlib.sha256((folder/f"pet-{code}.zip").read_bytes()).hexdigest()
 print("PASS catalog active:",code,"PET 1.8; core 10.473")
