from pathlib import Path
import json,hashlib
root=Path('release-payload')
assert not (root/'Extensions').exists()
assert not (root/'.qa-test-only').exists()
(root/'universal.profile').write_text('universal-v1')
for p in root.rglob('*'):
 if not p.is_file():continue
 assert p.suffix.lower() not in {'.db','.license','.key','.protected','.identity','.pfx','.pem'},str(p)
 assert not any(s in p.name.lower() for s in ['network.config','sellerprivate','service-account','activation-private']),str(p)
hashes={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
Path('release-evidence/payload-hashes.json').write_text(json.dumps(hashes,indent=2))
print('PASS normal installer has no client database, licence, secret or personalization')
