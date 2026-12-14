using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LealInfoPDV.Mobile;

internal sealed class RelayHost : IAsyncDisposable
{
    internal const string BaseOrigin = "https://leal-pdv-mobile.lealinfopdvnovo.workers.dev";
    static string Origin=>BaseOrigin+"/clients/"+MobileSession.ClientCode();
    static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect=false }) { Timeout=TimeSpan.FromSeconds(15),MaxResponseContentBufferSize=65536 };
    readonly Func<Task<string?>> bearer;
    readonly Action revoked;
    readonly IPAddress local;
    readonly CancellationTokenSource stop;
    readonly SemaphoreSlim sending=new(1,1);
    readonly ConcurrentDictionary<string,TcpClient> clients=new();
    ClientWebSocket? socket;
    string hostKey="";
    bool paired;
    internal string HostKey => hostKey;
    Task? running;
    readonly TaskCompletionSource pairedAck=new(TaskCreationOptions.RunContinuationsAsynchronously);
    internal string PairCode {get;private set;}="";
    RelayHost(IPAddress ip,Func<Task<string?>> auth,Action onRevoked,CancellationToken cancel){local=ip;bearer=auth;revoked=onRevoked;stop=CancellationTokenSource.CreateLinkedTokenSource(cancel);}
    internal static async Task<RelayHost> StartAsync(IPAddress ip,Func<Task<string?>> auth,Action onRevoked,CancellationToken cancel,string? savedPair=null,string? savedHost=null)
    {
        var host=new RelayHost(ip,auth,onRevoked,cancel);
        try{
            string proof=await auth()??throw new IOException("Sessão indisponível.");
            bool restore=savedPair!=null && savedHost!=null;
            using var request=new HttpRequestMessage(HttpMethod.Post,Origin+(restore?"/rooms/resume":"/rooms"));
            if(restore){request.Headers.TryAddWithoutValidation("X-Host-Key",savedHost);request.Headers.TryAddWithoutValidation("X-Pair-Key",savedPair);}
            request.Headers.TryAddWithoutValidation("Authorization","Bearer "+proof);
            using var response=await Http.SendAsync(request,cancel);
            if(restore && response.StatusCode==HttpStatusCode.Gone){onRevoked();throw new IOException("Vínculo revogado.");}
            response.EnsureSuccessStatusCode();
            using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancel));
            if(!json.RootElement.TryGetProperty("persistent",out var capability)||!capability.GetBoolean())throw new IOException("Ponte precisa suportar vínculo persistente.");
            host.PairCode=restore?savedPair!:json.RootElement.GetProperty("pair").GetString()??"";
            host.hostKey=restore?savedHost!:json.RootElement.GetProperty("host").GetString()??"";
            host.paired=restore;
            if(!Regex.IsMatch(host.PairCode,"\\A[a-f0-9]{32}\\z")||!Regex.IsMatch(host.hostKey,"\\A[a-f0-9]{64}\\z"))throw new IOException();
            await host.ConnectAsync(proof);host.running=host.RunAsync();return host;
        }catch{await host.DisposeAsync();throw;}
    }
    async Task ConnectAsync(string proof)
    {
        var ws=new ClientWebSocket();ws.Options.SetRequestHeader("Authorization","Bearer "+proof);
        ws.Options.SetRequestHeader("X-Host-Key",hostKey);ws.Options.KeepAliveInterval=TimeSpan.FromSeconds(30);
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop.Token);timeout.CancelAfter(15000);
        try{await ws.ConnectAsync(new Uri(Origin.Replace("https://","wss://")+"/host"),timeout.Token);socket=ws;}
        catch{ws.Dispose();throw;}
    }
    async Task SendAsync(object value,CancellationToken cancel)
    {
        var data=JsonSerializer.SerializeToUtf8Bytes(value);await sending.WaitAsync(cancel);
        try{var ws=socket;if(ws?.State!=WebSocketState.Open)throw new IOException();await ws.SendAsync(new ArraySegment<byte>(data),WebSocketMessageType.Text,true,cancel);}
        finally{sending.Release();}
    }
    internal async Task PairedAsync(){
        await SendAsync(new {t="paired",persistent=true},stop.Token);
        await pairedAck.Task.WaitAsync(TimeSpan.FromSeconds(15),stop.Token);
        paired=true;
    }
    async Task RunAsync()
    {
        int failures=0;
        while(!stop.IsCancellationRequested){
            var started=DateTime.UtcNow;
            try{
                using var lease=CancellationTokenSource.CreateLinkedTokenSource(stop.Token);lease.CancelAfter(TimeSpan.FromSeconds(210));
                if(paired)await SendAsync(new {t="paired",persistent=true},lease.Token);await ReceiveAsync(lease.Token);
            }catch(Exception e) when(e is OperationCanceledException or IOException or WebSocketException or JsonException or InvalidOperationException){}
            catch{if(stop.IsCancellationRequested)break;}
            finally{foreach(var client in clients.Values)client.Dispose();clients.Clear();socket?.Abort();socket?.Dispose();socket=null;}
            if(stop.IsCancellationRequested)break;
            if(DateTime.UtcNow-started>TimeSpan.FromSeconds(60))failures=0;
            failures=Math.Min(failures+1,6);
            try{
                await Task.Delay(TimeSpan.FromSeconds(Math.Min(30,Math.Pow(2,failures))),stop.Token);
                string proof=await bearer()??throw new IOException();await ConnectAsync(proof);
            }catch(Exception e) when(e is OperationCanceledException or IOException or WebSocketException or HttpRequestException){if(stop.IsCancellationRequested)break;}
        }
    }
    async Task ReceiveAsync(CancellationToken cancel)
    {
        byte[] buffer=new byte[32768];
        while(!cancel.IsCancellationRequested){
            using var message=new MemoryStream();WebSocketReceiveResult result;
            do{
                var ws=socket??throw new IOException();result=await ws.ReceiveAsync(new ArraySegment<byte>(buffer),cancel);
                if(result.MessageType==WebSocketMessageType.Close)return;
                if(result.MessageType!=WebSocketMessageType.Text||message.Length+result.Count>91000)throw new IOException();
                message.Write(buffer,0,result.Count);
            }while(!result.EndOfMessage);
            using var json=JsonDocument.Parse(message.ToArray());var root=json.RootElement;
            string type=root.GetProperty("t").GetString()??"";
            if(type=="paired"){pairedAck.TrySetResult();continue;}
            if(type=="revoked"){revoked();stop.Cancel();return;}
            string id=root.GetProperty("id").GetString()??"";
            if(!Regex.IsMatch(id,"\\A[a-f0-9]{32}\\z"))throw new IOException();
            if(type=="open"){
                if(clients.Count>=4||clients.ContainsKey(id))throw new IOException();var client=new TcpClient();
                try{await client.ConnectAsync(local,47826,cancel);if(!clients.TryAdd(id,client))throw new IOException();_ = ReadLocalAsync(id,client,cancel);}
                catch{client.Dispose();await SendAsync(new {t="close",id},cancel);}
            }else if(type=="write"){
                if(!clients.TryGetValue(id,out var client)){await SendAsync(new {t="close",id},cancel);continue;}
                var data=root.GetProperty("data").GetBytesFromBase64();if(data.Length is <1 or >65536)throw new IOException();
                try{await client.GetStream().WriteAsync(data,cancel);await SendAsync(new {t="ack",id,seq=root.GetProperty("seq").GetInt32()},cancel);}
                catch(IOException){client.Dispose();clients.TryRemove(id,out _);await SendAsync(new {t="close",id},cancel);}
            }else if(type=="close"){
                if(clients.TryRemove(id,out var client))client.Dispose();
            }else throw new IOException();
        }
    }
    async Task ReadLocalAsync(string id,TcpClient client,CancellationToken cancel)
    {
        int sequence=0;using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(cancel);lifetime.CancelAfter(90000);
        try{
            byte[] data=new byte[32768];
            while(true){int n=await client.GetStream().ReadAsync(data,lifetime.Token);if(n==0)break;
                await SendAsync(new {t="data",id,seq=sequence++,data=Convert.ToBase64String(data,0,n)},lifetime.Token);}
        }catch(Exception e) when(e is IOException or OperationCanceledException or ObjectDisposedException or WebSocketException){}
        finally{clients.TryRemove(id,out _);client.Dispose();try{await SendAsync(new {t="close",id},cancel);}catch{}}
    }
    public async ValueTask DisposeAsync()
    {
        stop.Cancel();socket?.Abort();foreach(var client in clients.Values)client.Dispose();
        if(running!=null)try{await running;}catch{}socket?.Dispose();
        if(!paired && PairCode.Length==32)await RevokeAsync();
        PairCode=hostKey="";stop.Dispose();
    }
    internal async Task RevokeAsync()
    {
        if(PairCode.Length==32){
            try{using var timeout=new CancellationTokenSource(3000);using var request=new HttpRequestMessage(HttpMethod.Post,Origin+"/tunnel/revoke");
                request.Headers.TryAddWithoutValidation("Authorization","Pair "+PairCode);using var response=await Http.SendAsync(request,timeout.Token);}catch{}
        }
    }
}


