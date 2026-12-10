using System.Diagnostics;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Reflection.Emit;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text.Json;
using LealInfo.Components;
using LealInfoPDV;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;

internal static class Program
{
 static readonly List<string> Checks=new();
 static void Check(bool ok,string text){if(!ok)throw new Exception(text);Checks.Add(text);Console.WriteLine("PASS "+text);}
 static async Task Reject(Func<Task> operation,string text){try{await operation();}catch(Exception e)when(e is InvalidDataException or InvalidOperationException or BadImageFormatException or HttpRequestException or JsonException){Check(true,text);return;}throw new Exception("Accepted invalid operation: "+text);}
 static string Hash(byte[] b)=>Convert.ToHexString(SHA256.HashData(b));
 static void Bind(string id){
  using var key=RSA.Create(2048);var terms=new LicenseTerms("SYNTHETIC-FIRST-PET",2,"unico",null,"",100,"QA-FIRST-PET","standard",id,true,0);
  byte[] payload=JsonSerializer.SerializeToUtf8Bytes(terms);
  string signed=JsonSerializer.Serialize(new SignedLicense(Convert.ToBase64String(payload),Convert.ToBase64String(key.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))));
  InstallationLicense.AcceptServer(signed,terms.ServerSerial,key.ExportSubjectPublicKeyInfoPem());
 }
 static byte[] Package(byte[] dll,string identity="999",string version="1.0",string? extra=null){
  byte[] manifest=JsonSerializer.SerializeToUtf8Bytes(new{Identity=identity,Version=version,ApiVersion=1,Assembly="Pet.dll",Sha256=Hash(dll),MinGlobalVersion="10.469",MaxGlobalVersionExclusive="10.470"});
  using var stream=new MemoryStream();using(var z=new ZipArchive(stream,ZipArchiveMode.Create,true)){
   using(var s=z.CreateEntry("Extensions/PET/Pet.dll").Open())s.Write(dll);
   using(var s=z.CreateEntry("Extensions/PET/manifest.json").Open())s.Write(manifest);
   if(extra!=null){using var s=z.CreateEntry(extra).Open();s.WriteByte(1);}
  }return stream.ToArray();
 }
 static byte[] Feed(byte[] package,string identity="999",string version="1.0",string? sha=null)=>JsonSerializer.SerializeToUtf8Bytes(new{SchemaVersion=2,Component="PET",TargetClientCode=identity,Version=version,Sha256=sha??Hash(package),PackageUrl=$"https://github.com/lealinfopdvnovo/leal-info-pdv-updates/releases/download/client-{identity}-pet-v{version}/pet.zip",MinGlobalVersion="10.469",MaxGlobalVersionExclusive="10.470",PetApiVersion=1});
 sealed class Transport(byte[] feed,byte[] package,bool missing=false):HttpMessageHandler{
  internal List<string> Requests=new();
  protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
   var uri=request.RequestUri!;Requests.Add(uri.AbsoluteUri);
   if(uri.Host=="raw.githubusercontent.com"){
    if(missing)return Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound));
    return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new ByteArrayContent(feed)});
   }
   if(uri.Host!="github.com")throw new Exception("Unexpected network destination");
   return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new ByteArrayContent(package)});
  }
 }
 static string App(string label){string path=Path.Combine(Environment.GetEnvironmentVariable("RUNNER_TEMP")!,"first-pet-"+label+"-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(path);File.WriteAllText(Path.Combine(path,"QA-ISOLATED"),"test-only");return path;}
 static PetFirstProvisioning.Request Request(string identity="999"){
  using var p=Process.GetCurrentProcess();return new("synthetic proof already validated by Bind","SYNTHETIC-FIRST-PET",identity,Guid.NewGuid().ToString("N"),p.Id,p.StartTime.ToUniversalTime().Ticks,WindowsIdentity.GetCurrent().User!.Value);
 }
 static void Health(string app,PetFirstProvisioning.Request request,string version="1.0"){
  var bytes=JsonSerializer.SerializeToUtf8Bytes(new{request.Nonce,request.Identity,Version=version,Pid=request.ParentPid,StartedTicks=request.ParentStarted});
  using var f=new FileStream(Path.Combine(app,".pdv-first-pet","health-"+request.Nonce+".json"),FileMode.Truncate,FileAccess.Write,FileShare.Read);f.Write(bytes);f.Flush(true);
 }
 [STAThread]
 static int Main(string[] args){try{Run(args).GetAwaiter().GetResult();return 0;}catch(Exception ex){Console.Error.WriteLine(ex);return 1;}}
 static async Task Run(string[] args){
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")throw new Exception("Disposable Windows runner required");
  if(args[0]=="--crash"){
   Bind("999");byte[] bytes=File.ReadAllBytes(args[2]),package=Package(bytes);using var http=new HttpClient(new Transport(Feed(package),package));
   await PetFirstProvisioning.ApplyAsync(args[1],Request(),http,"10.469",point=>{if(point=="after-activate")Environment.Exit(73);});return;
  }
  byte[] fixture=File.ReadAllBytes(args[0]),original=File.ReadAllBytes(args[1]);byte[] good=Package(fixture);
  var main=typeof(IPetExtension).Assembly.GetType("LealInfoPDV.Program",true)!.GetMethod("Main",BindingFlags.Static|BindingFlags.NonPublic)!;
  var il=main.GetMethodBody()!.GetILAsByteArray()!;
  var opcodes=typeof(OpCodes).GetFields(BindingFlags.Static|BindingFlags.Public).Where(f=>f.FieldType==typeof(OpCode)).Select(f=>(OpCode)f.GetValue(null)!).ToDictionary(o=>unchecked((ushort)o.Value));
  var calls=new List<string>();
  for(int index=0;index<il.Length;){ushort code=il[index++];if(code==0xfe)code=(ushort)(0xfe00|il[index++]);var op=opcodes[code];int size=op.OperandType switch{OperandType.InlineNone=>0,OperandType.ShortInlineI or OperandType.ShortInlineVar or OperandType.ShortInlineBrTarget=>1,OperandType.InlineVar=>2,OperandType.InlineI8 or OperandType.InlineR=>8,OperandType.InlineSwitch=>4+4*BitConverter.ToInt32(il,index),_=>4};if(op.OperandType==OperandType.InlineMethod){var method=main.Module.ResolveMethod(BitConverter.ToInt32(il,index))!;calls.Add(method.DeclaringType!.Name+"."+method.Name);}index+=size;}
  Check(calls.IndexOf("InstallationLicense.EnsureActivated")<calls.IndexOf("PetFirstProvisioning.EnsurePresent")&&calls.IndexOf("FirstAccessSetup..ctor")<calls.IndexOf("PetFirstProvisioning.EnsurePresent")&&calls.IndexOf("PetFirstProvisioning.EnsurePresent")<calls.IndexOf("PetRuntime.Initialize")&&calls.IndexOf("PetRuntime.ReportReady")<calls.IndexOf("PetFirstProvisioning.ReportReady"),"compiled startup preserves activation and first-access flow before licensed PET loading and confirmation");
  var routes=new Transport(Feed(good),good);using var httpGood=new HttpClient(routes);
  await Reject(async()=>await PetFirstProvisioning.DownloadAsync(httpGood,"999","10.469",App("unlicensed")),"unactivated installation cannot request any PET");
  Check(routes.Requests.Count==0,"no requests made before verified activation");
  Bind("999");Check(ClientPolicy.Default.IsActive("999")&&!ClientPolicy.Default.IsActive("998"),"new licensed identity accepted without opening unrelated clients");
  Bind("004");Check(!ClientPolicy.Default.IsActive("004"),"explicit retired-client protection preserved");Bind("999");
  using(var missing=new HttpClient(new Transport(Feed(good),good,true)))await Reject(async()=>await PetFirstProvisioning.DownloadAsync(missing,"999","10.469",App("missing")),"missing independent feed fails closed without Loja fallback");
  using(var wrong=new HttpClient(new Transport(Feed(good,"001"),good)))await Reject(async()=>await PetFirstProvisioning.DownloadAsync(wrong,"999","10.469",App("wrong-feed")),"another client's feed rejected");
  await Reject(async()=>await PetFirstProvisioning.DownloadAsync(httpGood,"999","10.468",App("incompatible")),"incompatible GLOBAL rejected before activation");
  using(var wrong=new HttpClient(new Transport(Feed(good,sha:new string('0',64)),good)))await Reject(async()=>await PetFirstProvisioning.DownloadAsync(wrong,"999","10.469",App("hash")),"tampered package rejected");
  foreach(var path in new[]{"../outside.dll","lealinfo.db","Extensions/PET/data.db"}){
   byte[] bad=Package(fixture,extra:path);using var wrong=new HttpClient(new Transport(Feed(bad),bad));await Reject(async()=>await PetFirstProvisioning.DownloadAsync(wrong,"999","10.469",App("unsafe")),"forbidden ZIP member rejected: "+path);
  }
  byte[] foreign=Package(original);using(var wrong=new HttpClient(new Transport(Feed(foreign),foreign)))await Reject(async()=>await PetFirstProvisioning.DownloadAsync(wrong,"999","10.469",App("foreign-library")),"Loja binary cannot be relabeled as another client's PET");
  Bind("001");byte[] originalPackage=Package(original,"001","1.3");using(var originalHttp=new HttpClient(new Transport(Feed(originalPackage,"001","1.3"),originalPackage))){
   var staged=await PetFirstProvisioning.DownloadAsync(originalHttp,"001","10.469",App("original-stage"));Check(Hash(File.ReadAllBytes(Path.Combine(staged.Folder,"Extensions/PET/Pet.dll")))==Hash(original),"approved original Loja 1.3 staged byte-for-byte without rebuilding personalization");
  }
  Bind("999");string app=App("clean");byte[] data=RandomNumberGenerator.GetBytes(128);File.WriteAllBytes(Path.Combine(app,"existing-backup.db"),data);var request=Request();
  await PetFirstProvisioning.ApplyAsync(app,request,httpGood,"10.469",point=>{
   if(point=="after-activate"){
    PetRuntime.Load(Path.Combine(app,"Extensions/PET"),"999");PetRuntime.ReportReady();
    Check(PetRuntime.CurrentVersion=="1.0"&&Environment.GetEnvironmentVariable("PET_QA_READY")=="999","actual PDV loader initializes the downloaded licensed test PET");
    Health(app,request);
   }
  });
  string journalPath=Path.Combine(app,".pdv-first-pet/journal.json");
  using(var journal=JsonDocument.Parse(File.ReadAllText(journalPath))) { Check(journal.RootElement.GetProperty("Phase").GetString()=="Committed","first installation committed only after matching process health"); }
  Check(File.ReadAllBytes(Path.Combine(app,"existing-backup.db")).SequenceEqual(data),"existing data and backups unchanged");
  var petBefore=Hash(File.ReadAllBytes(Path.Combine(app,"Extensions/PET/Pet.dll")));
  await Reject(()=>PetFirstProvisioning.ApplyAsync(app,Request(),httpGood,"10.469",_=>{}),"existing PET is never overwritten by first-install provisioning");
  Check(Hash(File.ReadAllBytes(Path.Combine(app,"Extensions/PET/Pet.dll")))==petBefore,"existing personalization bytes preserved");
  string crash=App("crash");var start=new ProcessStartInfo(Environment.ProcessPath!){UseShellExecute=false};foreach(var v in new[]{"--crash",crash,args[0]})start.ArgumentList.Add(v);
  using(var process=Process.Start(start)!){if(!process.WaitForExit(30000)){process.Kill();throw new Exception("Crash test timed out");}Check(process.ExitCode==73,"process interruption injected after atomic PET activation");}
  using(var missing=new HttpClient(new Transport(Feed(good),good,true)))await Reject(()=>PetFirstProvisioning.ApplyAsync(crash,Request(),missing,"10.469",_=>{}),"next launch recovers interrupted first install before retrying channel");
  Check(!Directory.Exists(Path.Combine(crash,"Extensions/PET"))&&Directory.GetDirectories(Path.Combine(crash,".pdv-first-pet"),"failed-*").Length==1,"rollback restores absent-PET state and preserves failed module for evidence");
  Check(routes.Requests.All(u=>!u.Contains("clients/001"))&&routes.Requests.Any(u=>u.Contains("clients/999/pet/version.json")),"authenticated channel selected without cross-client fallback");
  Directory.CreateDirectory("evidence");File.WriteAllText("evidence/pet-first-install.json",JsonSerializer.Serialize(new{Passed=true,Checks,OriginalLojaPetSha256=Hash(original),GlobalVersion="10.469",Transport="in-process HTTPS-shaped test handler; no production requests",ProductionModified=false,ActualGuiLoginTested=false,RealChannelPublished=false},new JsonSerializerOptions{WriteIndented=true}));
 }
}
