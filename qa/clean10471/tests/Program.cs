using System.Reflection;
using System.Runtime.Loader;
using System.Security.Cryptography;
using System.Text.Json;
class Program {
 const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
 [STAThread] static int Main(string[] args){try{
  var root=Path.GetFullPath(args[1]);AssemblyLoadContext.Default.Resolving+=(_,n)=>{var p=Path.Combine(root,n.Name+".dll");return File.Exists(p)?AssemblyLoadContext.Default.LoadFromAssemblyPath(p):null;};
  var a=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.GetFullPath(args[0]));
  var license=a.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!;
  var net=a.GetType("LealInfoPDV.Network.NetworkLicense",true)!;
  var config=a.GetType("LealInfoPDV.Pets.Shared.MobileConfiguration",true)!;
  var qr=a.GetType("LealInfoPDV.Pets.Shared.PairingQr",true)!;
  var network=a.GetType("LealInfoPDV.Network.NetworkConfiguration",true)!;
  var networkPath=(string)network.GetProperty("PathName",S)!.GetValue(null)!;
  var originalConfig=File.Exists(networkPath)?File.ReadAllBytes(networkPath):null;
  try {
   Directory.CreateDirectory(Path.GetDirectoryName(networkPath)!);
   foreach(var mode in new[]{"local","server","terminal","invalid"}){
    var value=Activator.CreateInstance(network)!;network.GetProperty("Mode")!.SetValue(value,mode);
    network.GetMethod("Save",S)!.Invoke(null,new[]{value});
    var main=(bool)config.GetProperty("IsMainComputer",S)!.GetValue(null)!;
    if(main!=(mode is "local" or "server"))throw new Exception("Terminal role gate failed");
   }
   Console.WriteLine("PASS disk-backed network role: local/server allowed; terminal/invalid refused");
  } finally {if(originalConfig==null)File.Delete(networkPath);else File.WriteAllBytes(networkPath,originalConfig);network.GetMethod("Load",S)!.Invoke(null,null);}
  using var rsa=RSA.Create(2048);
  var serial="EMAIL1-"+new string('a',64);
  foreach(var code in new[]{"009","010","014","987654321","004","006","008"})foreach(var plan in new[]{"standard","plus","pro"}){
   var payload=JsonSerializer.SerializeToUtf8Bytes(new{ServerSerial=serial,ComputerLimit=2,BillingMode="unico",ExpiresUtc=(string?)null,SellerContact="test",Revision=1,LicenseId="fixture",Plan=plan,ClientCode=code,Active=true,AdditionalTerminals=0,ActivationBinding="email-serial-v1",LicensedEmail="fixture@example.invalid",DistributionProfile="universal-v1"});
   var envelope=JsonSerializer.Serialize(new{Payload=Convert.ToBase64String(payload),Signature=Convert.ToBase64String(rsa.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))});
   object? terms=null;
   try {terms=net.GetMethod("Decode",S)!.Invoke(null,new object[]{envelope,serial,rsa.ExportSubjectPublicKeyInfoPem()});}
   catch(TargetInvocationException e) when(e.InnerException is InvalidDataException && new[]{"004","006","008"}.Contains(code)){continue;}
   if(new[]{"004","006","008"}.Contains(code))throw new Exception("Retired code accepted");
   license.GetProperty("Current",S)!.SetValue(null,terms);
   bool allowed=(bool)config.GetMethod("AllowsPlan",S)!.Invoke(null,new object[]{plan})!;
   if(allowed!=(plan!="standard"))throw new Exception("Plan gate");
   foreach(bool internet in new[]{false,true}){
    var result=(string)qr.GetMethod("Payload",S)!.Invoke(null,new object[]{internet?new string('b',32):"192.168.1.10","12345678",internet})!;
    if(!result.StartsWith("LEALPDV|2|"+code+"|"))throw new Exception("QR identity");
    var encoded=qr.GetMethod("Encode",S)!.Invoke(null,new object[]{internet?new string('b',32):"192.168.1.10","12345678",internet});
    if(encoded==null)throw new Exception("Empty QR");
   }
   try {net.GetMethod("Decode",S)!.Invoke(null,new object[]{envelope,"EMAIL1-"+new string('c',64),rsa.ExportSubjectPublicKeyInfoPem()});throw new Exception("Cross serial accepted");}catch(TargetInvocationException e) when(e.InnerException is InvalidDataException){}
  }
  // Exercise the actual replacement method against an isolated Windows protected store.
  var tmp=Path.Combine(Path.GetTempPath(),"pdv-activation-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(tmp);
  try {
   var file=Path.Combine(tmp,"network.license");
   var store=Activator.CreateInstance(net,new object?[]{file,"UNACTIVATED",rsa.ExportSubjectPublicKeyInfoPem()})!;
   var activation=a.GetType("LealInfoPDV.Licensing.EmailSerialActivation",true)!;
   const string email="same@example.invalid";
   const string oldSerial="LEAL-11111111-11111111-11111111-11111111";
   const string newSerial="LEAL-22222222-22222222-22222222-22222222";
   string Finger(string value)=>(string)activation.GetMethod("Fingerprint",S)!.Invoke(null,new object[]{email,value})!;
   string Signed(string code,string key,string plan,long revision,bool active=true){
    var bytes=JsonSerializer.SerializeToUtf8Bytes(new{ServerSerial="EMAIL1-"+Finger(key),ComputerLimit=2,BillingMode="unico",ExpiresUtc=(string?)null,SellerContact="test",Revision=revision,LicenseId="fixture",Plan=plan,ClientCode=code,Active=active,AdditionalTerminals=0,ActivationBinding="email-serial-v1",LicensedEmail=email,DistributionProfile="universal-v1"});
    return JsonSerializer.Serialize(new{Payload=Convert.ToBase64String(bytes),Signature=Convert.ToBase64String(rsa.SignData(bytes,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))});
   }
   const BindingFlags I=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
   net.GetMethod("ActivateEmail",I)!.Invoke(store,new object[]{Signed("009",oldSerial,"standard",100),email,oldSerial});
   var original=File.ReadAllBytes(file);string identity="EMAIL1-"+Finger(oldSerial);
   var replace=net.GetMethod("ReplaceEmailActivation",I)!;
   foreach(var bad in new[]{(Signed("010",newSerial,"pro",1),"other@example.invalid",newSerial,identity),(Signed("010",newSerial,"pro",1),email,oldSerial,identity),(Signed("010",newSerial,"pro",1,false),email,newSerial,identity),(Signed("006",newSerial,"pro",1),email,newSerial,identity),(Signed("010",newSerial,"pro",1),email,newSerial,"EMAIL1-"+new string('f',64))}){
    bool rejected=false;try{replace.Invoke(store,new object[]{bad.Item1,bad.Item2,bad.Item3,bad.Item4});}catch(TargetInvocationException e) when(e.InnerException is InvalidDataException){rejected=true;}
    if(!rejected || !original.SequenceEqual(File.ReadAllBytes(file)))throw new Exception("Invalid switch changed original activation");
   }
   replace.Invoke(store,new object[]{Signed("010",newSerial,"pro",1),email,newSerial,identity});
   var reopened=Activator.CreateInstance(net,new object?[]{file,"EMAIL1-"+Finger(newSerial),rsa.ExportSubjectPublicKeyInfoPem()})!;
   var terms=net.GetProperty("Terms")!.GetValue(reopened)!;
   if((string)terms.GetType().GetProperty("ClientCode")!.GetValue(terms)! != "010" || (string)terms.GetType().GetProperty("Plan")!.GetValue(terms)! != "pro")throw new Exception("Replacement did not survive reload");
   var before=File.ReadAllBytes(file);bool refused=false;
   try{net.GetMethod("ActivateEmail",I)!.Invoke(reopened,new object[]{Signed("009",oldSerial,"standard",101),email,oldSerial});}catch(TargetInvocationException e) when(e.InnerException is InvalidDataException){refused=true;}
   if(!refused || !before.SequenceEqual(File.ReadAllBytes(file)))throw new Exception("Ordinary renewal cross-client protection weakened");
   Console.WriteLine("PASS actual Windows protected store: explicit 009 Standard -> 010 Pro, same email distinct serial, restart reload; wrong email/serial, inactive, retired and stale identity rejected unchanged; normal renewal still rejects other clients. Synthetic fixtures only.");
  } finally {Directory.Delete(tmp,true);}
  using var apk=a.GetManifestResourceStream("LealInfoPDV.MobileUpdate.apk")??throw new Exception("APK missing");
  if(Convert.ToHexString(SHA256.HashData(apk)).ToLowerInvariant()!="d783df2c7e84d2bcb9b93c26a62fe7dd44effa41b60c5ebbf9be9f9cbc567f1c")throw new Exception("APK changed");
  if(a.GetType("LealInfoPDV.Pets.Shared.SyncTray")!=null)throw new Exception("Old hide-window tray must not run");
  Console.WriteLine("PASS actual candidate DLL: RSA-PSS old license contract, dynamic codes, retired rejection, Standard gate, local/Internet QR encoding, cross-serial rejection, unchanged APK. Real phone tests PENDING.");return 0;
 }catch(Exception e){Console.Error.WriteLine(e);return 1;}}
}
