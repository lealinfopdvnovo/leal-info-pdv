"""Add CompanySync to the disposable R4-based Windows candidate."""
from pathlib import Path
from shutil import copyfile

root = Path("candidate")
here = Path(__file__).resolve().parent
version = "10.469.0.10"

def patch(relative, old, new):
    file = root / relative
    text = file.read_text(encoding="utf-8-sig")
    if text.count(old) != 1:
        raise SystemExit(f"Unexpected R4 baseline: {relative}: {old}")
    file.write_text(text.replace(old, new), encoding="utf-8")

copyfile(here / "CompanySync.cs", root / "CompanySync.cs")
patch("LealInfoPDV.csproj", "<FileVersion>10.469.0.9</FileVersion>",
      f"<FileVersion>{version}</FileVersion>")

for file in root.rglob("*.cs"):
    text = file.read_text(encoding="utf-8-sig")
    isolated = text.replace('"LealInfoPDV-Universal"', '"LealInfoPDV-Phase2A-QA"')
    if isolated != text:
        file.write_text(isolated, encoding="utf-8")

marker = "                InstallationLicense.RefreshLocal();"
patch("Licensing/ActivationForm.cs", marker, marker +
      "\n                await CompanySync.RememberActivationAsync(email.Text, serial.Text);")
marker = '            SetSetting("company_registered", "1");'
patch("MainForm.cs", marker, marker +
      "\n            _ = CompanySync.RememberCompanyAsync(tradeName.Text, companyName.Text);")
marker = 'SetSetting("company_footer",receiptFooter.Text.Trim()); SetSetting("company_registered","1");'
patch("MainForm.cs", marker, marker +
      "\n            _ = CompanySync.RememberCompanyAsync(tradeName.Text, companyName.Text);")
marker = "        licenseTimer.Start();"
patch("MainForm.cs", marker, marker + '''
        Shown += (_, _) =>
        {
            if (GetSetting("company_registered", "0") == "1")
                _ = CompanySync.RememberCompanyAsync(GetSetting("company_trade_name"), GetSetting("company_name"));
            var companyRetry = new System.Windows.Forms.Timer { Interval = 15000 };
            companyRetry.Tick += (_, _) => _ = CompanySync.RetryAsync();
            FormClosed += (_, _) => companyRetry.Dispose();
            companyRetry.Start();
            _ = CompanySync.RetryAsync();
        };
''')

# The QA package uses a different installer identity, executable directory and data directory.
setup = Path("fixes/qa/universal-release/setup.iss")
text = setup.read_text(encoding="utf-8-sig")
text = text.replace("AppId=LEAL_INFO_PDV_UNIVERSAL", "AppId=LEAL_INFO_PDV_PHASE2A_QA")
text = text.replace("LEAL INFO PDV UNIVERSAL", "LEAL INFO PDV FASE 2A QA")
text = text.replace("AppVersion=10.469", f"AppVersion={version}")
text = text.replace("Leal_Info_PDV_Setup_Universal_R3", "Leal_Info_PDV_37_QA_CompanySync_10.469.0.10")
setup.write_text(text, encoding="utf-8-sig")
