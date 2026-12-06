from pathlib import Path
import json,hashlib
root=Path('universal-payload')
assert (root/'LealInfoPDV.exe').is_file()
assert not (root/'Extensions').exists(),'Universal must contain no customer PET'
for p in root.rglob('*'):
 if not p.is_file():continue
 assert p.suffix.lower() not in {'.db','.license','.key','.protected','.identity','.pfx','.pem'},str(p)
 assert not any(w in p.name.lower() for w in ['network.config','sellerprivate','service-account','activation-private']),str(p)
(root/'.qa-test-only').write_text('HOMOLOGACAO 37 - NAO DISTRIBUIR COMERCIALMENTE')
hashes={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
Path('evidence/payload-hashes.json').write_text(json.dumps(hashes,indent=2))
print('PASS universal payload: no PET, licence, database, signing key or customer configuration')
