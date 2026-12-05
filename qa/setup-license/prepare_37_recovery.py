from pathlib import Path
import subprocess

# Existing, approved Loja/PR37 recipe; no historical standalone GLOBAL recipe.
subprocess.run(['python','controller/qa/etapa6-loja/prepare_distribution.py'],check=True)
subprocess.run(['python','fixes/qa/setup-license/prepare_transition.py'],check=True)
subprocess.run(['python','fixes/qa/organization/first-access/prepare_first_access.py'],check=True)
p=Path('candidate/Program.cs');s=p.read_text(encoding='utf-8-sig')
marker='            if (Environment.GetCommandLineArgs().Contains("--check-lia"))'
assert s.count(marker)==1
s=s.replace(marker,'''            if (Environment.GetCommandLineArgs().Contains("--check-license-loja37"))
            {
                Environment.ExitCode=Loja37RecoveryChecks.Run();
                return;
            }
'''+marker,1)
p.write_text(s,encoding='utf-8')
Path('candidate/Loja37RecoveryChecks.cs').write_text('''namespace LealInfoPDV;
internal static class Loja37RecoveryChecks {
 internal static int Run(){
  try {
   Licensing.InstallationLicense.LoadLocal();
   Licensing.InstallationLicense.Store!.CheckAccessReadOnly();
   var terms=Licensing.InstallationLicense.Current!;
   if(!Licensing.InstallationLicense.IsActivated(terms) || terms.ClientCode!="001" ||
      terms.Plan!="pro" || terms.BillingMode!="unico" || terms.ExpiresUtc!=null)return 2;
   PetRuntime.Initialize(terms.ClientCode);
   return PetRuntime.CurrentVersion=="1.3" ? 0 : 2;
  }catch{return 2;}
 }
}
''',encoding='utf-8')
assert 'ComponentUpdateCenter.ShowAsync' in Path('candidate/UpdateManager.cs').read_text()
assert 'PetTransactionalUpdate.ReportReady' in s and 'InitialMigrationCoordinator.BeforePetLoad' in s
print('PASS: reconstrucao modular PR37/Loja 10.469; atualizadores GLOBAL/PET independentes preservados; nenhuma publicacao.')
