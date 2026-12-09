from pathlib import Path
import xml.etree.ElementTree as ET,json,subprocess,hashlib
root=Path('candidate')
tree=ET.parse(root/'LealInfoPDV.csproj')
items=ET.SubElement(tree.getroot(),'ItemGroup')
ET.SubElement(items,'AssemblyMetadata',Include='InstallerProduct',Value='universal-v1')
tree.write(root/'LealInfoPDV.csproj',encoding='utf-8',xml_declaration=True)
for item in tree.iter('EmbeddedResource'):
 value=' '.join(item.attrib.values()).lower()
 assert not any(s in value for s in ['loja','casa','gemini','preservedpresentation','pet.']),value
for name in ['Program.cs','Database.cs','UpdateManager.cs','PetFirstProvisioning.cs']:
 s=(root/name).read_text(encoding='utf-8-sig')
 assert 'QaIsolation' not in s and 'QA37-PRODUCTION-BLOCKED' not in s,name
assert not (root/'QaIsolation.cs').exists()
key=root/'Network/SellerPublicKey.cs'
original=subprocess.check_output(['git','-C',str(root),'show','HEAD:Network/SellerPublicKey.cs']).decode('utf-8-sig').replace('\r\n','\n')
assert key.read_text(encoding='utf-8-sig')==original,'Original seller public key changed'

# Enforce the edition at both module entry points in the universal payload.
main_form = root / 'MainForm.cs'
source = main_form.read_text(encoding='utf-8-sig')
for method in ('OpenKitchen', 'OpenDeliveries'):
    signature = f'    private void {method}()\n    {{\n'
    assert source.count(signature) == 1, method
    source = source.replace(signature, signature +
        '        if (Licensing.InstallationLicense.Current?.Plan == "standard")\n'
        '        {\n'
        '            MessageBox.Show(this, "Este recurso está disponível a partir do plano Plus.",\n'
        '                "Plano Standard", MessageBoxButtons.OK, MessageBoxIcon.Information);\n'
        '            return;\n'
        '        }\n')
# Show a non-blocking reminder until a company logo is saved.
anchor = "        void ApplyReferenceSalesLayout()"
assert source.count(anchor) == 1, anchor
source = source.replace(anchor, "        var salesLogoStatus = new ToolStripStatusLabel();\n        void RefreshSalesLogoStatus()\n        {\n            using var logo = Licensing.CompanyBranding.LoadLogo(false);\n            salesLogoStatus.Text = logo != null\n                ? $\"LEAL INFO PDV • {Auth.OperatorName}\"\n                : Licensing.InstallationLicense.Current?.Plan == \"standard\"\n                    ? \"Coloque o logo da sua empresa em Configurações\"\n                    : \"Atualize a logo em Configurações > Dados da Empresa\";\n        }\n        void ApplyReferenceSalesLayout()")
anchor = "            footer.Items.Add(new ToolStripStatusLabel($\"LEAL INFO PDV PRO • {Auth.OperatorName}\"));"
assert source.count(anchor) == 1, anchor
source = source.replace(anchor, "            footer.Items.Add(salesLogoStatus);")
anchor = "        ApplyReferenceSalesLayout();\n\n        void RefreshSalesLogo()"
assert source.count(anchor) == 1, anchor
source = source.replace(anchor, "        RefreshSalesLogoStatus();\n        ApplyReferenceSalesLayout();\n\n        void RefreshSalesLogo()")
anchor = "            if (salesHeaderLogo != null)\n            {\n                var previous = salesHeaderLogo.Image;"
assert source.count(anchor) == 1, anchor
source = source.replace(anchor, "            RefreshSalesLogoStatus();\n            if (salesHeaderLogo != null)\n            {\n                var previous = salesHeaderLogo.Image;")
main_form.write_text(source, encoding='utf-8')

