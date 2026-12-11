"""Prepare the exact two-file package for the private PET homologation catalog."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

parser = argparse.ArgumentParser()
parser.add_argument("--client", choices=("001", "006", "007"), required=True)
parser.add_argument("--version", required=True)
parser.add_argument("--core", required=True)
parser.add_argument("--dll", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
if not re.fullmatch(r"1\.[0-9]+(?:\.[0-9]+)*", args.version):
    parser.error("Versão PET inválida")
match = re.fullmatch(r"10\.([0-9]{3,4})", args.core)
if not match or int(match[1]) <= 469:
    parser.error("Use a versão da GLOBAL unificada acima de 10.469")
dll = args.dll.read_bytes()
if not dll.startswith(b"MZ") or not 0 < len(dll) <= 99 * 1024 * 1024:
    parser.error("DLL Windows inválida")
manifest = dict(Identity=args.client, TargetClientCode=args.client, Version=args.version,
                ApiVersion=1, Assembly="Pet.dll", Sha256=hashlib.sha256(dll).hexdigest(),
                MinGlobalVersion=args.core, MaxGlobalVersionExclusive=f"10.{int(match[1])+1}")
with ZipFile(args.output, "x") as archive:
    for name, data in (("Pet.dll", dll), ("manifest.json", json.dumps(manifest,sort_keys=True).encode())):
        entry = ZipInfo("Extensions/PET/" + name,(2026,12,10,0,0,0))
        archive.writestr(entry,data,compress_type=ZIP_DEFLATED)
print(hashlib.sha256(args.output.read_bytes()).hexdigest())
