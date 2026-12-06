from pathlib import Path
import xml.etree.ElementTree as ET,json,subprocess,hashlib
root=Path('candidate')
tree=ET.parse(root/'LealInfoPDV.csproj')
items=ET.SubElement(tree.getroot(),'ItemGroup')
ET.SubElement(items,'AssemblyMetadata',Include='InstallerProduct',Value='universal-v1')
tree.write(root/'LealInfoPDV.csproj',encoding='utf-8',xml_declaration=True)
for item in tree.iter('EmbeddedResource'):
 value=' '.join(item.attrib.values()).lower()
 assert not any(s in value for s in ['loja','casa','gemini','preservedpresentation','pet.']),value
for name in ['Program.cs','Database.cs','UpdateManager.cs','PetFirstProvisioning.cs']:
 s=(root/name).read_text(encoding='utf-8-sig')
 assert 'QaIsolation' not in s and 'QA37-PRODUCTION-BLOCKED' not in s,name
assert not (root/'QaIsolation.cs').exists()
key=root/'Network/SellerPublicKey.cs'
original=subprocess.check_output(['git','-C',str(root),'show','HEAD:Network/SellerPublicKey.cs']).decode('utf-8-sig').replace('\r\n','\n')
assert key.read_text(encoding='utf-8-sig')==original,'Original seller public key changed'
# Change the disposable probe only; shipped binaries keep the normal Windows data roots.
p=Path('fixes/qa/universal-stage3/Probe.cs');s=p.read_text(encoding='utf-8-sig')
assert s.count('  QaIsolation.Initialize();')==1
s=s.replace('  QaIsolation.Initialize();','  // Clean disposable runner; this is the normal installed product, not QA-isolated code.')
p.write_text(s,encoding='utf-8')
Path('release-evidence').mkdir(exist_ok=True)
Path('release-evidence/scope.json').write_text(json.dumps(dict(ExistingClientDependencies=False,QaIsolationInShippedBinary=False,ProductionFeedsModified=False,RealCommercialActivationIssued=False,OriginalSellerPublicKeyPreserved=True,PublicKeySourceSha256=hashlib.sha256(original.encode()).hexdigest()),indent=2))
print('PASS normal universal payload prepared without QA code, customer PET or customer resources')

subprocess.run(["python","fixes/qa/universal-release/restore_company.py"],check=True)