# Change the disposable probe only; shipped binaries keep the normal Windows data roots.
p=Path('fixes/qa/universal-stage3/Probe.cs');s=p.read_text(encoding='utf-8-sig')
assert s.count('  QaIsolation.Initialize();')==1
s=s.replace('  QaIsolation.Initialize();','  // Clean disposable runner; this is the normal installed product, not QA-isolated code.')
p.write_text(s,encoding='utf-8')
Path('release-evidence').mkdir(exist_ok=True)
Path('release-evidence/scope.json').write_text(json.dumps(dict(ExistingClientDependencies=False,QaIsolationInShippedBinary=False,ProductionFeedsModified=False,RealCommercialActivationIssued=False,OriginalSellerPublicKeyPreserved=True,PublicKeySourceSha256=hashlib.sha256(original.encode()).hexdigest()),indent=2))
print('PASS normal universal payload prepared without QA code, customer PET or customer resources')

subprocess.run(["python","fixes/qa/universal-release/restore_company.py"],check=True)

# Apply the approved branding only to the universal candidate.
(root / 'Licensing/BrandSplashForm.cs').write_text("namespace LealInfoPDV.Licensing;\ninternal sealed class BrandSplashForm : Form\n{\n    private readonly System.Windows.Forms.Timer timer=new(){Interval=16};\n    private readonly System.Diagnostics.Stopwatch elapsed=new();\n    internal BrandSplashForm()\n    {\n        FormBorderStyle=FormBorderStyle.None;WindowState=FormWindowState.Maximized;BackColor=Color.Black;Opacity=0;ShowInTaskbar=false;\n        var (image, companyName) = ReadCompanyBrand();\n        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1 };\n        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));\n        if (image != null)\n        {\n            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));\n            layout.Controls.Add(new PictureBox\n            {\n                Dock = DockStyle.Fill,\n                SizeMode = PictureBoxSizeMode.Zoom,\n                Padding = new Padding(100),\n                Image = image\n            }, 0, 0);\n            if (companyName.Length > 0)\n            {\n                layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 100));\n                layout.Controls.Add(BrandLabel(companyName, 28, Color.Gold), 0, 1);\n            }\n        }\n        else if (companyName.Length > 0)\n        {\n            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));\n            layout.Controls.Add(BrandLabel(companyName, 32, Color.Gold), 0, 0);\n        }\n        else\n        {\n            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 50));\n            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 50));\n            var title = BrandLabel(\"LEAL INFO PDV\", 32, Color.Gold);\n            title.TextAlign = ContentAlignment.BottomCenter;\n            layout.Controls.Add(title, 0, 0);\n            var subtitle = BrandLabel(\"Tudo pronto para o seu negócio crescer.\", 18, Color.White);\n            subtitle.TextAlign = ContentAlignment.TopCenter;\n            layout.Controls.Add(subtitle, 0, 1);\n        }\n        Controls.Add(layout);\n        Shown+=(_,_)=>{elapsed.Start();timer.Start();};\n        timer.Tick+=(_,_)=>{double ms=elapsed.Elapsed.TotalMilliseconds;Opacity=ms<450?ms/450:ms<1100?1:Math.Max(0,1-(ms-1100)/450);if(ms>=1550){timer.Stop();DialogResult=DialogResult.OK;Close();}};\n        FormClosed+=(_,_)=>{timer.Dispose();image?.Dispose();};\n    }\n\n    private static (Image? Image, string Name) ReadCompanyBrand()\n    {\n        try\n        {\n            var name = CompanyBranding.Get(\"company_trade_name\").Trim();\n            if (name.Length == 0)\n                name = CompanyBranding.Get(\"company_name\").Trim();\n\n            if (string.IsNullOrWhiteSpace(CompanyBranding.Get(\"company_logo_base64\")))\n                return (null, name);\n\n            var image = CompanyBranding.LoadLogo(false);\n            return image != null ? (image, name) : (null, \"\");\n        }\n        catch\n        {\n            return (null, \"\");\n        }\n    }\n\n    private static Label BrandLabel(string text, float size, Color color) => new()\n    {\n        Text = text,\n        Dock = DockStyle.Fill,\n        TextAlign = ContentAlignment.MiddleCenter,\n        ForeColor = color,\n        Font = new Font(\"Segoe UI\", size, FontStyle.Bold)\n    };\n}\n", encoding='utf-8')
branding = root / 'Licensing/CompanyBranding.cs'
branding_source = branding.read_text(encoding='utf-8-sig')
anchor = "        if (logo != null) return logo;\n        var custom ="
assert branding_source.count(anchor) == 1
branding.write_text(branding_source.replace(anchor, "        if (logo != null) return logo;\n        if (InstallationLicense.Current?.Plan == \"standard\") return null;\n        var custom ="), encoding='utf-8')

