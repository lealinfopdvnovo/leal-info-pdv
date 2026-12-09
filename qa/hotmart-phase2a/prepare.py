"""Patch only a disposable Universal QA build; never run against the product tree."""
import argparse
from pathlib import Path
from shutil import copyfile
import json
import re

parser = argparse.ArgumentParser()
parser.add_argument("candidate", type=Path)
parser.add_argument("panel_copy", type=Path)
parser.add_argument("--fixture", type=Path, required=True)
args = parser.parse_args()
here = Path(__file__).resolve().parent
app = args.candidate.resolve()
panel = args.panel_copy.resolve()
if app.name != "candidate" or panel.name != "phase2a-panel":
    raise SystemExit("Use the candidate and phase2a-panel disposable directories.")

def patch(path, old, new):
    source = path.read_text(encoding="utf-8-sig")
    if source.count(old) != 1:
        raise ValueError(f"Unexpected baseline in {path.name}: {old}")
    path.write_text(source.replace(old, new), encoding="utf-8")

fixture = json.loads(args.fixture.read_text(encoding="utf-8"))
key = fixture["publicKey"].strip()
if not re.fullmatch(r"-----BEGIN PUBLIC KEY-----\n[A-Za-z0-9+/=\n]+\n-----END PUBLIC KEY-----", key):
    raise ValueError("Invalid synthetic fixture key")
# This candidate must never access the real activation collection.
key_file = app / "Network" / "SellerPublicKey.cs"
key_source = key_file.read_text(encoding="utf-8-sig")
key_source, count = re.subn(r"-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----", key, key_source)
if count != 1:
    raise ValueError("Unexpected public key layout")
key_file.write_text(key_source, encoding="utf-8")
activation_lookup = app / "Licensing" / "EmailSerialActivation.cs"
patch(activation_lookup,
      'var uri = "https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/activationKeys/" + id;',
      'var origin = CompanySync.QaOrigin ?? throw new InvalidOperationException("Servidor local de QA obrigatório.");\n'
      '        var uri = new Uri(origin, "/qa/phase2a/activationKeys/" + id);')
patch(activation_lookup,
      'using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };',
      'using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false }) { Timeout = TimeSpan.FromSeconds(20) };')
copyfile(here / "CompanySync.cs", app / "CompanySync.cs")
copyfile(here / "Phase2AProbe.cs", app / "Phase2AProbe.cs")
marker = '    static void Main()\n    {'
patch(app / "Program.cs", marker, marker + """
        var qaArgs = Environment.GetCommandLineArgs();
        if (qaArgs.Length == 4 && qaArgs[1] == "--phase2a-qa")
        {
            try { Phase2AProbe.RunAsync(qaArgs[2], qaArgs[3]).GetAwaiter().GetResult(); }
            catch (Exception) { Environment.ExitCode = 1; }
            return;
        }
""")
activation = app / "Licensing" / "ActivationForm.cs"
marker = "                InstallationLicense.RefreshLocal();"
patch(activation, marker, marker +
      "\n                await CompanySync.RememberActivationAsync(email.Text, serial.Text);")
main = app / "MainForm.cs"
marker = "            SetSetting(\"company_registered\", \"1\");"
patch(main, marker, marker +
      "\n            _ = CompanySync.RememberCompanyAsync(tradeName.Text, companyName.Text);")
marker = 'SetSetting("company_footer",receiptFooter.Text.Trim()); SetSetting("company_registered","1");'
patch(main, marker, marker +
      "\n            _ = CompanySync.RememberCompanyAsync(tradeName.Text, companyName.Text);")
marker = "        Licensing.CompanyBranding.Changed += RefreshCompanyLogo;"
patch(main, marker, marker + '''
        Shown += (_, _) =>
        {
            if (CompanySync.QaOrigin != null)
            {
                if (GetSetting("company_registered", "0") == "1")
                    _ = CompanySync.RememberCompanyAsync(GetSetting("company_trade_name"), GetSetting("company_name"));
                var companyRetry = new System.Windows.Forms.Timer { Interval = 15000 };
                companyRetry.Tick += (_, _) => _ = CompanySync.RetryAsync();
                FormClosed += (_, _) => companyRetry.Dispose();
                companyRetry.Start();
                _ = CompanySync.RetryAsync();
            }
        };''' )
updater = app / "ComponentUpdateCenter.cs"
marker = '  if(!ClientPolicy.Default.IsActive(identity))'
patch(updater, marker, '''  if (CompanySync.QaOrigin == null ||
      Licensing.InstallationLicense.Current is not { Active: true, ActivationBinding: "email-serial-v1" } verified ||
      verified.ClientCode != identity || verified.ExpiresUtc <= DateTimeOffset.UtcNow) return;
''' + marker)
patch(updater, 'Root+path+"?t="+DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()',
      'new Uri(CompanySync.QaOrigin, "/feeds/"+path+"?t="+DateTimeOffset.UtcNow.ToUnixTimeMilliseconds())')
patch(updater, 'var pet=!UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory)&&ClientUpdateIdentity.IsValidClientCode(identity)?',
      'var pet=ClientUpdateIdentity.IsValidClientCode(identity)?')
# QA observers exercise the same selection and notification. Package installation
# remains disabled because the isolated feeds contain fictitious metadata only.
marker = '   string folder=Path.Combine'
patch(updater, marker, '   if (CompanySync.QaOrigin != null) { await Task.CompletedTask; return; }\n' + marker)

copyfile(here / "panel.mjs", panel / "phase2a-panel.mjs")
copyfile(here / "panel.html", panel / "index.html")
