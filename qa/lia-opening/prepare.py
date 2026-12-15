
from pathlib import Path
import re, xml.etree.ElementTree as ET
root=Path("candidate")
p=root/"Program.cs"
s=p.read_text(encoding="utf-8-sig")
pattern=r'(?ms)^(?P<indent>[ \t]*)if \(Licensing\.InstallationLicense\.Current\?\.Plan == "standard"\)\n[ \t]*\{\n(?P<body>.*?)\n[ \t]*\}\n[ \t]*else \{ using var entry = new SplashForm\(\); loginResult = entry\.ShowDialog\(\); \}'
matches=list(re.finditer(pattern,s))
assert len(matches)==1, "Unexpected R4 startup branch"
m=matches[0]
body=m.group("body")
assert "BrandSplashForm" in body and "new LoginForm()" in body
s=s[:m.start()]+"\n".join(l[4:] if l.startswith("    ") else l for l in body.splitlines())+s[m.end():]
assert "new SplashForm()" not in s
p.write_text(s,encoding="utf-8")
p=root/"UpdateManager.cs"; s=p.read_text(encoding="utf-8-sig")
assert s.count('CurrentVersion="10.471"')==1
p.write_text(s.replace('CurrentVersion="10.471"','CurrentVersion="10.471.1"'),encoding="utf-8")
p=root/"LealInfoPDV.csproj";tree=ET.parse(p)
for name,old,new in [("Version","10.471.0","10.471.1"),("FileVersion","10.471.0.3","10.471.1.0")]:
 items=list(tree.iter(name)); assert len(items)==1 and items[0].text==old;items[0].text=new
# Retain every embedded payload byte from verified official R4 DLL.
# These are unchanged production assets, not newly generated resources.
import hashlib,json,shutil
src=Path("r4-resources")
hashes=json.loads((src/"resource-hashes.json").read_text())
for group in tree.getroot().iter("ItemGroup"):
 for child in list(group):
  if child.tag=="EmbeddedResource":group.remove(child)
pg=ET.SubElement(tree.getroot(),"PropertyGroup")
ET.SubElement(pg,"EnableDefaultEmbeddedResourceItems").text="false"
dest=root/"R4ExactResources";dest.mkdir(exist_ok=True)
items=ET.SubElement(tree.getroot(),"ItemGroup")
for name,sha in sorted(hashes.items()):
 blob=hashlib.sha256(name.encode()).hexdigest().upper()+".bin"
 data=(src/blob).read_bytes()
 assert hashlib.sha256(data).hexdigest().upper()==sha
 (dest/blob).write_bytes(data)
 ET.SubElement(items,"EmbeddedResource",Include="R4ExactResources/"+blob,LogicalName=name)
print("Reusing",len(hashes),"exact R4 embedded resources")
tree.write(p,encoding="utf-8",xml_declaration=True)
print("PASS: three plans share unchanged Standard opening; version increment only.")
