import hashlib,sys,json
from pathlib import Path
old=Path(sys.argv[1]);new=Path(sys.argv[2]);new.mkdir(parents=True,exist_ok=True)
expected={'worker.js':'e8b28fb9063058b1aca8646cb1da50fe6fef2006dbf69ad7f5580b03681d0721','apk-mail-gateway.mjs':'9a5dadbfcf09b1262d829aa915cd76f1b3d534407e7754c1d30f0d3fffdf8094','apk-auth-core.mjs':'fdcf2478e5a2cb9cdda48e6a0c92014ac41e44af8efc3764e4e96963e11473db'}
for name,digest in expected.items():
 data=(old/name).read_bytes();assert hashlib.sha256(data).hexdigest()==digest
 (new/name).write_bytes(data)
p=new/'apk-mail-gateway.mjs';s=p.read_text();a="idempotencyKey:'leal-mailbox-'+id";assert s.count(a)==1;s=s.replace(a,"idempotencyKey:'leal-license-'+id");p.write_text(s)
assert (new/'worker.js').read_bytes()==(old/'worker.js').read_bytes()
print('Only new mailbox message identifier adapted to existing Gmail sender contract; sender, routes and licenses unchanged')
