"""Offline preparation only: consumes exact exported modules, never calls a service."""
import hashlib,json,sys
from pathlib import Path
original=Path(sys.argv[1]);destination=Path(sys.argv[2]);destination.mkdir(parents=True,exist_ok=True)
expected={'worker.js':'babf1ea3e2f687c5b38cc6ff3b43203deab70c42f9a50ad64e9788554fe2548c','apk-mail-gateway.mjs':'f80c382a95640eccd598783922db1dafd3c9b49321bfb218be0054526b227d1b','apk-auth-core.mjs':'fdcf2478e5a2cb9cdda48e6a0c92014ac41e44af8efc3764e4e96963e11473db'}
for name,digest in expected.items():
 data=(original/name).read_bytes()
 assert hashlib.sha256(data).hexdigest()==digest, 'Active module changed: '+name
 (destination/name).write_bytes(data)
main=(original/'worker.js').read_text()
marker='return createApkGateway({'
assert main.count(marker)==1
# Keep legacy findClients limit(2) exactly unchanged. Only v2 queries all matches.
lookup='findMailboxClients:async email=>{const snap=await db.collection("clients").where("email","==",email).get();return snap.docs.map(d=>d.id);},'
main=main.replace(marker,marker+lookup)
marker='  async hostSession(email,serial,code){return this.#gateway().hostSession(email,serial,code);}'
assert main.count(marker)==1
methods='  async mailbox(email){return this.#gateway().mailbox(email);}\n  async phoneHost(bearer){return this.#gateway().phoneHost(bearer);}\n  async sendMailboxCode(email,code,id){return this.#gateway().sendMailboxCode(email,code,id);}\n'
main=main.replace(marker,methods+marker)
(destination/'worker.js').write_text(main)
gateway=(Path(__file__).resolve().parent.parent/'auth/mail-gateway.mjs').read_text().replace("from './core.mjs'","from './apk-auth-core.mjs'")
(destination/'apk-mail-gateway.mjs').write_text(gateway)
assert (destination/'apk-auth-core.mjs').read_bytes()==(original/'apk-auth-core.mjs').read_bytes()
print(json.dumps({'mode':'OFFLINE_ONLY_NOT_DEPLOYED','expectedActiveVersion':'751cb1c9-02ec-463b-b97d-3f222e4019f5','changedModules':['worker.js: ApkMailGateway methods only','apk-mail-gateway.mjs: versioned mailbox/phone helpers'],'untouched':['HTTP Hotmart routes','legacy account lookup','license records','host token storage format','bindings and secrets'],'hashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in destination.glob('*.mjs')}}))
