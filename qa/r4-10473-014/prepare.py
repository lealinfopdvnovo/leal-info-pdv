"""Isolated universal desktop candidate. Run after the pinned d18 composition."""
from pathlib import Path
import shutil,xml.etree.ElementTree as ET
HERE=Path(__file__).resolve().parent.parent/'clean10471'
QA=Path(__file__).resolve().parent
ROOT=Path('candidate')
def patch(path,old,new):
 p=ROOT/path;s=p.read_text(encoding='utf-8-sig')
 if s.count(old)!=1:raise ValueError('Baseline mismatch '+path+': '+old[:100])
 p.write_text(s.replace(old,new,1),encoding='utf-8')

# New candidate installation and data folder; old installations are not modified.
p=ROOT/'Database.cs';s=p.read_text(encoding='utf-8-sig')
if '"LealInfoPDV"' not in s:raise ValueError('Original AppFolder not found')
s=s.replace('"LealInfoPDV"','"LealInfoPDV-10471-Teste"')
p.write_text(s,encoding='utf-8')
# Restore the 10.470 signed PET lifecycle. The installer remains customer-neutral.
for marker in (
 'PetFirstProvisioning.EnsurePresent();',
 'PetRuntime.Initialize(Licensing.InstallationLicense.Current?.ClientCode ?? "");',
 'PetFirstProvisioning.ReportReady();',
):
 assert marker in (ROOT/'Program.cs').read_text(encoding='utf-8-sig'), marker
assert 'PetUpdatesEnabled=1' in (ROOT/'UpdateNotifierHost.cs').read_text(encoding='utf-8-sig')
patch('MainForm.cs','        licenseTimer.Start();','        licenseTimer.Start();\n        Shown += (_, _) => new global::LealInfoPDV.Pets.Shared.SyncExtension().Customize(this);')
# A clean installation can receive a signed first-PET offer via the same notifier.
patch('MainForm.cs', '                !PetProductionSession.TryIdentity(out _, out _) ||\n                string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion)) return;',
 '                !PetProductionSession.TryIdentity(out _, out _)) return;')
# A first install uses the dedicated provisioner (not the replacement worker,
# which requires two existing verified files for rollback).
patch('PetProductionUi.cs',
 '        installing = true;\n        CenterStatus = "Baixando e verificando o PET…";',
 '''        if (string.IsNullOrWhiteSpace(LealInfoPDV.PetRuntime.CurrentVersion))
        {
            if (Directory.Exists(Path.Combine(AppContext.BaseDirectory,"Extensions","PET")) && Directory.EnumerateFileSystemEntries(Path.Combine(AppContext.BaseDirectory,"Extensions","PET")).Any())
            {
                MessageBox.Show(owner,"Existe uma pasta PET local sem uma versão carregada. Os arquivos foram preservados para revisão.","Atualização PET",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                return;
            }
            try { Verify(offeredEnvelope,activationId); }
            catch(Exception e) when(e is InvalidDataException or System.Security.Cryptography.CryptographicException or ArgumentException)
            { MessageBox.Show(owner,"Oferta PET inválida: "+e.Message,"Atualização PET"); return; }
            if (MessageBox.Show(owner,"O primeiro PET será instalado pelo provisionador seguro ao reabrir o PDV. Reiniciar agora?","Atualização PET",MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes)
                Application.Restart();
            return;
        }
        installing = true;
        CenterStatus = "Baixando e verificando o PET…";''')
# The old component screen used to require an on-disk manifest even on a clean
# install, and used an old public PET feed. PET offers must come from the
# authenticated production client only; leave the existing GLOBAL path intact.
patch('ComponentUpdateCenter.cs',
 '  var pet=ClientUpdateIdentity.IsValidClientCode(identity)?await Load("clients/"+identity+"/pet/version.json",ComponentKind.PET):null;',
 '  Release? pet=null; // PET is offered only by the signed, activation-bound client below.')
