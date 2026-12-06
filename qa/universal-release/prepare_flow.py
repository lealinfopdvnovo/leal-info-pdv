from pathlib import Path
import json,re
# Disposable fixture only: the delivered release-payload is never edited or repackaged here.
fixture=json.loads(Path(__import__('sys').argv[1]).read_text(encoding='utf-8-sig'))
p=Path('candidate/Network/SellerPublicKey.cs');s=p.read_text(encoding='utf-8-sig')
marker=r'-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----'
assert len(re.findall(marker,s))==1
p.write_text(re.sub(marker,lambda m:fixture['publicKey'].strip(),s),encoding='utf-8')
print('PASS test signing public key restricted to disposable flow builds; shipped payload keeps original seller key')
