from pathlib import Path
import os,re,shutil
assert os.environ.get('GITHUB_ACTIONS')=='true'
out=Path(os.environ['RUNNER_TEMP'])/'qa-license-payload'
out.mkdir()
for name in ['LealInfoPDV.exe','LealInfoPDV.dll','LealInfoPDV.deps.json']:
 shutil.copyfile(Path('candidate-publish')/name,out/name)
source=Path('candidate/Network/SellerPublicKey.cs').read_text()
old=re.search(r'-----BEGIN PUBLIC KEY-----.*?-----END PUBLIC KEY-----',source,re.S)[0]
new=Path(os.environ['RUNNER_TEMP'],'fixture-public.pem').read_text().strip()
p=out/'LealInfoPDV.dll';b=p.read_bytes();count=0
for value in [old.replace('\r\n','\n'),old.replace('\r\n','\n').replace('\n','\r\n')]:
 raw=value.encode('utf-16le')
 if raw in b:
  replacement=new+' '*(len(value)-len(new))
  assert len(replacement)==len(value)
  count+=b.count(raw);b=b.replace(raw,replacement.encode('utf-16le'))
assert count>=1,'Public key literal not found in isolated test copy'
p.write_bytes(b)
assert Path('candidate-publish/LealInfoPDV.dll').read_bytes()!=b
print('PASS: somente copia QA temporaria usa chave publica de teste; instalador de entrega mantem a chave original.')
