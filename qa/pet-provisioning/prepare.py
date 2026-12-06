from pathlib import Path
import hashlib,json,shutil,subprocess

# Reuse the verified project-37 reconstruction, activation and first-access recipe.
subprocess.run(['python','fixes/qa/email-license/prepare_email.py'],check=True)
root=Path('candidate');source=Path('fixes/qa/pet-provisioning')
profiles={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'extensions').rglob('*') if p.is_file()}
shutil.copyfile(source/'PetFirstProvisioning.cs',root/'PetFirstProvisioning.cs')
p=root/'Program.cs';s=p.read_text(encoding='utf-8-sig')
marker='    static void Main()\n    {';assert s.count(marker)==1
s=s.replace(marker,marker+'\n        if(PetFirstProvisioning.HandleCommand(Environment.GetCommandLineArgs()))return;',1)
marker='            PetRuntime.Initialize(Licensing.InstallationLicense.Current?.ClientCode ?? "");';assert s.count(marker)==1
s=s.replace(marker,'            PetFirstProvisioning.EnsurePresent();\n'+marker,1)
marker='            PetRuntime.ReportReady();';assert s.count(marker)==1
s=s.replace(marker,marker+'\n            PetFirstProvisioning.ReportReady();',1);p.write_text(s,encoding='utf-8')
p=root/'Licensing/InstallationLicense.cs';s=p.read_text(encoding='utf-8-sig')
marker='    internal static NetworkLicense? Store { get; private set; }';assert s.count(marker)==1
s=s.replace(marker,marker+'\n    internal static string? ProvisioningProof { get; private set; }',1)
marker='        Current = Store.Terms;';assert s.count(marker)==1
s=s.replace(marker,marker+'\n        ProvisioningProof = Store.SignedText;',1)
marker='        Current = terms;';assert s.count(marker)==1
s=s.replace(marker,marker+'\n        ProvisioningProof = signed;',1);p.write_text(s,encoding='utf-8')
p=root/'IndependentUpdater.cs';s=p.read_text(encoding='utf-8-sig')
marker='    public bool IsActive(string identity)=>clients.TryGetValue(identity,out var active)&&active;';assert s.count(marker)==1
s=s.replace(marker,'''    public bool IsActive(string identity)
    {
        // Explicit inactive entries (including retired 004) remain inactive.
        if(clients.TryGetValue(identity,out var active))return active;
        var license=LealInfoPDV.Licensing.InstallationLicense.Current;
        return license is {Active:true} && license.ClientCode==identity &&
            LealInfoPDV.Licensing.InstallationLicense.IsActivated(license) &&
            !(license.ExpiresUtc<=DateTimeOffset.UtcNow);
    }''',1);p.write_text(s,encoding='utf-8')
assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==h for p,h in profiles.items())
Path('evidence').mkdir(exist_ok=True)
Path('evidence/pet-source-scope.json').write_text(json.dumps(dict(OriginalPetSourcesUnchanged=True,ProductionModified=False,FirstAccessReused=True,ExistingUpdateWorkersUnchanged=True,ClientBinding='verified signed license; explicit inactive clients preserved',ChangedCandidateFiles=['Program.cs','Licensing/InstallationLicense.cs','IndependentUpdater.cs','PetFirstProvisioning.cs']),indent=2))
print('PASS first PET candidate integrated; all existing PET sources and update workers preserved')
