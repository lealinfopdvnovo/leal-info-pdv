import os,sys,pathlib,hashlib
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
f=pathlib.Path(sys.argv[1]);raw=f.read_bytes()
p=serialization.load_pem_public_key(b"""-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAzBsvIouCpalQADuEAqez
fZ0Vn/QAqz9j2t7hrJjEWKyh1WlHFTlZR08Flc90tO+XHxkKaiVYCvZDlR8FkgAf
qAi8FPpUnmNw3WYN8mxj5vgBhzlwOQo1AItXm6g+w1oZYSncgeC1i87c05fYZNWc
jWuyHR8wtq2igNZf2sDZD2M7fNRqWC4iKOXTtnpSJrOXjqXgAUAVeD6N+2ypKdGR
fN4uwTs3FFEAEcOss01BmVVDDBKG+VWspZDJCPIqKLYKcHLsiMcBqrcTL4T6Tp1l
X0WrYkOLcaCopa1yyYLVsSgUGyNZ8P3/7zLdldnHoJOlLp3+0lhrkFm1YikuoNCo
Rg/f67a2Vqws6+b6JD63aOwVZivkq+4P5UKlt9a4oPxX09WWZcSaKEEtBzNma4Z6
P7th1p9z4WjC3QvLQmF/IrESEYulKwvFOvfc8zAX+ipaOSkNKiNuHTmgKUKusq01
iTp2ZlzmiHBJz6GJgCa2CQQzZOXrBzoDumJMS7Ol5YtTAgMBAAE=
-----END PUBLIC KEY-----""")
key=os.urandom(32);nonce=os.urandom(12)
wrapped=p.encrypt(key,padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))
out=pathlib.Path('encrypted-delivery');out.mkdir(exist_ok=True)
(out/'universal-next-qa-installer.enc').write_bytes(wrapped+nonce+AESGCM(key).encrypt(nonce,raw,None))
(out/'SHA256.txt').write_text(hashlib.sha256(raw).hexdigest()+'  '+f.name+'\n')
print('Encrypted installer only; clear EXE not uploaded.')