# Verify the exact SPKI fingerprint used by the candidate.
import base64
pem_body = original.split('-----BEGIN PUBLIC KEY-----')[1].split('-----END PUBLIC KEY-----')[0]
spki_sha256 = hashlib.sha256(base64.b64decode(pem_body)).hexdigest()
assert spki_sha256 == '4cd30e83f79792ecbcffa2259b11a8dd6800c4197d0ae29d03ac5d187523bf16', spki_sha256
Path('release-evidence/seller-spki-sha256.txt').write_text(spki_sha256 + '\n', encoding='ascii')

# Give this test build a distinct Windows file version without changing the update version.
project = root / 'LealInfoPDV.csproj'
project_tree = ET.parse(project)
file_versions = list(project_tree.iter('FileVersion'))
assert len(file_versions) == 1 and file_versions[0].text == '10.469.0.0'
file_versions[0].text = '10.469.0.1'
project_tree.write(project, encoding='utf-8', xml_declaration=True)

program = root / 'Program.cs'
startup = program.read_text(encoding='utf-8-sig')
anchor = "                    if (Licensing.InstallationLicense.Current?.Plan == \"standard\")\n                    {\n                        using(var opening = new Licensing.BrandSplashForm()) opening.ShowDialog();\n                        using var standardLogin = new LoginForm();loginResult = standardLogin.ShowDialog();\n                    }\n                    else { using var entry = new SplashForm(); loginResult = entry.ShowDialog(); }"
assert startup.count(anchor) == 1, 'Unexpected startup splash branch'
startup = startup.replace(anchor, "                    var plan = Licensing.InstallationLicense.Current?.Plan;\n                    if (plan is \"plus\" or \"pro\")\n                    {\n                        using var entry = new SplashForm();\n                        entry.Shown += (_, _) => LogOpening(plan, nameof(SplashForm));\n                        loginResult = entry.ShowDialog();\n                    }\n                    else\n                    {\n                        using (var opening = new Licensing.BrandSplashForm())\n                        {\n                            opening.Shown += (_, _) => LogOpening(plan, nameof(Licensing.BrandSplashForm));\n                            opening.ShowDialog();\n                        }\n                        using var standardLogin = new LoginForm();\n                        loginResult = standardLogin.ShowDialog();\n                    }")
anchor = "    private sealed class OwnershipLifetime"
assert startup.count(anchor) == 1
program.write_text(startup.replace(anchor, "    private static void LogOpening(string? plan, string screen)\n    {\n        try\n        {\n            var directory = Path.Combine(\n                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),\n                \"LealInfoPDV-Universal\");\n            Directory.CreateDirectory(directory);\n            var exe = Environment.ProcessPath ?? Path.Combine(AppContext.BaseDirectory, \"LealInfoPDV.exe\");\n            var version = System.Diagnostics.FileVersionInfo.GetVersionInfo(exe).FileVersion ?? \"unknown\";\n            var planLabel = plan is \"standard\" or \"plus\" or \"pro\" ? plan : \"null\";\n            File.AppendAllText(Path.Combine(directory, \"abertura.log\"),\n                $\"{DateTimeOffset.Now:O} | exe={version} | plan={planLabel} | screen={screen}{Environment.NewLine}\");\n        }\n        catch (IOException) { }\n        catch (UnauthorizedAccessException) { }\n    }\n\n    private sealed class OwnershipLifetime"), encoding='utf-8')
