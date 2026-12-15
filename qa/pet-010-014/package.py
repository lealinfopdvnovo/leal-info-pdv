from pathlib import Path
import hashlib,json,zipfile,sys
code=sys.argv[1]
assert code in ("010","014")
dll=Path(sys.argv[2]);dest=Path("delivery")/f"pet-{code}"
folder=dest/"Extensions/PET";folder.mkdir(parents=True,exist_ok=True)
data=dll.read_bytes();(folder/"Pet.dll").write_bytes(data)
m={"Identity":code,"TargetClientCode":code,"Version":"1.0","ApiVersion":1,"Assembly":"Pet.dll","Sha256":hashlib.sha256(data).hexdigest(),"MinGlobalVersion":"10.473","MaxGlobalVersionExclusive":"10.474"}
(folder/"manifest.json").write_text(json.dumps(m,indent=2),encoding="utf-8")
with zipfile.ZipFile(Path("delivery")/f"pet-{code}.zip","w",zipfile.ZIP_DEFLATED) as z:
 for name in ["Pet.dll","manifest.json"]:z.write(folder/name,"Extensions/PET/"+name)
print("PASS package",code,m["Version"],m["Sha256"])
