using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using LealInfo.Components;
using LealInfoPDV;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;

internal static class UniversalTests
{
 static readonly List<string> Checks=new();
 static void Check(bool ok,string message){if(!ok)throw new Exception(message);Checks.Add(message);Console.WriteLine("PASS "+message);}
 static void Reject(Action action,string message){try{action();}catch(InvalidDataException){Check(true,message);return;}throw new Exception(message);}
 static string Bind(string? profile,string plan="standard",string identity="999100",bool active=true,bool hardware=false){
  using var key=RSA.Create(2048);var terms=new LicenseTerms(hardware?"LI-SYNTHETIC-HARDWARE":"EMAIL1-"+new string('a',64),2,"unico",null,"",1,"SYNTHETIC-UNIVERSAL",plan,identity,active,0){ActivationBinding=hardware?null:EmailSerialActivation.BindingMode,LicensedEmail=hardware?null:"qa@example.invalid",DistributionProfile=profile};
  var bytes=JsonSerializer.SerializeToUtf8Bytes(terms);
  var signed=JsonSerializer.Serialize(new SignedLicense(Convert.ToBase64String(bytes),Convert.ToBase64String(key.SignData(bytes,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))));
  InstallationLicense.AcceptServer(signed,terms.ServerSerial,key.ExportSubjectPublicKeyInfoPem());return signed;
 }
 internal static async Task Run(string evidence,string fixture){
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")throw new Exception("Disposable Windows runner only");
  var app=Directory.CreateTempSubdirectory("universal-sale-").FullName;
  try{
   Check(!UniversalDistribution.UsesCommonOnly(app),"unactivated installation cannot enter universal mode");
   using(var json=JsonDocument.Parse(File.ReadAllText(fixture))){
    string Field(string n)=>json.RootElement.GetProperty(n).GetString()!;
    var path=Path.Combine(app,"test.license");var key=Field("publicKey");var signed=Field("signedLicense");
    var store=new NetworkLicense(path,"UNACTIVATED",key);store.ActivateEmail(signed,Field("email"),Field("serial"));store.CheckAccess();
    var reloaded=new NetworkLicense(path,EmailSerialActivation.ResolveLocalIdentity(path,key),key);reloaded.CheckAccess();
    Check(reloaded.Terms.DistributionProfile==UniversalDistribution.Profile&&reloaded.Terms.ClientCode=="999","actual JavaScript signer produces universal entitlement preserved by Windows activation and DPAPI reload");
    InstallationLicense.AcceptServer(signed,reloaded.Terms.ServerSerial,key);
    Check(UniversalDistribution.UsesCommonOnly(app),"new buyer opens universal product without any existing customer PET or channel");
   }
   foreach(var plan in new[]{"standard","plus","pro"}){
    Bind(UniversalDistribution.Profile,plan);
    Check(UniversalDistribution.UsesCommonOnly(app),"signed universal entitlement supported for "+plan);
   }
   Bind(null,identity:"001");Check(!UniversalDistribution.UsesCommonOnly(app),"legacy Loja licence remains on original PET path");
   File.WriteAllText(Path.Combine(app,"universal.profile"),UniversalDistribution.Profile);
   Check(UniversalDistribution.UsesCommonOnly(app),"clean universal setup accepts existing signed email/serial licence without reissuing or editing it");
   Bind(null,identity:"001",hardware:true);
   Check(UniversalDistribution.RequiresEmailActivation(InstallationLicense.Current,app),"cached legacy hardware licence cannot skip email/serial activation in universal setup");
   Reject(()=>UniversalDistribution.RequireUniversalReady(app),"cached hardware licence cannot reach first-PET download in universal product");
   File.Delete(Path.Combine(app,"universal.profile"));
   try{Bind(UniversalDistribution.Profile,active:false);throw new Exception("Inactive licence accepted");}
   catch(NetworkAccessException){Check(true,"inactive universal entitlement rejected by existing activation gate");}
   Bind(UniversalDistribution.Profile,identity:"004");Check(!UniversalDistribution.UsesCommonOnly(app),"retired identity remains blocked");
   Reject(()=>Bind("unrecognized-profile"),"unknown signed distribution profile refused");
   Bind(UniversalDistribution.Profile);
   var host=AppContext.BaseDirectory;var productMarker=Path.Combine(host,"universal.profile");
   if(typeof(UniversalDistribution).Assembly.GetCustomAttributes(typeof(System.Reflection.AssemblyMetadataAttribute),false).Cast<System.Reflection.AssemblyMetadataAttribute>().Any(a=>a.Key=="InstallerProduct"&&a.Value==UniversalDistribution.Profile)){
    var markerBackup=productMarker+".test-preserved";File.Move(productMarker,markerBackup);
    try{
     Check(UniversalDistribution.UsesCommonOnly(host),"R2 product remains universal even when installation marker is missing");
     PetFirstProvisioning.EnsurePresent();PetRuntime.Initialize("999100");
     Check(PetRuntime.CurrentVersion is null,"actual R2 startup does not request or load a customer PET when marker is missing");
    }finally{File.Move(markerBackup,productMarker);}
   }
   var installed=UniversalDistribution.Installed("999100","10.469",app);
   var release=new Release(ComponentKind.GLOBAL,"10.470",null,new string('0',64),"https://github.com/lealinfopdvnovo/leal-info-pdv-updates/releases/download/v10.470-qa/universal.zip");
   var planResult=IndependentUpdater.Plan(installed,release,null);
   Check(planResult.Available.Count==1&&planResult.Available[0].Component==ComponentKind.GLOBAL&&planResult.Errors.Count==0,"universal updater selects common channel without requiring a customer manifest");
   using(var http=new HttpClient{Timeout=TimeSpan.FromSeconds(20)}){
    using var response=await http.GetAsync("https://raw.githubusercontent.com/lealinfopdvnovo/leal-info-pdv-updates/main/version.json");response.EnsureSuccessStatusCode();
    using var document=JsonDocument.Parse(await response.Content.ReadAsStringAsync());var common=document.RootElement;
    Check(UniversalDistribution.SupportsLegacyCommonFeed(common),"actual public GLOBAL feed is readable by universal product without requiring customer feeds");
    var actual=new Release(ComponentKind.GLOBAL,common.GetProperty("Version").GetString()!,null,common.GetProperty("Sha256").GetString()!,common.GetProperty("PackageUrl").GetString()!,PetApiVersion:common.GetProperty("PetApiVersion").GetInt32());
    var selection=IndependentUpdater.Plan(installed,actual,null);
    Check(selection.Errors.Count==0&&selection.Available.Count==0,"actual older GLOBAL feed never downgrades the new universal installation");
   }
   using(var wrong=JsonDocument.Parse("{\"Component\":\"PET\"}"))Check(!UniversalDistribution.SupportsLegacyCommonFeed(wrong.RootElement),"legacy customer PET feeds cannot use the universal common-feed adapter");
   Reject(()=>UniversalDistribution.Installed("001","10.469",app),"new buyer cannot select another customer's identity");
   byte[] package;
   using(var memory=new MemoryStream()){
    using(var zip=new ZipArchive(memory,ZipArchiveMode.Create,true))foreach(var name in new[]{"LealInfoPDV.exe","LealInfoPDV.dll","LealInfoPDV.deps.json"}){
     using var entry=zip.CreateEntry(name).Open();using var source=File.OpenRead(Path.Combine(AppContext.BaseDirectory,name));source.CopyTo(entry);
    }
    package=memory.ToArray();
   }
   release=release with{Sha256=Convert.ToHexString(SHA256.HashData(package))};
   var packagePath=Path.Combine(app,"update.zip");File.WriteAllBytes(packagePath,package);
   UniversalDistribution.AssertUpdatePreservesActivation(packagePath);
   Check(true,"actual universal core declares support for preserving email/serial activation across GLOBAL updates");
   var incompatible=Path.Combine(app,"old-core.zip");
   using(var zip=ZipFile.Open(incompatible,ZipArchiveMode.Create))zip.CreateEntryFromFile(typeof(JsonDocument).Assembly.Location,"LealInfoPDV.dll");
   Reject(()=>UniversalDistribution.AssertUpdatePreservesActivation(incompatible),"update missing universal activation capability rejected before replacing installed files");
   var staged=await IndependentUpdater.StageAsync(release,"999100",Path.Combine(app,"stage"),(uri,token)=>Task.FromResult(package));
   Check(staged.Hashes.Count==3&&!Directory.Exists(Path.Combine(staged.Folder,"Extensions")),"actual installed GLOBAL files stage without creating or overwriting customer PET files");
   var pet=Path.Combine(app,"Extensions","PET");Directory.CreateDirectory(pet);var sentinel=Path.Combine(pet,"preserve.txt");File.WriteAllText(sentinel,"EXISTING PERSONALIZATION");
   Check(!UniversalDistribution.UsesCommonOnly(app),"existing or incomplete PET is never bypassed by universal entitlement");
   Reject(()=>UniversalDistribution.Installed("999100","10.469",app),"incomplete existing PET blocks update instead of being silently ignored");
   Check(File.ReadAllText(sentinel)=="EXISTING PERSONALIZATION","existing personalization remains unchanged");
   Directory.Delete(pet,true);File.WriteAllBytes(Path.Combine(app,"LealInfoPDV.exe"),System.Text.Encoding.ASCII.GetBytes("LEAL-PET-BOOT-01"));
   Check(!UniversalDistribution.UsesCommonOnly(app),"legacy migration capsule keeps its own original PET workflow");
   Directory.CreateDirectory(evidence);File.WriteAllText(Path.Combine(evidence,"universal-distribution.json"),JsonSerializer.Serialize(new{Passed=true,Checks,UsesExistingCustomerChannels=false,ProductionModified=false,ActualCommercialLicenseIssued=false,RealRemoteUpdateApplied=false,FullGuiLoginTested=false},new JsonSerializerOptions{WriteIndented=true}));
  }finally{Directory.Delete(app,true);}
 }
}
