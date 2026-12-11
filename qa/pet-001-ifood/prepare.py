"""Add a Loja-only shortcut after composing the approved 10.470 reference."""
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET

profiles = Path("candidate/extensions/profiles")
project = profiles / "001/Pet.csproj"
tree = ET.parse(project)
meta = {item.get("Include"): item for item in tree.iter("AssemblyMetadata")}
assert meta["PetIdentity"].get("Value") == "001"
assert meta["PetVersion"].get("Value") == "1.3"
meta["PetVersion"].set("Value", "1.4")
version = tree.find(".//Version")
assert version is not None
version.text = "1.4.0"
tree.write(project, encoding="utf-8")

profile = profiles / "Profile.cs"
source = profile.read_text(encoding="utf-8-sig")
anchor = "   main.PetShortcutOverflow=true;"
assert source.count(anchor) == 1
profile.write_text(source.replace(anchor, anchor + "\n   LojaIfoodShortcut.Add(main);", 1), encoding="utf-8")
shutil.copyfile(Path(__file__).with_name("LojaIfoodShortcut.cs"), profiles / "001/LojaIfoodShortcut.cs")
