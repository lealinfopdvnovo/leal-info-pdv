"""Prepare source only, using the published Loja composition and tested R5/PET pieces."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = Path("candidate")
FIXES = Path("fixes")
R5 = Path("r5-source/qa/hotmart-phase2a/r5/prepare.py")
PILOT = Path("pilot/qa/hotmart-phase2b/dll-pilot")
CHECKOUTS = {
    "controller": "418f661d072658c82fde1876a5e90c9b4b04435b",
    "candidate": "98915ae5a9eb02825d77f74bb179e0ce27d65bd9",
    "recipe": "78c0d348d210f9c9b2672746e09bcddbf4ba4474",
    "backup-recipe": "e00766afb701c3c4f9a0f269d5e5ad53daf8c006",
    "fixes": "6b350f12bfc564e69c0fcb84157a43f0f1337725",
    "r5-source": "bf71477b4e3f2a37d08c4c568f0f24ea381d983c",
    "pilot": "1ffff749d0dd5b3322acc2137962d3b3d61bbe56",
}


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Unexpected baseline near {old!r}")
    return source.replace(old, new, 1)


def configure_worker():
    project = ET.parse(ROOT / "LealInfoPDV.csproj")
    resources = [element for element in project.iter("EmbeddedResource")
                 if element.get("LogicalName") == "PetTransactionalUpdateWorker"]
    if len(resources) != 1 or resources[0].get("Include") != "PetTransactionalUpdate.ps1":
        raise ValueError("Unexpected PET worker resource")
    worker = ROOT / resources[0].get("Include")
    source = worker.read_text(encoding="utf-8-sig")
    source = replace_once(source,
        " if($Identity -notin @('001','002','003')){throw 'Inactive or unregistered client: update refused'}",
        " if($Identity -cnotmatch '^[0-9]{3,9}$'){throw 'Invalid PET client identity'}")
    source = replace_once(source, "  if($m.Identity -ne $Identity -or", """  # Older signed PETs use Identity as the package target.
  $targetClientCode=if($m.PSObject.Properties['TargetClientCode']){$m.TargetClientCode}else{$m.Identity}
  if($targetClientCode -isnot [string] -or $targetClientCode -cne $Identity){throw 'PET target client mismatch'}
  if($m.Identity -ne $Identity -or""")
    assert "'001','002','003'" not in source
    worker.write_text(source, encoding="utf-8")
    print("PET worker SHA-256:", sha256(worker.read_bytes()).hexdigest())


def configure_company_sync():
    source = R5.read_text(encoding="utf-8-sig")
    source, setup_marker, _ = source.partition("# Keep the R4 product identity and paths.")
    if not setup_marker:
        raise ValueError("R5 setup boundary missing")
    source = replace_once(source,
        'patch("LealInfoPDV.csproj", "<FileVersion>10.469.0.9</FileVersion>",\n'
        '      f"<FileVersion>{version}</FileVersion>")\n', "")
    exec(compile(source, str(R5), "exec"), {"__file__": str(R5.resolve())})


def configure_toolbar():
    source = (PILOT / "prepare.py").read_text(encoding="utf-8-sig")
    _, start, rest = source.partition('marker = "        bar.BringToFront();"')
    hooks, end, _ = rest.partition('setup = Path(')
    if not start or not end:
        raise ValueError("Pilot toolbar boundaries missing")
    main = ROOT / "MainForm.cs"

    def replace(path, old, new):
        source = path.read_text(encoding="utf-8-sig")
        path.write_text(replace_once(source, old, new), encoding="utf-8")

    exec(compile(start + hooks, "pilot-toolbar-hooks", "exec"), {"main": main, "replace": replace})
    (ROOT / "PetToolbar.cs").write_bytes((PILOT / "PetToolbar.cs").read_bytes())


def main():
    for directory, expected in CHECKOUTS.items():
        actual = subprocess.check_output(["git", "-C", directory, "rev-parse", "HEAD"], text=True).strip()
        if actual != expected:
            raise ValueError(f"{directory}: expected {expected}, got {actual}")
        if subprocess.check_output(["git", "-C", directory, "status", "--porcelain"], text=True).strip():
            raise ValueError(f"{directory}: use a clean disposable checkout")

    # This tested recipe invokes the exact Loja publication controller first,
    # then layers the email/serial and first-access changes on that composition.
    subprocess.run([sys.executable, str(FIXES / "qa/email-license/prepare_email.py")], check=True)
    if 'CurrentVersion="10.469"' not in (ROOT / "UpdateManager.cs").read_text(encoding="utf-8-sig"):
        raise ValueError("Loja 10.469 composition was not reconstructed")
    configure_company_sync()
    configure_worker()
    configure_toolbar()
    if any((ROOT / filename).exists() for filename in ("QaIsolation.cs", "PetQaUi.cs", "PetQaPublic.pem")):
        raise ValueError("Unexpected QA-only source in the common composition")


if __name__ == "__main__":
    main()
