using System.Text.Json;
using LealInfoPDV.Network;
using LealInfoPDV.Licensing;
using var fixture=JsonDocument.Parse(File.ReadAllText(args[0]));
string Field(string name)=>fixture.RootElement.GetProperty(name).GetString()!;
var email=Field("email");var serial=Field("serial");var key=Field("publicKey");var signed=Field("signedLicense");
var fingerprint=EmailSerialActivation.Fingerprint(email,serial);
var terms=EmailSerialActivation.Validate(signed,email,fingerprint,key);
void Check(bool ok,string label){if(!ok)throw new Exception(label);Console.WriteLine("PASS "+label);}
Check(terms.Plan=="standard"&&terms.BillingMode=="unico"&&terms.ExpiresUtc==null,"Standard lifetime terms from actual JavaScript signer");
Check(terms.ComputerLimit==2&&terms.AdditionalTerminals==0&&terms.TotalComputers==2,"Existing PDV network contract preserved without extra terminals");
var dir=Directory.CreateTempSubdirectory("hotmart-license-compatibility-");
try {
 var path=Path.Combine(dir.FullName,"network.license");
 var store=new NetworkLicense(path,"SYNTHETIC-HARDWARE-NOT-BINDING",key);
 store.ActivateEmail(signed,email,serial);store.CheckAccess();
 Check(store.Terms.ClientCode=="999","Actual Windows license store accepts candidate envelope");
 var restored=new NetworkLicense(path,EmailSerialActivation.ResolveLocalIdentity(path,key),key);restored.CheckAccess();
 Check(restored.Terms==terms,"Actual DPAPI persistence and reload preserve license");
} finally{dir.Delete(true);}
Console.WriteLine("Windows compatibility PASS. No live credentials, clients, mail or feeds used.");
