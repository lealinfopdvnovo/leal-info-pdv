"""Build only the dedicated 015 background host; never edit base source or APK."""
from pathlib import Path
import shutil, sys
src=Path("integration/qa/clean10471/shared")
dst=Path(sys.argv[1])
shutil.copytree(src,dst,dirs_exist_ok=True)
def patch(path,old,new):
    p=dst/path;s=p.read_text(encoding="utf-8-sig")
    if s.count(old)!=1: raise ValueError(f"Unexpected source {path}: {old[:80]}")
    p.write_text(s.replace(old,new),encoding="utf-8")
patch("MobileConfiguration.cs",'if (code is "004" or "006" or "008") throw new InvalidDataException("Licença aposentada.");',
      'if (code != "015") throw new InvalidDataException("Sincronizador exclusivo da homologação 015.");')
patch("RelayHost.cs","    bool paired;","    bool paired;\n    internal volatile bool Ready;")
p=dst/"RelayHost.cs";s=p.read_text(encoding="utf-8")
a=s.index("    async Task RunAsync()");b=s.index("    async Task ReceiveAsync(",a)
s=s[:a]+"""    async Task RunAsync()
    {
        int failures=0;
        while(!stop.IsCancellationRequested){
            var started=DateTime.UtcNow;
            try{
                // A transient failure obtaining a renewed bearer or opening a WebSocket
                // must not permanently end the relay while the local listener remains alive.
                if(socket==null){
                    string proof=await bearer()??throw new IOException("Sessão indisponível.");
                    await ConnectAsync(proof);
                }
                using var lease=CancellationTokenSource.CreateLinkedTokenSource(stop.Token);lease.CancelAfter(TimeSpan.FromSeconds(210));
                if(paired)await SendAsync(new {t="paired",persistent=true},lease.Token);
                await ReceiveAsync(lease.Token);
            }catch(Exception e) when(e is not OutOfMemoryException){
                if(!stop.IsCancellationRequested) System.Diagnostics.Trace.WriteLine("Relay 015: "+e.GetType().Name);
            }finally{
                Ready=false;
                foreach(var client in clients.Values)client.Dispose();clients.Clear();socket?.Abort();socket?.Dispose();socket=null;
            }
            if(stop.IsCancellationRequested)break;
            if(DateTime.UtcNow-started>TimeSpan.FromSeconds(60))failures=0;
            failures=Math.Min(failures+1,6);
            try{await Task.Delay(TimeSpan.FromSeconds(Math.Min(30,Math.Pow(2,failures))),stop.Token);}
            catch(OperationCanceledException){break;}
        }
    }
"""+s[b:]
p.write_text(s,encoding="utf-8")
patch("RelayHost.cs",'if(type=="paired"){pairedAck.TrySetResult();continue;}','if(type=="paired"){Ready=true;pairedAck.TrySetResult();continue;}')
patch("MobileSession.cs",'internal static string BackgroundStatus {get;private set;}="LEAL INFO • Aguardando conexão";',
      'static string status="LEAL INFO • Aguardando conexão";\n    static RelayHost? activeRelay;\n    internal static string BackgroundStatus {get=>activeRelay is {Ready:false}?"LEAL INFO • Reconectando internet":status;private set=>status=value;}')
patch("MobileSession.cs",'if(relay!=null)await relay.PairedAsync();\n                BackgroundStatus=', 'if(relay!=null){activeRelay=relay;await relay.PairedAsync();}\n                BackgroundStatus=')
patch("MobileSession.cs",'finally { BackgroundStatus="LEAL INFO • Reconectando";','finally { activeRelay=null; BackgroundStatus="LEAL INFO • Reconectando";')
# Keep apphost / deps / runtime config from installed host. Only a DLL is built.
patch("background/SyncHost.csproj",'<OutputType>WinExe</OutputType>','<OutputType>WinExe</OutputType><UseAppHost>false</UseAppHost>')
print("Prepared isolated 015 background-only repair; activation, DPAPI, query protocol and database source unchanged.")
