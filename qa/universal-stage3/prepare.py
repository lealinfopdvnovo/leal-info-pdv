"""Package preparation only; operational tree and feeds are never changed."""
from pathlib import Path
import re,json,hashlib,xml.etree.ElementTree as ET
root=Path('candidate')
project=root/'LealInfoPDV.csproj'
tree=ET.parse(project); removed=[]
for parent in tree.iter():
 for e in list(parent):
  value=' '.join(e.attrib.values())
  if e.tag=='EmbeddedResource' and re.search(r'Loja|Casa|Gemini|PreservedPresentation|PET\.',value,re.I):
   removed.append(dict(e.attrib));parent.remove(e)
tree.write(project,encoding='utf-8',xml_declaration=True)
# This artifact is explicitly a QA setup, isolated even when run on a developer PC.
pattern=re.compile(r'(?:System\.)?Environment\.GetFolderPath\(\s*(?:System\.)?Environment\.SpecialFolder\.(LocalApplicationData|ApplicationData|CommonApplicationData)\s*\)')
changed=[]
for p in root.rglob('*.cs'):
 if any(v in p.parts for v in ['bin','obj','qa','tools','realtime','extensions']):continue
 s=p.read_text(encoding='utf-8-sig');old=s
 s=pattern.sub(lambda m:'global::LealInfoPDV.QaIsolation.'+{'LocalApplicationData':'LocalRoot','ApplicationData':'RoamingRoot','CommonApplicationData':'CommonRoot'}[m[1]],s)
 s=s.replace('https://raw.githubusercontent.com/lealinfopdvnovo/leal-info-pdv-updates/main/','https://127.0.0.1:1/QA37-PRODUCTION-BLOCKED/')
 if p.name=='UpdateNotifierHost.cs':
  for marker in ['    internal static async Task EnsureStartedAsync()\n    {','    internal static void RegisterStartup(Installation installation, string? qaRegistry = null)\n    {']:
   assert s.count(marker)==1,marker
   s=s.replace(marker,marker+'\n        if(QaIsolation.Isolated)return;')
 if p.name=='Program.cs':
  marker='    static void Main()\n    {';assert s.count(marker)==1
  s=s.replace(marker,marker+'\n        QaIsolation.Initialize();\n        if(Environment.GetCommandLineArgs().Contains("--qa-check-isolation")){QaIsolation.Diagnostic();return;}')
 if s!=old:p.write_text(s,encoding='utf-8');changed.append(str(p.relative_to(root)))
qa=Path('controller/qa/etapa4-setup/QaIsolation.cs.source').read_text(encoding='utf-8-sig')
qa=qa.replace('ANGRA-ETAPA4-20261114','UNIVERSAL37-STAGE3').replace('LEAL INFO PDV - TESTE ANGRA ETAPA4 CORRIGIDO','LEAL INFO PDV - HOMOLOGACAO 37').replace('TESTE ANGRA ETAPA4','HOMOLOGACAO 37').replace('QA ANGRA ETAPA4','QA UNIVERSAL 37')
(root/'QaIsolation.cs').write_text(qa,encoding='utf-8')
assert 'Database.cs' in changed and 'PetFirstProvisioning.cs' in changed
assert 'RECUPERAR BACKUP' in (root/'FirstAccessSetup.cs').read_text(encoding='utf-8-sig')
Path('evidence').mkdir(exist_ok=True)
Path('evidence/universal-source.json').write_text(json.dumps(dict(CustomerResourcesRemoved=removed,IsolatedFiles=changed,FirstAccessReused=True,ProductionModified=False,CommercialReady=False),indent=2))
print('PASS clean universal QA core; customer presentation resources removed; production routes disabled')
