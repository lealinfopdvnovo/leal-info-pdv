using LealInfoPDV.Network;
using LealInfoPDV.Licensing;
using System.Security.Cryptography;
using System.Text.Json;

void Check(bool ok,string message) {if(!ok)throw new Exception(message); Console.WriteLine("PASS: "+message);}
var folder=Path.Combine(Path.GetTempPath(),"leal-transition-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(folder);
try
{
 using var key=RSA.Create(2048);
 var pub=key.ExportSubjectPublicKeyInfoPem();
 const string hardware="HARDWARE-DESTE-PC",legacy="WINDOWS-DESTE-PC";
 string Signed(string serial)
 {
  var terms=new LicenseTerms(serial,2,"unico",null,"",1,"qa-001","pro","001",true,0);
  var bytes=JsonSerializer.SerializeToUtf8Bytes(terms);
  return JsonSerializer.Serialize(new SignedLicense(Convert.ToBase64String(bytes),Convert.ToBase64String(key.SignData(bytes,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))));
 }
 foreach(var serial in new[]{hardware,legacy})
 {
  var file=Path.Combine(folder,serial);
  var activated=new NetworkLicense(file,serial,pub);activated.Activate(Signed(serial));
  var original=File.ReadAllBytes(file);
  var previousFails=false;
  if(serial==hardware)
  {
   try{new NetworkLicense(file,legacy,pub).CheckAccess();}catch(InvalidDataException){previousFails=true;}
   Check(previousFails,"Reproduzido: runtime antigo rejeita licença emitida pelo setup de hardware");
  }
  for(var restart=0;restart<3;restart++)
  {
   var selected=LocalLicensedIdentity.Resolve(file,hardware,legacy,pub);
   Check(selected==serial,"Serial licenciado preservado no reinício "+restart);
   var upgraded=new NetworkLicense(file,selected,pub);upgraded.CheckAccessReadOnly();
   Check(upgraded.Terms.ClientCode=="001" && upgraded.Terms.Plan=="pro" && upgraded.Terms.ExpiresUtc==null,"Cliente, plano e vitaliciedade preservados");
  }
  Check(original.SequenceEqual(File.ReadAllBytes(file)),"Arquivo de licença não regravado na resolução do serial");
 }
 var wrong=Path.Combine(folder,"other");new NetworkLicense(wrong,"OUTRO-PC",pub).Activate(Signed("OUTRO-PC"));
 var refused=false;try{LocalLicensedIdentity.Resolve(wrong,hardware,legacy,pub);}catch(InvalidDataException){refused=true;}
 Check(refused,"Licença de outro computador recusada sem adotar serial arbitrário");
 Check(LocalLicensedIdentity.Resolve(Path.Combine(folder,"new"),hardware,legacy,pub)==hardware,"Instalação nova continua emitindo serial de hardware");
 Console.WriteLine("Prova de compatibilidade do licenciamento em Windows; não equivale a atualização física do computador da Loja.");
}
finally{Directory.Delete(folder,true);}
