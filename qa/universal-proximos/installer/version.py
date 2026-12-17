"""Set unique noncommercial QA version, not a production release."""
from pathlib import Path
import xml.etree.ElementTree as ET
root=Path("candidate")
p=root/"UpdateManager.cs"
s=p.read_text(encoding="utf-8-sig")
assert s.count('CurrentVersion="10.473"')==1
p.write_text(s.replace('CurrentVersion="10.473"','CurrentVersion="10.474"'),encoding="utf-8")
project=root/"LealInfoPDV.csproj";tree=ET.parse(project)
for key,val in [("Version","10.474.0.1"),("AssemblyVersion","10.474.0.0"),("FileVersion","10.474.0.1")]:
 elems=list(tree.iter(key));assert len(elems)==1;elems[0].text=val
tree.write(project,encoding="utf-8",xml_declaration=True)
print("QA 10.474.0.1; no commercial release or new licensing rules.")
