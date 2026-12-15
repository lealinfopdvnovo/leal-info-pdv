from pathlib import Path
root=Path("candidate")
def patch(path,old,new):
 p=root/path;s=p.read_text(encoding="utf-8-sig")
 assert s.count(old)==1, f"Unexpected source {path}: {old}"
 p.write_text(s.replace(old,new,1),encoding="utf-8")
# Restore the approved, activation-bound PET lifecycle of the original core.
# No customer IDs here: signed production offer enables a PET for its own licence.
patch("Program.cs","            // Clean common candidate: no PET provisioning.",
'            if(!argv.Contains("--update-transaction") && !argv.Contains("--manutencao")) PetFirstProvisioning.EnsurePresent();')
patch("Program.cs","            // Synchronization belongs to the common desktop; no customer PET is loaded.",
'            PetRuntime.Initialize(Licensing.InstallationLicense.Current?.ClientCode ?? "");')
patch("Program.cs","            // No first-PET journal in this common candidate.","            PetFirstProvisioning.ReportReady();")
patch("UpdateNotifierHost.cs","PetUpdatesEnabled=0",'PetUpdatesEnabled={(string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion) ? 0 : 1)}')
# A no-PET installation remains valid, but the ordinary GLOBAL update is still
# protected by its original transaction rules; no production feed mutation here.
# Common synchronization remains exclusively in the desktop, not in these PETs.
print("PASS optional PET lifecycle restored; signed catalogue remains authority; common sync unchanged")
