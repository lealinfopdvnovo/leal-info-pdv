using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text;
using System.Security.Cryptography;
class Program {
 const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
 [STAThread] static int Main(string[] args){try { Run(args).GetAwaiter().GetResult();return 0;}catch(Exception e){Console.WriteLine("FAIL "+e.GetType().Name+" / "+e.InnerException?.GetType().Name);return 1;}}
 static async Task Run(string[] args){
 var root=Path.GetFullPath(args[0]);AssemblyLoadContext.Default.Resolving+=(_,n)=>{var p=Path.Combine(root,n.Name+".dll");return File.Exists(p)?AssemblyLoadContext.Default.LoadFromAssemblyPath(p):null;};
 var a=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(root,"LealInfoPDV.dll"));
 var type=a.GetType("LealInfoPDV.Licensing.EmailSerialActivation",true)!;
 var config=a.GetType("LealInfoPDV.Pets.Shared.MobileConfiguration",true)!;
 var license=a.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!;
 var qr=a.GetType("LealInfoPDV.Pets.Shared.PairingQr",true)!;
 using var pairs=JsonDocument.Parse(File.ReadAllText(args[1]));
 using var http=new HttpClient{Timeout=TimeSpan.FromSeconds(40)};
 foreach(var row in pairs.RootElement.EnumerateArray()){
 var code=row.GetProperty("code").GetString()!;var email=row.GetProperty("email").GetString()!;var serial=row.GetProperty("serial").GetString()!;
 // EXACT shipped DLL activation path, public Firestore read, original embedded seller key.
 var task=(Task)type.GetMethod("LookupAsync",S)!.Invoke(null,new object[]{email,serial,CancellationToken.None})!;
 await task;var signed=(string)task.GetType().GetProperty("Result")!.GetValue(task)!;
 var id=(string)type.GetMethod("Fingerprint",S)!.Invoke(null,new object[]{email,serial})!;
 var terms=type.GetMethod("Validate",S)!.Invoke(null,new object?[]{signed,email,id,null})!;
 var actual=(string)terms.GetType().GetProperty("ClientCode")!.GetValue(terms)!;
 if(actual!=code)throw new InvalidDataException();
 license.GetProperty("Current",S)!.SetValue(null,terms);
 foreach(var internet in new[]{false,true}){
 var payload=(string)qr.GetMethod("Payload",S)!.Invoke(null,new object[]{internet?new string('b',32):"192.168.1.10","12345678",internet})!;
 if(!payload.StartsWith("LEALPDV|2|"+code+"|"))throw new InvalidDataException();
 }
 Console.WriteLine("PASS "+code+": shipped activation LookupAsync + original RSA-PSS validation + QR identity local/Internet.");
 var response=await http.PostAsync("https://leal-pdv-mobile.lealinfopdvnovo.workers.dev/host-session",new StringContent(JsonSerializer.Serialize(new{email,serial,clientCode=code}),Encoding.UTF8,"application/json"));
 if(!response.IsSuccessStatusCode){Console.WriteLine("FAIL "+code+": host-session HTTP "+(int)response.StatusCode);throw new InvalidDataException();}
 using var doc=JsonDocument.Parse(await response.Content.ReadAsStringAsync());
 if(doc.RootElement.GetProperty("clientCode").GetString()!=code||doc.RootElement.GetProperty("activationId").GetString()!=id||string.IsNullOrEmpty(doc.RootElement.GetProperty("token").GetString()))throw new InvalidDataException();
 Console.WriteLine("PASS "+code+": live host-session 200 and activation/code match; no room or pairing changes.");
 }
 Console.WriteLine("Physical UI activation, pairing and 4G queries PENDING. No license/catalog/feed/deployment modified.");
 }
}

// Re-run unchanged shipped installer after host identity fix 8a333f07-8598-494f-a387-dfbd3156c246.
