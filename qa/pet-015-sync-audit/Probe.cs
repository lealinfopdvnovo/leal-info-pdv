using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Buffers.Binary;
using Microsoft.Data.Sqlite;
static class Probe {
 static async Task<int> Main(string[] args) {
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")return 91;
  try {
   string mode=args[0], root=args[1], ip=args[2];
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
  }catch(Exception e){Console.Error.WriteLine(e.GetType().Name+": "+e.Message);return 1;}
 }
}
