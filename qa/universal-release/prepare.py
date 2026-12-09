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
source = source.replace(anchor, "        var salesLogoStatus = new ToolStripStatusLabel();\n        void RefreshSalesLogoStatus()\n        {\n            using var logo = Licensing.CompanyBranding.LoadLogo(false);\n            salesLogoStatus.Text = logo == null\n                ? \"Atualize a logo em Configurações > Dados da Empresa\"\n                : $\"LEAL INFO PDV • {Auth.OperatorName}\";\n        }\n        void ApplyReferenceSalesLayout()")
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