# A missing/empty PET directory is a valid common installation. An incomplete
# or unvalidated PET must still fail closed, not be treated as absence.
p=ROOT/'ComponentUpdateCenter.cs';s=p.read_text(encoding='utf-8-sig')
start=s.index('  using var installedManifest=')
end=s.index('IndependentUpdater.ValidateCompatibility(commonVersion,',start)
end=s.index(';',end)+1
old=s[start:end]
assert 'manifest.json' in old and 'MinGlobalVersion' in old and 'MaxGlobalVersionExclusive' in old
print('Replacing original manifest gate')
s=s[:start]+'''  var (minimum,maximum)=PetUpdateCompatibility.Read(AppContext.BaseDirectory,identity,PetRuntime.CurrentVersion,commonVersion);
  if(!silent && global::LealInfo.PetQa.PetProductionUi.Current is { } signedPet)
  {
   try
   {
    await signedPet.CheckAsync();
    if(signedPet.AvailableVersion is { } offered &&
       MessageBox.Show(owner,"PET disponível: "+offered+". Deseja instalar agora?","Atualizações",MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes)
    {
     await signedPet.InstallFromCenterAsync();
     return;
    }
   }
   catch(Exception e) when(e is HttpRequestException or TaskCanceledException or InvalidDataException or System.Security.Cryptography.CryptographicException)
   { issues.Add("PET: "+e.Message); }
  }'''+s[end:]
# Remove obsolete local helper which referenced the disposed document.
import re
s,n=re.subn(r'(?m)^\s*string\? Bound\(string name\)\s*=>[^;]+;','',s,count=1)
if n==0:
 s,n=re.subn(r'(?m)^\s*string\? Bound\(string name\)\s*\{[^{}]*\}','',s,count=1)
assert n==1, 'original manifest bound helper not found'
s=s.replace('PetRuntime.CurrentVersion??""','PetRuntime.CurrentVersion??"0.0"').replace('PetRuntime.CurrentVersion ?? ""','PetRuntime.CurrentVersion ?? "0.0"')
p.write_text(s,encoding='utf-8')
p=ROOT/'TransactionalUpdate.cs';s=p.read_text(encoding='utf-8-sig')
start=s.index('        if(string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion))')
end=s.index('        if(channel != "GLOBAL")',start)
assert 'manifest.json' in s[start:end]
s=s[:start]+'''        PetUpdateCompatibility.Read(AppContext.BaseDirectory,UpdateManager.GetClientCode(),PetRuntime.CurrentVersion,version);
'''+s[end:]
p.write_text(s,encoding='utf-8')
shutil.copyfile(QA/'PetUpdateCompatibility.cs',ROOT/'PetUpdateCompatibility.cs')
# The Standard path and both brand splash implementations remain unchanged.
# Plus and Pro now follow the exact Standard route to the login.
p=ROOT/'Program.cs';s=p.read_text(encoding='utf-8-sig')
anchor='if (Licensing.InstallationLicense.Current?.Plan == "standard")'
assert s.count(anchor)>=1
start=s.index(anchor);assert 'HotmartBrandSplashForm' in s[start:start+1200]
s=s[:start]+s[start:].replace(anchor,'if (Licensing.InstallationLicense.Current?.Plan is "standard" or "plus" or "pro")',1)
p.write_text(s,encoding='utf-8')
# The existing authorization algorithm is unchanged; only retired codes are excluded.
patch('Licensing/InstallationLicense.cs','terms.Active && terms.ClientCode.Length > 0 && terms.Revision > 0',
 'terms.Active && terms.ClientCode.Length > 0 && terms.Revision > 0 && terms.ClientCode is not ("004" or "006" or "008")')
patch('Network/NetworkLicense.cs','        return terms;',
 '        if (terms.ClientCode is "004" or "006" or "008") throw new InvalidDataException("Licença aposentada.");\n        return terms;')
patch('IndependentUpdater.cs','new(new Dictionary<string, bool> { ["004"] = false });',
 'new(new Dictionary<string, bool> { ["004"] = false, ["006"] = false, ["008"] = false });')
