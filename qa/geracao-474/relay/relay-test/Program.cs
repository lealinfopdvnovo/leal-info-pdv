using System.Net;
using System.Net.WebSockets;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using LealInfoPDV.Pets.Shared;
namespace LealInfoPDV.Pets.Shared {
 internal static class MobileConfiguration {
  internal static class Current { internal static string RelayOrigin = ""; }
 }
}
internal static class Program {
 static async Task<int> Main(string[] args) {
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")return 91;
  bool expectRecovery=args[0]=="fixed";string client=args[1];if(client is not ("016" or "017"))return 92;int connections=0,bearers=0;
  using var listener=new HttpListener();using var stop=new CancellationTokenSource(TimeSpan.FromSeconds(24));
  var tcp=new TcpListener(IPAddress.Loopback,0);tcp.Start();int port=((IPEndPoint)tcp.LocalEndpoint).Port;tcp.Stop();
  string origin="http://127.0.0.1:"+port+"/";
  MobileConfiguration.Current.RelayOrigin=origin.TrimEnd('/');
  listener.Prefixes.Add(origin);listener.Start();
  var firstAck=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
  var closeFirst=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
  var recovered=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
  async Task Handle(HttpListenerContext ctx){
   if(!ctx.Request.IsWebSocketRequest){
    byte[] data=Encoding.UTF8.GetBytes("{\"persistent\":true}");
    ctx.Response.ContentType="application/json";await ctx.Response.OutputStream.WriteAsync(data);ctx.Response.Close();return;
   }
   using var ws=(await ctx.AcceptWebSocketAsync(null)).WebSocket;
   int n=Interlocked.Increment(ref connections);
   byte[] buffer=new byte[2048];await ws.ReceiveAsync(buffer,stop.Token);
   await ws.SendAsync(Encoding.UTF8.GetBytes("{\"t\":\"paired\"}"),WebSocketMessageType.Text,true,stop.Token);
   if(n==1){firstAck.TrySetResult();await closeFirst.Task.WaitAsync(stop.Token);ws.Abort();return;}
   recovered.TrySetResult();try{await Task.Delay(Timeout.Infinite,stop.Token);}catch(OperationCanceledException){}
  }
  var server=Task.Run(async()=>{try{while(!stop.IsCancellationRequested){var ctx=await listener.GetContextAsync().WaitAsync(stop.Token);_ = Handle(ctx);}}catch(OperationCanceledException){}catch(HttpListenerException){}});
  try{
   using var cancel=new CancellationTokenSource(TimeSpan.FromSeconds(21));
   await using var host=await RelayHost.StartAsync(IPAddress.Loopback,()=>{
    int count=Interlocked.Increment(ref bearers);
    if(count==2)throw new TargetInvocationException(new IOException("Synthetic transient local credential read"));
    return Task.FromResult<string?>(client+"."+new string('a',64));
   },()=>throw new Exception("Revocation unexpected"),cancel.Token,new string('b',32),new string('c',64));
   await host.PairedAsync();await firstAck.Task;closeFirst.TrySetResult();
   bool didRecover=true;
   try{await recovered.Task.WaitAsync(TimeSpan.FromSeconds(13));}catch(TimeoutException){didRecover=false;}
   if(didRecover!=expectRecovery || bearers<2 || (expectRecovery&&bearers<3))throw new Exception($"Unexpected result recovery={didRecover} attempts={bearers}");
   Console.WriteLine(expectRecovery?"PASS fixed relay reconnects after transient credential exception":"PASS reproduced original relay loop ending after transient credential exception");
   Console.WriteLine("Synthetic client "+client);cancel.Cancel();return 0;
  }catch(Exception e){Console.Error.WriteLine(e);return 1;}
  finally{stop.Cancel();listener.Stop();await server;}
 }
}
