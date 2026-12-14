using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
using System.Security.Cryptography;
using Mono.Cecil;
class Probe {
[STAThread] static int Main(string[] args) {
 string root=Path.GetFullPath(args[0]), folder=Path.Combine(root,"Extensions","PET");
 AssemblyLoadContext.Default.Resolving += (ctx,name) => {
 var p=Path.Combine(root,name.Name+".dll"); return File.Exists(p)?ctx.LoadFromAssemblyPath(p):null; };
 var core=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(root,"LealInfoPDV.dll"));
 if(args[1]=="1.20") {
 var path=Path.Combine(folder,"Pet.dll");
 using(var a=AssemblyDefinition.ReadAssembly(path)) {
 var v=a.CustomAttributes.Single(x=>x.AttributeType.FullName=="System.Reflection.AssemblyMetadataAttribute" && (string)x.ConstructorArguments[0].Value=="PetVersion");
 v.ConstructorArguments[1]=new CustomAttributeArgument(a.MainModule.TypeSystem.String,"1.20");
 a.Write(path+".new");
 }
 File.Move(path+".new",path,true);
 var mp=Path.Combine(folder,"manifest.json"); var m=JsonNode.Parse(File.ReadAllText(mp))!;
 m["Version"]="1.20"; m["Sha256"]=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))).ToLowerInvariant();
 File.WriteAllText(mp,m.ToJsonString());
 }
 var rt=core.GetType("LealInfoPDV.PetRuntime",true)!;
 var flags=BindingFlags.Static|BindingFlags.NonPublic|BindingFlags.Public;
 try {
 rt.GetMethod("Load",flags)!.Invoke(null,new object[]{folder,"009"});
 if(args[1]!="1.20") throw new Exception("2.1 unexpectedly accepted");
 if((string?)rt.GetProperty("CurrentVersion",flags)!.GetValue(null)!="1.20")throw new Exception("Version mismatch");
 Console.WriteLine("PASS ORIGINAL GLOBAL: loaded actual PET DLL with manifest + metadata 1.20");
 } catch(TargetInvocationException e) {
 if(args[1]!="2.1" || e.InnerException is not InvalidDataException ||
 e.InnerException.Message!="Identidade, versão ou contrato PET incompatível.")throw;
 Console.WriteLine("PASS ORIGINAL GLOBAL: 2.1 rejected: "+e.InnerException.Message);
 }
 return 0;
}}
