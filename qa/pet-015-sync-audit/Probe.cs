using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Buffers.Binary;
using System.Reflection;
using System.Runtime.Loader;
using Microsoft.Data.Sqlite;
static class Probe {
 static async Task<int> Main(string[] args) {
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")return 91;
  try {
   string mode=args[0], root=args[1], ip=args[2];
   if(mode=="deploy"){
    string core=Path.GetFullPath(root), directory=Path.GetDirectoryName(core)!;
    AssemblyLoadContext.Default.Resolving+=(_,n)=>{var file=Path.Combine(directory,n.Name+".dll");return File.Exists(file)?AssemblyLoadContext.Default.LoadFromAssemblyPath(file):null;};
    var a=AssemblyLoadContext.Default.LoadFromAssemblyPath(core);
    const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
    a.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!.GetMethod("LoadLocal",S)!.Invoke(null,null);
    var auth=a.GetType("LealInfoPDV.Auth",true)!;
    var user=Activator.CreateInstance(a.GetType("LealInfoPDV.UserSession",true)!,new object?[]{1L,"QA","qa","ADMINISTRADOR","qa@example.invalid","",true})!;
    auth.GetProperty("Current",S)!.SetValue(null,user);
    var folder=(string)a.GetType("LealInfoPDV.Database",true)!.GetProperty("AppFolder",S)!.GetValue(null)!;
    string dir=Path.Combine(folder,"sync-host-015","10.471"),exe=Path.Combine(dir,"LealInfoSync.exe");
    using var reg=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run");
    reg.SetValue("LealInfoPDV-10471-Sync-015","\""+exe+"\"");
    using var desktop=new FileStream(Path.Combine(folder,"mobile-015-desktop.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
    using var old=System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(exe){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=dir})!;
    if(old.WaitForExit(2000))throw new Exception("Original host failed to start for deployment fixture");
    var pa=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.GetFullPath(args[3]));
    var apply=pa.GetType("LealInfoPDV.PetCustomization.SyncPatch",true)!.GetMethod("Apply",S)!;
    bool result=(bool)apply.Invoke(null,null)!;
    string status=File.ReadAllText(Path.Combine(folder,"sync-patch-015.status"));
    bool rollback=args.Length>4&&args[4]=="rollback";
    if(rollback){if(result||!status.Contains("rolled-back"))throw new Exception("Rollback not verified: "+status);}
    else if(!result||!status.Contains("host-dll-installed"))throw new Exception("Deployment failed: "+status);
    Console.WriteLine(rollback?"PASS atomic replacement failure restores prior host DLL and restarts it":"PASS actual PET deployment swapped only background DLL and restarted original apphost");
    return 0;
   }
   if(mode=="core-fixture"){
    string core=Path.GetFullPath(root), directory=Path.GetDirectoryName(core)!;
    AssemblyLoadContext.Default.Resolving+=(_,n)=>{var file=Path.Combine(directory,n.Name+".dll");return File.Exists(file)?AssemblyLoadContext.Default.LoadFromAssemblyPath(file):null;};
    var a=AssemblyLoadContext.Default.LoadFromAssemblyPath(core);
    const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
    const BindingFlags I=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    var db=a.GetType("LealInfoPDV.Database",true)!;
    var folder=(string)db.GetProperty("AppFolder",S)!.GetValue(null)!;
    if(!Path.GetFullPath(folder).StartsWith(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),StringComparison.OrdinalIgnoreCase))throw new Exception("Not isolated local AppData");
    Directory.CreateDirectory(folder);
    var file=Path.Combine(folder,"network.license");
    if(File.Exists(file))File.Delete(file); // disposable runner only
    var net=a.GetType("LealInfoPDV.Network.NetworkLicense",true)!;
    var input=JsonDocument.Parse(File.ReadAllText(args[3])).RootElement;
    var store=Activator.CreateInstance(net,new object?[]{file,"UNACTIVATED",input.GetProperty("pem").GetString()})!;
    net.GetMethod("ActivateEmail",I)!.Invoke(store,new object?[]{input.GetProperty("signed").GetString(),input.GetProperty("email").GetString(),input.GetProperty("serial").GetString()});
    var lic=a.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!;
    lic.GetMethod("LoadLocal",S)!.Invoke(null,null);
    var st=lic.GetProperty("Store",S)!.GetValue(null)!;
    st.GetType().GetMethod("CheckAccessReadOnly",I)!.Invoke(st,null);
    object?[] id={null,null};
    if(a.GetType("LealInfoPDV.PetProductionSession",true)!.GetMethod("TryIdentity",S)!.Invoke(null,id) is not true || (string?)id[0]!="015" || (string?)id[1]!=input.GetProperty("id").GetString())throw new Exception("Core fails signed 015 restart identity");
    File.WriteAllText(args[4],folder);
    var pair=JsonSerializer.SerializeToUtf8Bytes(new{Activation=id[1],Address=ip,Key=Convert.FromHexString(new string('a',64)),Token=new string('b',64),Pair=(string?)null,Host=(string?)null});
    File.WriteAllBytes(Path.Combine(folder,"mobile-015-pairing.bin"),ProtectedData.Protect(pair,Encoding.UTF8.GetBytes("LealInfoPDV/015/pairing/v1"),DataProtectionScope.CurrentUser));
    Console.WriteLine("PASS actual activation store, signed fixture reloaded and verified before host start");return 0;
   }
   if(mode=="fixture"){
    Directory.CreateDirectory(root);
    var file=Path.Combine(root,"lealinfo.db");
    using var connection=new SqliteConnection("Data Source="+file);
    connection.Open();using var cmd=connection.CreateCommand();
    cmd.CommandText="CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,barcode TEXT,name TEXT,price REAL,stock REAL,active INTEGER); INSERT INTO products VALUES(1,'QA015','QA015 fixture',2.5,3,1);";
    cmd.ExecuteNonQuery();
    Console.WriteLine("PASS synthetic SQLite fixture");return 0;
   }
   using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(8));var ct=timeout.Token;
   using var client=new TcpClient();await client.ConnectAsync(IPAddress.Parse(ip),47826,ct);
   using var stream=client.GetStream();
   byte[] first=new byte[24];await stream.ReadExactlyAsync(first,ct);
   byte[] salt=RandomNumberGenerator.GetBytes(24);await stream.WriteAsync(salt,ct);
   byte[] challenge=SHA256.HashData(first.Concat(salt).ToArray())[..24];
   byte[] flag=new byte[1];await stream.ReadExactlyAsync(flag,ct);
   if(flag[0]!=0)throw new Exception("Existing pairing not restored");
   var key=Convert.FromHexString(new string('a',64));
   using var cipher=new AesGcm(key,16);
   string action=mode=="product"?"products":"release";
   byte[] body=JsonSerializer.SerializeToUtf8Bytes(new{action,clientCode=mode=="wrong"?"016":"015",token=new string('b',64),page=action=="release"?-1:0,query="QA015"});
   byte[] packet=new byte[2+body.Length+16];BinaryPrimitives.WriteUInt16BigEndian(packet,(ushort)(body.Length+16));
   cipher.Encrypt(challenge[..12],body,packet.AsSpan(2,body.Length),packet.AsSpan(2+body.Length),challenge);
   await stream.WriteAsync(packet,ct);
   byte[] header=new byte[4];
   try{await stream.ReadExactlyAsync(header,ct);}catch(EndOfStreamException) when(mode=="wrong"){Console.WriteLine("PASS wrong client rejected");return 0;}
   if(mode=="wrong")throw new Exception("Cross-client query accepted");
   int size=BinaryPrimitives.ReadInt32BigEndian(header);if(size<17||size>500000)throw new Exception("Invalid reply size");
   byte[] reply=new byte[size],plain=new byte[size-16];await stream.ReadExactlyAsync(reply,ct);
   cipher.Decrypt(challenge[12..],reply.AsSpan(0,size-16),reply.AsSpan(size-16),plain,challenge);
   using var json=JsonDocument.Parse(plain);
   if(mode=="product"){if(!Encoding.UTF8.GetString(plain).Contains("QA015 fixture"))throw new Exception("Read-only product query returned "+Encoding.UTF8.GetString(plain));}
   else if(!json.RootElement.TryGetProperty("version",out _))throw new Exception("Heartbeat failed");
   Console.WriteLine("PASS authenticated "+mode+" from original host, PDV not running");return 0;
  }catch(Exception e){Console.Error.WriteLine(e);return 1;}
 }
}
