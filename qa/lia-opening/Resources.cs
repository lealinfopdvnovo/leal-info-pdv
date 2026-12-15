using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;
using var stream=File.OpenRead(args[0]);
using var pe=new PEReader(stream);
var md=pe.GetMetadataReader();
var data=pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress);
Directory.CreateDirectory(args[1]);
var hashes=new SortedDictionary<string,string>();
foreach(var h in md.ManifestResources) {
 var r=md.GetManifestResource(h); if(!r.Implementation.IsNil)continue;
 string n=md.GetString(r.Name);
 var br=data.GetReader((int)r.Offset,data.Length-(int)r.Offset);
 var bytes=br.ReadBytes(br.ReadInt32());
 hashes.Add(n,Convert.ToHexString(SHA256.HashData(bytes)));
 File.WriteAllBytes(Path.Combine(args[1],Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(n)))+".bin"),bytes);
 if(n=="LealInfoPDV.SyncHost.zip" || n=="LealInfoPDV.MobileUpdate.apk" || n.EndsWith("Notifier.exe",StringComparison.OrdinalIgnoreCase))
   File.WriteAllBytes(Path.Combine(args[1],n),bytes);
}
File.WriteAllText(Path.Combine(args[1],"resource-hashes.json"),JsonSerializer.Serialize(hashes,new JsonSerializerOptions { WriteIndented=true }));
if(args.Length>2) {
 var t=md.TypeDefinitions.Select(h=>md.GetTypeDefinition(h)).Single(t=>md.GetString(t.Namespace)=="LealInfoPDV" && md.GetString(t.Name)=="Program");
 var main=t.GetMethods().Select(h=>md.GetMethodDefinition(h)).Single(m=>md.GetString(m.Name)=="Main");
 var il=pe.GetMethodBody(main.RelativeVirtualAddress).GetILBytes()!;
 // The constructor token must not appear in Main; check actual metadata member references and method definitions.
 foreach(var h in md.TypeDefinitions) {
  var type=md.GetTypeDefinition(h);if(md.GetString(type.Name)!="SplashForm")continue;
  foreach(var mh in type.GetMethods()) {
   var method=md.GetMethodDefinition(mh);if(md.GetString(method.Name)!=".ctor")continue;
   var token=System.Reflection.Metadata.Ecma335.MetadataTokens.GetToken(mh);
   byte[] pattern=[0x73,..BitConverter.GetBytes(token)];
   if(il.AsSpan().IndexOf(pattern)>=0)throw new Exception("Private SplashForm constructor still called by Program.Main");
  }
 }
 Console.WriteLine("PASS: compiled Program.Main does not construct private SplashForm");
}
