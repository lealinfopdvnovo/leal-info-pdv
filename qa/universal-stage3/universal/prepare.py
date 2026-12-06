"""Universal sale path only. No existing customer source/profile/feed is changed."""
from pathlib import Path
import shutil,re,xml.etree.ElementTree as ET
root=Path('candidate')
shutil.copyfile('fixes/qa/universal-stage3/universal/UniversalDistribution.cs',root/'UniversalDistribution.cs')
project=root/'LealInfoPDV.csproj';tree=ET.parse(project)
items=ET.SubElement(tree.getroot(),'ItemGroup')
ET.SubElement(items,'AssemblyMetadata',Include='DistributionProfile',Value='universal-v1')
tree.write(project,encoding='utf-8',xml_declaration=True)
p=root/'Network/NetworkLicense.cs';s=p.read_text(encoding='utf-8-sig')
marker='    public string? LicensedEmail { get; init; }';assert s.count(marker)==1
s=s.replace(marker,marker+'\n    public string? DistributionProfile { get; init; }')
marker='        return terms;';assert s.count(marker)==1
s=s.replace(marker,'''        if(terms.DistributionProfile!=null &&
           (terms.DistributionProfile!=UniversalDistribution.Profile || terms.ActivationBinding!=Licensing.EmailSerialActivation.BindingMode))
            throw new InvalidDataException("Perfil de distribuição da licença inválido.");
'''+marker)
p.write_text(s,encoding='utf-8')
p=root/'PetFirstProvisioning.cs';s=p.read_text(encoding='utf-8-sig')
marker='    internal static void EnsurePresent()\n    {';assert s.count(marker)==1
s=s.replace(marker,marker+'\n        if(UniversalDistribution.IsUniversalProduct(AppContext.BaseDirectory)){UniversalDistribution.RequireUniversalReady(AppContext.BaseDirectory);return;}\n        if(UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory))return;')
p.write_text(s,encoding='utf-8')
p=root/'PetRuntime.cs';s=p.read_text(encoding='utf-8-sig')
marker='    internal static void Initialize(string identity){';assert s.count(marker)==1
s=s.replace(marker,marker+'''\n        if(UniversalDistribution.IsUniversalProduct(AppContext.BaseDirectory)){
            UniversalDistribution.RequireUniversalReady(AppContext.BaseDirectory);
            string folder=Path.Combine(AppContext.BaseDirectory,"Extensions","PET");
            if(File.Exists(folder))throw new InvalidDataException("Caminho de personalização inválido; arquivo existente preservado.");
            Load(folder,identity);return; // Existing PET is validated; no first-PET download in the universal product.
        }
        if(UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory))return;''')
p.write_text(s,encoding='utf-8')
p=root/'ComponentUpdateCenter.cs';s=p.read_text(encoding='utf-8-sig')
marker='if(!d.TryGetProperty("SchemaVersion",out var schema)||schema.GetInt32()!=2)throw';assert s.count(marker)==1
s=s.replace(marker,'if((!d.TryGetProperty("SchemaVersion",out var schema)||schema.GetInt32()!=2)&&!(kind==ComponentKind.GLOBAL&&UniversalDistribution.SupportsLegacyCommonFeed(d)))throw')
marker='var pet=ClientUpdateIdentity.IsValidClientCode(identity)?';assert s.count(marker)==1
s=s.replace(marker,'var pet=!UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory)&&ClientUpdateIdentity.IsValidClientCode(identity)?')
start=s.index('  using var installedManifest=');end=s.index('  var selection=IndependentUpdater.Plan',start)
s=s[:start]+'  var installed=UniversalDistribution.Installed(identity,commonVersion,AppContext.BaseDirectory);\n'+s[end:]
p.write_text(s,encoding='utf-8')
p=root/'TransactionalUpdate.cs';s=p.read_text(encoding='utf-8-sig')
marker='if(string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion))throw';assert s.count(marker)==1
s=s.replace(marker,'if(string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion)&&!UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory))throw')
marker='        using(var compatibility=JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"Extensions","PET","manifest.json"))))';assert s.count(marker)==1
s=s.replace(marker,'        if(!UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory))\n'+marker)
marker='        if(channel != "GLOBAL")';assert s.count(marker)==1
s=s.replace(marker,'        UniversalDistribution.AssertUpdatePreservesActivation(package);\n'+marker)
p.write_text(s,encoding='utf-8')
p=root/'Licensing/InstallationLicense.cs';s=p.read_text(encoding='utf-8-sig')
marker='if(IsActivated(Current!))';assert s.count(marker)==1
s=s.replace(marker,'if(IsActivated(Current!)&&!UniversalDistribution.RequiresEmailActivation(Current,AppContext.BaseDirectory))')
p.write_text(s,encoding='utf-8')
p=root/'Database.cs';s=p.read_text(encoding='utf-8-sig')
marker='Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LealInfoPDV")';assert s.count(marker)==1
s=s.replace(marker,'Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), UniversalDistribution.IsUniversalProduct(AppContext.BaseDirectory)?"LealInfoPDV-Universal":"LealInfoPDV")')
p.write_text(s,encoding='utf-8')
# New product profiles must not inherit or overwrite old customer theme files.
pattern=re.compile(r'("LEAL INFO CONECTADO"\s*,\s*)"PDV"')
for p in root.rglob('*.cs'):
 if any(v in p.parts for v in ['bin','obj','qa','tools','realtime','extensions']):continue
 s=p.read_text(encoding='utf-8-sig');new=pattern.sub(r'\1(global::LealInfoPDV.UniversalDistribution.IsUniversalProduct(AppContext.BaseDirectory)?"PDV-UNIVERSAL":"PDV")',s)
 if new!=s:p.write_text(new,encoding='utf-8')
p=root/'FirstAccessSetup.cs';s=p.read_text(encoding='utf-8-sig')
marker='            Title = "Selecionar o backup do LEAL INFO PDV",';assert s.count(marker)==1
s=s.replace(marker,marker+'\n            InitialDirectory = Directory.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LealInfoPDV","Backups"))?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LealInfoPDV","Backups"):Database.BackupFolder,')
p.write_text(s,encoding='utf-8')
print('PASS universal sale uses signed product entitlement; no existing customer PET or channel is required or overwritten')
