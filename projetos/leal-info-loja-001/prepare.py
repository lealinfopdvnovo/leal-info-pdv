"""Compose the isolated Loja 001 Windows candidate from the pinned sources."""
from copy import deepcopy
from pathlib import Path
import os
import re
import sys
import xml.etree.ElementTree as ET

root = Path("candidate")
source = Path(__file__).resolve().parent

def change(path, old, new):
    file = root / path
    text = file.read_text(encoding="utf-8-sig")
    if text.count(old) != 1:
        raise ValueError(f"Unexpected baseline in {path}: {old!r}")
    file.write_text(text.replace(old, new, 1), encoding="utf-8")

project_path = root / "LealInfoPDV.csproj"
project = ET.parse(project_path)
profile_dir = root / "extensions/profiles/001"
profile = ET.parse(profile_dir / "Pet.csproj")
metadata = {item.get("Include"): item.get("Value") for item in profile.iter("AssemblyMetadata")}
assert metadata == {"PetIdentity": "001", "PetVersion": "1.3"}
properties = project.find("PropertyGroup")
ET.SubElement(properties, "DefineConstants").text = profile.findtext(".//DefineConstants")
components = ET.SubElement(project.getroot(), "ItemGroup")
for kind in ("Compile", "EmbeddedResource"):
    for item in profile.iter(kind):
        entry = deepcopy(item)
        entry.set("Include", os.path.normpath(os.path.join("extensions", "profiles", "001", item.get("Include"))))
        components.append(entry)
for key in ("PetIdentity", "PetVersion"):
    ET.SubElement(components, "AssemblyMetadata", Include=key, Value=metadata[key])
project.write(project_path, encoding="utf-8")

runtime = root / "PetRuntime.cs"
text = runtime.read_text(encoding="utf-8-sig")
start = text.index("    internal static void Initialize(string identity)")
end = text.index("    internal static void Load(", start)
text = text[:start] + """    internal static void Initialize(string identity)
    {
        if (!Loja001Edition.Accepts(identity))
            throw new InvalidDataException("Esta edição é exclusiva da Loja 001.");
        extension = new global::ProfileExtension();
        if (extension is IPetStartup startup) startup.Initialize();
        Application.Idle += Apply;
    }

""" + text[end:]
# Retain the old ABI for callers in compiled business modules, with no external load path.
start = text.index("    internal static void Load(")
end = text.index("    internal static void ReportReady()", start)
text = text[:start] + """    internal static void Load(string folder, string identity) =>
        throw new NotSupportedException("Esta edição não carrega extensões de atualização.");

""" + text[end:]
runtime.write_text(text, encoding="utf-8")
(root / "Loja001Edition.cs").write_bytes((source / "Loja001Edition.cs").read_bytes())

change("Program.cs",
       '            if(!argv.Contains("--update-transaction") && !argv.Contains("--manutencao")) PetFirstProvisioning.EnsurePresent();\n',
       "")
change("Program.cs", "            InitialMigrationCoordinator.BeforePetLoad();\n", "")

# Keep this installer in its own Windows data and program directories.
data_roots = re.compile(r'(?:System\.)?Environment\.GetFolderPath\(\s*(?:System\.)?Environment\.SpecialFolder\.(LocalApplicationData|ApplicationData|CommonApplicationData)\s*\)')
for file in root.rglob("*.cs"):
    parts = file.relative_to(root).parts
    if parts[0] in ("bin", "obj", "publish_setup", "qa", "tools", "realtime", "LIC-AI"):
        continue
    text = file.read_text(encoding="utf-8-sig")
    updated = data_roots.sub(lambda m: f'global::LealInfoPDV.Loja001Edition.IsolatedRoot(Environment.SpecialFolder.{m[1]})', text)
    if updated != text:
        file.write_text(updated, encoding="utf-8")

# The prototype must never consult the published updater or start a tray process.
for name in ("UpdateManager.cs", "ComponentUpdateCenter.cs", "UpdateNotifierHost.cs"):
    file = root / name
    text = file.read_text(encoding="utf-8-sig")
    text = re.sub(r'https://(?:raw\.githubusercontent\.com|github\.com)/lealinfopdvnovo/leal-info-pdv-updates',
                  'https://127.0.0.1:1/loja-001-qa', text)
    if name == "UpdateNotifierHost.cs":
        marker = "    internal static async Task EnsureStartedAsync()\n    {"
        assert text.count(marker) == 1
        text = text.replace(marker, marker + "\n        if (Loja001Edition.IsTrial) return;")
    file.write_text(text, encoding="utf-8")
# Prevent a real company-sync write while using a copied 001 license in this edition.
company = root / "CompanySync.cs"
text = company.read_text(encoding="utf-8-sig")
signature = "    internal static async Task RetryAsync()\n    {"
assert text.count(signature) == 1
company.write_text(text.replace(signature, signature + "\n        if (Loja001Edition.IsTrial) return;"), encoding="utf-8")