patch('UpdateManager.cs','CurrentVersion="10.470"','CurrentVersion="10.473"')

# Append an internal visual-only enable switch; action still checks the signed license.
p=ROOT/'PetToolbar.cs';s=p.read_text();s+='''
namespacePLACEHOLDER
'''.replace('namespacePLACEHOLDER','''public sealed partial class MainForm
{
    internal void OpenCommonSync()
    {
        var license = Licensing.InstallationLicense.Current;
        if (license is not { Active: true }) return;
        if (license.Plan == "standard")
        {
            ShowPlusUpgradeDialog();
            return;
        }
        if (license.Plan is "plus" or "pro")
            global::LealInfoPDV.Pets.Shared.MobileSession.Open(this);
    }

    internal void SetCommonSyncEnabled(string id, bool enabled)
    {
        if (petToolbarItems.TryGetValue(id, out var item)) item.Card.Enabled = enabled;
    }
}
''');p.write_text(s,encoding='utf-8')

# Explicit local email/serial activation UI; no online service deployment.
p=ROOT/'Network/NetworkLicense.cs';s=p.read_text(encoding='utf-8-sig')
anchor='    internal void ActivateEmail('
assert s.count(anchor)==1
s=s.replace(anchor,(HERE/'activation/NetworkMethod.txt').read_text()+anchor)
p.write_text(s,encoding='utf-8')
p=ROOT/'CompanySync.cs';s=p.read_text(encoding='utf-8-sig')
anchor='    internal static async Task RememberActivationAsync('
assert s.count(anchor)==1
s=s.replace(anchor,(HERE/'activation/CompanyMethod.txt').read_text()+anchor)
p.write_text(s,encoding='utf-8')
shutil.copyfile(HERE/'activation/EmailSerialChangeForm.cs',ROOT/'Licensing/EmailSerialChangeForm.cs')
patch('Network/NetworkSettingsForm.cs',
 '            panel.Controls.Add(Button("IMPORTAR LICENÇA DO VENDEDOR / RENOVAÇÃO", () =>',
 '            panel.Controls.Add(Button("ATIVAR POR E-MAIL + SERIAL", () => { using var activation = new Licensing.EmailSerialChangeForm(); activation.ShowDialog(this); }));\n            panel.Controls.Add(Button("IMPORTAR LICENÇA DO VENDEDOR / RENOVAÇÃO", () =>')

out=ROOT/'CommonMobile';out.mkdir(exist_ok=True)
for p in (HERE/'shared').glob('*.cs'):
 if p.name in ('SyncTray.cs','BackgroundPolicy.cs'):continue
 shutil.copyfile(p,out/p.name)
shutil.copytree(HERE/'shared/vendor',out/'vendor',dirs_exist_ok=True)
shutil.copyfile(HERE/'shared/background/host.zip',out/'host.zip')
shutil.copyfile(HERE/'31.apk',out/'31.apk')
project=ROOT/'LealInfoPDV.csproj';tree=ET.parse(project)
for name,value in [('Version','10.473.0'),('AssemblyVersion','10.473.0.0'),('FileVersion','10.473.0.0')]:
 elements=list(tree.iter(name));assert len(elements)==1;elements[0].text=value
items=ET.SubElement(tree.getroot(),'ItemGroup')
for file,logical in [('host.zip','LealInfoPDV.SyncHost.zip'),('31.apk','LealInfoPDV.MobileUpdate.apk')]:
 ET.SubElement(items,'EmbeddedResource',Include='CommonMobile/'+file,LogicalName=logical)
ET.SubElement(items,'AssemblyMetadata',Include='MobileApkSha256',Value='d783df2c7e84d2bcb9b93c26a62fe7dd44effa41b60c5ebbf9be9f9cbc567f1c')
tree.write(project,encoding='utf-8',xml_declaration=True)
print('Clean 10.471 QA candidate: signed PET lifecycle restored; license and APK preserved.')
