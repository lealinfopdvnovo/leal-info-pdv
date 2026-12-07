"""Publish only the already-approved universal R3 installer.
Checks the exact original ZIP and EXE; never rebuilds, replaces a client feed,
changes latest, overwrites a release asset or uploads credentials.
"""
import os,json,hashlib,zipfile,io,pathlib,requests
repo=os.environ["GITHUB_REPOSITORY"];assert repo=="lealinfopdvnovo/leal-info-pdv"
assert os.environ["GITHUB_REF"]=="refs/heads/qa/licenca-email-serial-37-20261205"
api="https://api.github.com/repos/"+repo
s=requests.Session();s.headers.update({"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
def get(path):
 r=s.get(api+path,timeout=30);r.raise_for_status();return r.json()
def latest():
 r=s.get(api+"/releases/latest",timeout=30)
 if r.status_code==404:return None
 r.raise_for_status();return r.json()["id"]
before=latest()
run=get("/actions/runs/47679960461");assert run["conclusion"]=="success"
assert run["head_sha"]=="adce2ab03d27fdca9ab8e5ad2ca5aa9e07a02083"
r=s.get(api+"/actions/artifacts/15999284699/zip",allow_redirects=False,timeout=30)
assert r.status_code==302
blob=requests.get(r.headers["Location"],timeout=120);blob.raise_for_status();payload=blob.content
zipsha=hashlib.sha256(payload).hexdigest()
assert zipsha=="f5143eee88476ad1359b811f3aa9c80ee579edbe238917167e0f734612356043"
with zipfile.ZipFile(io.BytesIO(payload)) as z:
 names=[x for x in z.namelist() if not x.endswith("/")]
 assert names==["Leal_Info_PDV_Setup_Universal_R3.exe"]
 assert hashlib.sha256(z.read(names[0])).hexdigest()=="cd78169e013a45a31963c9b465b9e094405822360c3b0d8008a14eb74c6f253c"
tag="hotmart-universal-r3";name="Leal_Info_PDV_Setup_Universal_R3.zip"
r=s.get(api+"/releases/tags/"+tag,timeout=30)
if r.status_code==404:
 r=s.post(api+"/releases",json={"tag_name":tag,"target_commitish":run["head_sha"],"name":"LEAL INFO PDV — Instalador universal R3","body":"Distribuição do instalador universal R3 já validado em Windows e pelo proprietário. Ativação por e-mail e serial. Após ativar, escolha NOVO CADASTRO ou RECUPERAR BACKUP. Este pacote não altera os feeds GLOBAL/PET nem substitui a versão mais recente do repositório.","draft":True,"prerelease":True,"make_latest":"false"},timeout=30)
r.raise_for_status();release=r.json()
assert release["tag_name"]==tag and release["prerelease"] is True
assets=get("/releases/"+str(release["id"])+"/assets")
matches=[x for x in assets if x["name"]==name]
if matches:
 assert len(matches)==1;asset=matches[0]
 assert asset.get("digest")=="sha256:"+zipsha
else:
 assert release["draft"] is True
 url=release["upload_url"].split("{")[0]
 upload=s.post(url,params={"name":name},data=payload,headers={"Content-Type":"application/zip"},timeout=180)
 upload.raise_for_status();asset=upload.json()
 assert asset.get("digest")=="sha256:"+zipsha
assert asset["state"]=="uploaded"
if release["draft"]:
 r=s.patch(api+"/releases/"+str(release["id"]),json={"draft":False,"prerelease":True,"make_latest":"false"},timeout=30)
 r.raise_for_status();release=r.json()
assert latest()==before
# Publishing replaces the draft's untagged asset URL: reload canonical metadata.
asset=next(x for x in get("/releases/"+str(release["id"])+"/assets") if x["name"]==name)
assert asset["browser_download_url"]=="https://github.com/"+repo+"/releases/download/"+tag+"/"+name
download=requests.get(asset["browser_download_url"],timeout=120)
download.raise_for_status()
assert hashlib.sha256(download.content).hexdigest()==zipsha
report={"release":release["html_url"],"downloadUrl":asset["browser_download_url"],"sha256":zipsha,"assetId":asset["id"],"latestPreserved":True,"sourceRun":47679960461,"rebuilt":False}
pathlib.Path("hotmart-distribution").mkdir(exist_ok=True);pathlib.Path("hotmart-distribution/result.json").write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
