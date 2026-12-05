from pathlib import Path
import shutil, subprocess

subprocess.run(['python','controller/qa/etapa6-loja/prepare_distribution.py'],check=True)
subprocess.run(['python','fixes/qa/setup-license/prepare_transition.py'],check=True)
subprocess.run(['python','fixes/qa/organization/first-access/prepare_first_access.py'],check=True)
root=Path('candidate'); src=Path('fixes/qa/email-license/src')
p=root/'Licensing/LocalLicensedIdentity.cs';s=p.read_text()
marker='        var hardware = StableDeviceIdentity.CurrentSerial();'
assert s.count(marker)==1
s=s.replace(marker,'''        if (File.Exists(licensePath))
        {
            var state = ProtectedFile.Read<LicenseState>(licensePath);
            if (state.ActivationFingerprint.Length > 0)
            {
                EmailSerialActivation.Validate(state.SignedLicense, state.ActivationEmail, state.ActivationFingerprint);
                // A private local network identity, never a licence binding or a displayed activation number.
                var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes("LEALINFO|NETWORK|" + NetworkIdentity.Key.PublicKey)));
                return $"LI-{hash[..4]}-{hash[4..8]}-{hash[8..12]}-{hash[12..16]}";
            }
        }
'''+marker)
p.write_text(s,encoding='utf-8')
# First-access UI, database, restore engine, animations, PET and update workers are not rewritten.
for name in ['ActivationForm.cs','EmailSerialActivation.cs']:
 shutil.copyfile(src/name,root/'Licensing'/name)
for name in ['NetworkLicense.cs']:
 shutil.copyfile(src/name,root/'Network'/name)
p=root/'Licensing/InstallationLicense.cs';s=p.read_text(encoding='utf-8-sig')
old='new NetworkLicense(Path.Combine(Database.AppFolder, "network.license"), Database.DeviceSerial())'
assert s.count(old)==1
s=s.replace(old,'new NetworkLicense(Path.Combine(Database.AppFolder, "network.license"), EmailSerialActivation.ResolveLocalIdentity(Path.Combine(Database.AppFolder, "network.license")))')
p.write_text(s,encoding='utf-8')
p=root/'Network/NetworkDatabaseServer.cs';s=p.read_text(encoding='utf-8-sig')
old='new NetworkLicense(licencePath, Database.DeviceSerial())'
assert s.count(old)==1
s=s.replace(old,'new NetworkLicense(licencePath, Licensing.EmailSerialActivation.ResolveLocalIdentity(licencePath))')
old='SignedLicense=License.SignedText, ServerSerial=Database.DeviceSerial()'
assert s.count(old)==1
s=s.replace(old,'SignedLicense=License.SignedText, ServerSerial=License.Terms.ServerSerial')
assert 'BlockForRestore' in s
p.write_text(s,encoding='utf-8')
assert 'RECUPERAR BACKUP' in (root/'FirstAccessSetup.cs').read_text(encoding='utf-8-sig')
assert 'ComponentUpdateCenter.ShowAsync' in (root/'UpdateManager.cs').read_text(encoding='utf-8-sig')
assert 'PetTransactionalUpdate.ReportReady' in (root/'Program.cs').read_text(encoding='utf-8-sig')
print('PASS: ativacao e-mail/serial candidata 37; primeiro acesso e PET existentes preservados; sem publicacao.')
