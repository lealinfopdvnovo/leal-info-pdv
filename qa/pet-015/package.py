from pathlib import Path
import hashlib,json,zipfile,sys
dll=Path(sys.argv[1]);folder=Path("delivery/pet-015/Extensions/PET");folder.mkdir(parents=True,exist_ok=True)
data=dll.read_bytes();(folder/"Pet.dll").write_bytes(data)
m={"Identity":"015","TargetClientCode":"015","Version":"1.4","ApiVersion":1,"Assembly":"Pet.dll","Sha256":hashlib.sha256(data).hexdigest(),"MinGlobalVersion":"10.474","MaxGlobalVersionExclusive":"10.475"}
(folder/"manifest.json").write_text(json.dumps(m,indent=2),encoding="utf-8")
with zipfile.ZipFile("delivery/pet-015.zip","w",zipfile.ZIP_DEFLATED) as z:
 for name in ["Pet.dll","manifest.json"]:z.write(folder/name,"Extensions/PET/"+name)
print("PET 015 QA only",hashlib.sha256(Path("delivery/pet-015.zip").read_bytes()).hexdigest())
