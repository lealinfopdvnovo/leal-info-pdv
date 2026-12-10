from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import argparse
import json

p=argparse.ArgumentParser()
p.add_argument("dll",type=Path)
p.add_argument("version",choices=("1.0","1.3","1.4"))
p.add_argument("output",type=Path)
args=p.parse_args()
dll=args.dll.read_bytes()
manifest=dict(Identity="007",TargetClientCode="007",Version=args.version,ApiVersion=1,Assembly="Pet.dll",
              Sha256=sha256(dll).hexdigest(),MinGlobalVersion="10.469",MaxGlobalVersionExclusive="10.470")
files={"Pet.dll":dll,"manifest.json":json.dumps(manifest,sort_keys=True).encode()}
if args.output.suffix == ".zip":
    with ZipFile(args.output,"x") as archive:
        for name,data in files.items():
            info=ZipInfo("Extensions/PET/"+name,(2026,12,10,0,0,0))
            archive.writestr(info,data,ZIP_DEFLATED)
else:
    args.output.mkdir(parents=True,exist_ok=False)
    for name,data in files.items():
        (args.output/name).write_bytes(data)
