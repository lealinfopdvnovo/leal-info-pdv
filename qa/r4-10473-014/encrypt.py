import os,sys,pathlib,hashlib
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
f=pathlib.Path(sys.argv[1]);raw=f.read_bytes()
p=serialization.load_pem_public_key(b"""-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAllIlpmNFLFsLfuj4WBrV
dyER0FlLppOoTSuyXbzkA7Xv57z8ANuOFMn3LsOzwURw2XdjCFqSYJLsI/Hfql9A
I5vgujGNx11g/QStUY6kvtwN+cVC79Dgl3qZ8xSbPETyAhUkXTGrM/itdDy7wKJb
bUdc1OSqu1dvXUGBWlUIR2V32bJ549eQfIYnvdHMet0dhU8RvklBYVMNVJvy3GUR
lIzoMpktqnUo7Cu0PI7jmpXMJz/K5YYRL5vVYUkYzjQ9HGGxAxXJmej0WFld37EE
6cse+NGipaoOBlTeFLAmMEPVsqREsdoL6JeBLS+vnv/1UyxZxvrABWn4UG79XTTD
alGOCJ6LPb+r62M3mzJ+t4b3TPw9XjEASnDWDW/CqC/+6K1vdz3gXUWh7RFHtUWu
JndxnRd2HpH/abu4UPv/ny+NbtNJsvht6GHvYbMY02y9ZCw6heAmuApGPcLweCMP
d4USi3x/z+Ns9mmMEf4qU7zNtWaA4aMSll6dE9zkp8U5AgMBAAE=
-----END PUBLIC KEY-----""")
key=os.urandom(32);nonce=os.urandom(12)
wrapped=p.encrypt(key,padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))
out=pathlib.Path('encrypted-delivery');out.mkdir(exist_ok=True)
(out/'qa014-installer.enc').write_bytes(wrapped+nonce+AESGCM(key).encrypt(nonce,raw,None))
(out/'SHA256.txt').write_text(hashlib.sha256(raw).hexdigest()+'  '+f.name+'\n')
print('Encrypted installer only; clear EXE not uploaded.')
