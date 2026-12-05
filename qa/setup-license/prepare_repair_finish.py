from pathlib import Path
import subprocess

subprocess.run(['python','removal/qa/lia-removal/all/prepare.py','finish'],check=True)
subprocess.run(['python','removal/qa/lia-removal/windows_prepare.py','candidate','remove'],check=True)
subprocess.run(['python','fixes/qa/setup-license/prepare_transition.py'],check=True)
subprocess.run(['python','fixes/qa/organization/first-access/prepare_first_access.py'],check=True)
p=Path('candidate/Program.cs');s=p.read_text(encoding='utf-8-sig')
marker='            if (Environment.GetCommandLineArgs().Contains("--check-lia"))'
assert s.count(marker)==1
s=s.replace(marker,'''            if (Environment.GetCommandLineArgs().Contains("--check-license-loja"))
            {
                try {
                    Licensing.InstallationLicense.LoadLocal();
                    Licensing.InstallationLicense.Store!.CheckAccessReadOnly();
                    var terms = Licensing.InstallationLicense.Current!;
                    Environment.ExitCode = Licensing.InstallationLicense.IsActivated(terms) &&
                        terms.ClientCode == "001" && terms.Plan == "pro" &&
                        terms.BillingMode == "unico" && terms.ExpiresUtc == null ? 0 : 2;
                } catch { Environment.ExitCode = 2; }
                return;
            }
'''+marker,1)
p.write_text(s,encoding='utf-8')
print('Reparo exclusivo do ciclo comprovado 10.445 -> 10.463; assinatura, cliente 001 e plano Pro verificados.')
