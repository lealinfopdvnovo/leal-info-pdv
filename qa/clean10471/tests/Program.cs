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
  using var apk=a.GetManifestResourceStream("LealInfoPDV.MobileUpdate.apk")??throw new Exception("APK missing");
  if(Convert.ToHexString(SHA256.HashData(apk)).ToLowerInvariant()!="d783df2c7e84d2bcb9b93c26a62fe7dd44effa41b60c5ebbf9be9f9cbc567f1c")throw new Exception("APK changed");
  if(a.GetType("LealInfoPDV.Pets.Shared.SyncTray")!=null)throw new Exception("Old hide-window tray must not run");
  Console.WriteLine("PASS actual candidate DLL: RSA-PSS old license contract, dynamic codes, retired rejection, Standard gate, local/Internet QR encoding, cross-serial rejection, unchanged APK. Real phone tests PENDING.");return 0;
 }catch(Exception e){Console.Error.WriteLine(e);return 1;}}
}
