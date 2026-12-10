using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text.Json;
using LealInfo.Components;
using LealInfoPDV.Licensing;

namespace LealInfoPDV;

// First installation only. Existing PET/update/rollback workers remain unchanged.
internal static class PetFirstProvisioning
{
    const string FeedRoot="https://raw.githubusercontent.com/lealinfopdvnovo/leal-info-pdv-updates/main/";
    const int PackageLimit=32*1024*1024;
    internal sealed record Request(string SignedLicense,string ServerSerial,string Identity,string Nonce,int ParentPid,long ParentStarted,string ParentSid);
    internal sealed record State(string Phase,string Identity,string Version,string Nonce,string ModuleHash,string ManifestHash,int ParentPid,long ParentStarted);
    static Process? helper;
    static Request? ticket;
    static string? requestFolder;
    static string StateRoot(string app)=>Path.Combine(app,".pdv-first-pet");
    static string Target(string app)=>Path.Combine(app,"Extensions","PET");
    static bool LegacyCapsule(string app)
    {
        string path=Path.Combine(app,"LealInfoPDV.exe");if(!File.Exists(path))return false;
        using var f=File.OpenRead(path);if(f.Length<56)return false;f.Position=f.Length-16;var magic=new byte[16];f.ReadExactly(magic);
        return magic.AsSpan().SequenceEqual(System.Text.Encoding.ASCII.GetBytes("LEAL-PET-BOOT-01"));
    }
    static string Hash(string path)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path)));
    static void NoLink(string path)
    {
        for(var p=new DirectoryInfo(Path.GetFullPath(path));p!=null;p=p.Parent)
            if(p.Exists&&(p.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException("Caminho PET redirecionado.");
        if(File.Exists(path)&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException("Arquivo PET redirecionado.");
    }
    static bool Fixture(string app)=>Environment.GetEnvironmentVariable("GITHUB_ACTIONS")=="true"&&
        !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("RUNNER_TEMP"))&&
        Path.GetFullPath(app).StartsWith(Path.GetFullPath(Environment.GetEnvironmentVariable("RUNNER_TEMP")!).TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)&&File.Exists(Path.Combine(app,"QA-ISOLATED"));
    static void Protected(string app)
    {
        NoLink(app);
        string root=Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)).TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
        if(!Path.GetFullPath(app).StartsWith(root,StringComparison.OrdinalIgnoreCase)&&!Fixture(app))throw new InvalidOperationException("O PET exige a instalação protegida do programa.");
    }
    static bool Alive(int pid,long started,string app)
    {
        try{using var p=Process.GetProcessById(pid);return !p.HasExited&&p.StartTime.ToUniversalTime().Ticks==started&&
            (Fixture(app)||Path.GetFullPath(p.MainModule!.FileName!).Equals(Path.Combine(Path.GetFullPath(app),"LealInfoPDV.exe"),StringComparison.OrdinalIgnoreCase));}catch{return false;}
    }
    static void Save(string path,State state)
    {
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){JsonSerializer.Serialize(f,state);f.Flush(true);}
        File.Move(temp,path,true);
    }
    static State? ReadState(string app)
    {
        string path=Path.Combine(StateRoot(app),"journal.json");NoLink(path);
        if(!File.Exists(path))return null;
        using var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);
        return JsonSerializer.Deserialize<State>(file)??throw new InvalidDataException("Diário PET inválido.");
    }
    static void ValidateRequest(Request r,string app)
    {
        if(!ClientUpdateIdentity.IsValidClientCode(r.Identity)||!System.Text.RegularExpressions.Regex.IsMatch(r.Nonce,@"\A[a-f0-9]{32}\z")||r.ParentPid<=0||!Alive(r.ParentPid,r.ParentStarted,app))throw new InvalidDataException("Solicitação PET sem processo autorizado.");
        var current=InstallationLicense.Current;
        if(current is null||!InstallationLicense.IsActivated(current)||!current.Active||current.ClientCode!=r.Identity||current.ServerSerial!=r.ServerSerial||current.ExpiresUtc<=DateTimeOffset.UtcNow)throw new InvalidDataException("A licença não autoriza este PET.");
        if(!new SecurityIdentifier(r.ParentSid).IsAccountSid())throw new InvalidDataException("Proprietário da instalação inválido.");
    }
    internal static async Task<byte[]> ReadBounded(HttpResponseMessage response,int limit,CancellationToken token)
    {
        response.EnsureSuccessStatusCode();
        if(response.Content.Headers.ContentLength>limit)throw new InvalidDataException("Download PET excede o limite.");
        using var input=await response.Content.ReadAsStreamAsync(token);using var output=new MemoryStream();var buffer=new byte[81920];int n;
        while((n=await input.ReadAsync(buffer,token))>0){if(output.Length+n>limit)throw new InvalidDataException("Download PET excede o limite.");output.Write(buffer,0,n);}
        return output.ToArray();
    }
    internal static async Task<Staged> DownloadAsync(HttpClient http,string identity,string global,string staging,CancellationToken token=default)
    {
        var current=InstallationLicense.Current;
        if(!ClientUpdateIdentity.IsValidClientCode(identity)||current is null||!InstallationLicense.IsActivated(current)||!current.Active||current.ClientCode!=identity||current.ExpiresUtc<=DateTimeOffset.UtcNow)throw new InvalidDataException("Ative a licença antes de obter o PET.");
        using var response=await http.GetAsync(FeedRoot+"clients/"+identity+"/pet/version.json",HttpCompletionOption.ResponseHeadersRead,token);
        if(response.StatusCode==HttpStatusCode.NotFound)throw new InvalidDataException("O PET autorizado ainda não foi disponibilizado no canal deste cliente. Nenhuma personalização de outro cliente foi instalada.");
        var bytes=await ReadBounded(response,16384,token);using var json=JsonDocument.Parse(bytes);var d=json.RootElement;
        if(d.GetProperty("SchemaVersion").GetInt32()!=2||d.GetProperty("Component").GetString()!="PET"||d.GetProperty("TargetClientCode").GetString()!=identity)throw new InvalidDataException("Canal PET não corresponde à licença.");
        var release=new Release(ComponentKind.PET,d.GetProperty("Version").GetString()!,identity,d.GetProperty("Sha256").GetString()!,d.GetProperty("PackageUrl").GetString()!,d.GetProperty("MinGlobalVersion").GetString(),d.GetProperty("MaxGlobalVersionExclusive").GetString(),d.GetProperty("PetApiVersion").GetInt32());
        if(release.MinGlobalVersion is null||release.MaxGlobalVersionExclusive is null)throw new InvalidDataException("Compatibilidade do primeiro PET ausente.");
        IndependentUpdater.ValidateManifest(release,identity);
        IndependentUpdater.ValidateCompatibility(global,release.MinGlobalVersion,release.MaxGlobalVersionExclusive);
        var staged=await IndependentUpdater.StageAsync(release,identity,staging,async(uri,ct)=>{
            using var package=await http.GetAsync(uri,HttpCompletionOption.ResponseHeadersRead,ct);
            return await ReadBounded(package,PackageLimit,ct);
        },token);
        try{ValidateMetadata(Path.Combine(staged.Folder,"Extensions","PET","Pet.dll"),identity,release.Version);return staged;}
        catch{Directory.Delete(staged.Folder,true);throw;}
    }
    internal static void ValidateMetadata(string path,string identity,string version)
    {
        using var file=File.OpenRead(path);using var pe=new PEReader(file);
        var reader=pe.GetMetadataReader();var values=new Dictionary<string,string?>();
        foreach(var handle in reader.GetAssemblyDefinition().GetCustomAttributes()){
            var a=reader.GetCustomAttribute(handle);string? name=null,space=null;
            if(a.Constructor.Kind==HandleKind.MemberReference){var m=reader.GetMemberReference((MemberReferenceHandle)a.Constructor);if(m.Parent.Kind==HandleKind.TypeReference){var t=reader.GetTypeReference((TypeReferenceHandle)m.Parent);name=reader.GetString(t.Name);space=reader.GetString(t.Namespace);}}
            if(name!="AssemblyMetadataAttribute"||space!="System.Reflection")continue;
            var blob=reader.GetBlobReader(a.Value);if(blob.ReadUInt16()!=1)throw new InvalidDataException("Metadado PET inválido.");
            string? key=blob.ReadSerializedString(),value=blob.ReadSerializedString();
            if(key is "PetIdentity" or "PetVersion"){if(!values.TryAdd(key,value))throw new InvalidDataException("Identidade PET duplicada.");}
        }
        if(!values.TryGetValue("PetIdentity",out var id)||id!=identity||!values.TryGetValue("PetVersion",out var v)||v!=version)throw new InvalidDataException("A biblioteca PET pertence a outro cliente ou versão.");
    }
    static void Recover(string app,State previous)
    {
        if(previous.Phase is "Committed" or "Recovered")return;
        if(Alive(previous.ParentPid,previous.ParentStarted,app))throw new InvalidOperationException("A primeira instalação PET ainda está em andamento.");
        string target=Target(app);NoLink(target);
        if(Directory.Exists(target)){
            if(Hash(Path.Combine(target,"Pet.dll"))!=previous.ModuleHash||Hash(Path.Combine(target,"manifest.json"))!=previous.ManifestHash)throw new InvalidDataException("O PET pendente foi alterado. Os arquivos foram preservados para conferência.");
            Directory.Move(target,Path.Combine(StateRoot(app),"failed-"+previous.Nonce));
        }
        Save(Path.Combine(StateRoot(app),"journal.json"),previous with{Phase="Recovered"});
    }
    // Injectable transport/checkpoints exist only for tests in marked runner directories.
    internal static async Task ApplyAsync(string app,Request request,HttpClient http,string global,Action<string>? checkpoint=null)
    {
        app=Path.GetFullPath(app).TrimEnd(Path.DirectorySeparatorChar);Protected(app);ValidateRequest(request,app);
        if(checkpoint!=null&&!Fixture(app))throw new InvalidOperationException("Test checkpoint refused");
        string root=StateRoot(app);NoLink(root);Directory.CreateDirectory(root);
        using var gate=new FileStream(Path.Combine(root,"operation.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        var previous=ReadState(app);
        if(previous is not null&&previous.Phase is not ("Committed" or "Recovered")){
            if(previous.Identity!=request.Identity)throw new InvalidDataException("Recuperação PET pertence a outro cliente.");
            Recover(app,previous);
        }
        string target=Target(app);NoLink(target);
        if(Directory.Exists(target)||File.Exists(target))throw new InvalidDataException("PET existente preservado; o primeiro provisionamento não substitui personalizações.");
        string staging=Path.Combine(root,"download-"+request.Nonce);Directory.CreateDirectory(staging);
        State? state=null;
        try{
            var staged=await DownloadAsync(http,request.Identity,global,staging);
            string source=Path.Combine(staged.Folder,"Extensions","PET");
            state=new State("Pending",request.Identity,staged.Release.Version,request.Nonce,Hash(Path.Combine(source,"Pet.dll")),Hash(Path.Combine(source,"manifest.json")),request.ParentPid,request.ParentStarted);
            Save(Path.Combine(root,"journal.json"),state);
            string health=Path.Combine(root,"health-"+request.Nonce+".json");
            using(var file=new FileStream(health,FileMode.CreateNew,FileAccess.Write,FileShare.Read)){file.Flush(true);}
            var info=new FileInfo(health);var acl=info.GetAccessControl();acl.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(request.ParentSid),FileSystemRights.Write,AccessControlType.Allow));info.SetAccessControl(acl);
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);NoLink(target);
            checkpoint?.Invoke("before-activate");Directory.Move(source,target);
            File.WriteAllText(Path.Combine(root,"prepared-"+request.Nonce+".ready"),request.Nonce);
            checkpoint?.Invoke("after-activate");
            var deadline=DateTime.UtcNow.AddSeconds(60);
            while(DateTime.UtcNow<deadline&&Alive(request.ParentPid,request.ParentStarted,app)){
                try{
                    NoLink(health);using var stream=new FileStream(health,FileMode.Open,FileAccess.Read,FileShare.ReadWrite);
                    using var proof=JsonDocument.Parse(stream);var p=proof.RootElement;
                    if(p.GetProperty("Nonce").GetString()==request.Nonce&&p.GetProperty("Identity").GetString()==request.Identity&&p.GetProperty("Version").GetString()==state.Version&&p.GetProperty("Pid").GetInt32()==request.ParentPid&&p.GetProperty("StartedTicks").GetInt64()==request.ParentStarted&&Hash(Path.Combine(target,"Pet.dll"))==state.ModuleHash&&Hash(Path.Combine(target,"manifest.json"))==state.ManifestHash){Save(Path.Combine(root,"journal.json"),state with{Phase="Committed"});return;}
                }catch(Exception ex)when(ex is JsonException or IOException or KeyNotFoundException or InvalidOperationException){}
                await Task.Delay(100);
            }
            throw new InvalidOperationException("O PDV não confirmou o carregamento do primeiro PET. A instalação será recuperada antes da próxima abertura.");
        }catch{
            // Never remove a module while the authenticated caller may have it loaded.
            // On next launch Recover checks process identity and exact hashes first.
            if(state is not null&&!Alive(state.ParentPid,state.ParentStarted,app))Recover(app,state);
            throw;
        }finally{try{Directory.Delete(staging,true);}catch(IOException){}}
    }
    internal static bool HandleCommand(string[] args)
    {
        if(args.Length!=3||args[1]!="--pet-first-install")return false;
        try{
            string app=AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);Protected(app);
            var path=Path.GetFullPath(args[2]);NoLink(path);if(new FileInfo(path).Length>65536)throw new InvalidDataException("Solicitação PET inválida.");
            var request=JsonSerializer.Deserialize<Request>(File.ReadAllText(path))??throw new InvalidDataException("Solicitação PET ausente.");
            InstallationLicense.AcceptServer(request.SignedLicense,request.ServerSerial);
            using var http=new HttpClient{Timeout=TimeSpan.FromSeconds(30)};
            ApplyAsync(app,request,http,UpdateManager.CurrentVersion).GetAwaiter().GetResult();
            Environment.ExitCode=0;
        }catch(Exception ex){
            Environment.ExitCode=1;
            try{string root=StateRoot(AppContext.BaseDirectory);Directory.CreateDirectory(root);File.WriteAllText(Path.Combine(root,"first-error.txt"),ex.Message);}catch{}
        }
        return true;
    }
    internal static void EnsurePresent()
    {
        string app=AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);var old=ReadState(app);
        if(old is null&&LegacyCapsule(app))return; // Existing initial migration remains owned by its original worker.
        if(old is not null&&old.Phase is not ("Committed" or "Recovered")&&Alive(old.ParentPid,old.ParentStarted,app))throw new InvalidOperationException("A preparação PET ainda está em andamento em outra abertura do PDV.");
        if((old is null||old.Phase is "Committed" or "Recovered")&&File.Exists(Path.Combine(Target(app),"manifest.json")))return;
        var terms=InstallationLicense.Current??throw new InvalidDataException("Ative a licença do cliente.");
        var signed=InstallationLicense.ProvisioningProof??InstallationLicense.Store?.SignedText??throw new InvalidDataException("Licença validada ausente.");
        using var parent=Process.GetCurrentProcess();
        ticket=new Request(signed,terms.ServerSerial,terms.ClientCode,Guid.NewGuid().ToString("N"),parent.Id,parent.StartTime.ToUniversalTime().Ticks,WindowsIdentity.GetCurrent().User!.Value);
        requestFolder=Path.Combine(Path.GetTempPath(),"LealFirstPet-"+ticket.Nonce);Directory.CreateDirectory(requestFolder);
        string path=Path.Combine(requestFolder,"request.json");File.WriteAllText(path,JsonSerializer.Serialize(ticket));
        var start=new ProcessStartInfo(Path.Combine(app,"LealInfoPDV.exe")){UseShellExecute=true,Verb="runas",WorkingDirectory=app};start.ArgumentList.Add("--pet-first-install");start.ArgumentList.Add(path);
        try{
        helper=Process.Start(start)??throw new IOException("Não foi possível iniciar a preparação PET.");
        var deadline=DateTime.UtcNow.AddSeconds(100);string ready=Path.Combine(StateRoot(app),"prepared-"+ticket.Nonce+".ready");
        while(DateTime.UtcNow<deadline){
            if(helper.HasExited){string error=Path.Combine(StateRoot(app),"first-error.txt");throw new InvalidDataException(File.Exists(error)?File.ReadAllText(error):"O canal PET não pôde ser preparado. Nenhuma personalização existente foi substituída.");}
            if(File.Exists(ready)&&File.ReadAllText(ready)==ticket.Nonce)return;
            Application.DoEvents();Thread.Sleep(100);
        }
        throw new TimeoutException("A preparação PET não confirmou o recebimento. Tente abrir o PDV novamente após a recuperação.");
        }catch{if(requestFolder is not null){try{Directory.Delete(requestFolder,true);}catch(IOException){}}throw;}
    }
    internal static void ReportReady()
    {
        if(ticket is null)return;
        string path=Path.Combine(StateRoot(AppContext.BaseDirectory),"health-"+ticket.Nonce+".json");
        using(var file=new FileStream(path,FileMode.Truncate,FileAccess.Write,FileShare.Read)){
            JsonSerializer.Serialize(file,new{ticket.Nonce,Identity=InstallationLicense.Current!.ClientCode,Version=PetRuntime.CurrentVersion,Pid=ticket.ParentPid,StartedTicks=ticket.ParentStarted});file.Flush(true);
        }
        if(helper is null||!helper.WaitForExit(15000)||helper.ExitCode!=0)throw new InvalidDataException("Não foi possível confirmar a instalação PET. A abertura será interrompida para recuperação.");
        helper.Dispose();helper=null;ticket=null;
        if(requestFolder is not null){try{Directory.Delete(requestFolder,true);}catch(IOException){}requestFolder=null;}
    }
}
