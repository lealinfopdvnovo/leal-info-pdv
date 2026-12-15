using System.Net;
using System.Net.Sockets;
using System.Net.NetworkInformation;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Reflection;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal static class MobileSession
{
    const BindingFlags Static = BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public;
    static Type Core(string name) => typeof(IPetToolbarHost).Assembly.GetType("LealInfoPDV."+name,true)!;
    static string? Identity()
    {
        if(!MobileConfiguration.IsMainComputer)return null;
#if SYNC_BACKGROUND
        try { BackgroundPolicy.RefreshLicense(); } catch { return null; }
#else
        if (!Auth.IsAdmin) return null;
#endif
        var terms=Core("Licensing.InstallationLicense").GetProperty("Current",Static)!.GetValue(null);
        if (!MobileConfiguration.AllowsPlan(terms?.GetType().GetProperty("Plan")?.GetValue(terms) as string)) return null;
        object?[] args={null,null};
        var id=Core("PetProductionSession").GetMethod("TryIdentity",Static)!.Invoke(null,args) is true &&
            args[0] as string==MobileConfiguration.Current.ClientCode ? args[1] as string : null;
#if SYNC_BACKGROUND
        try { if(id==null || !BackgroundPolicy.Allowed(id))return null; } catch { return null; }
#endif
        return id;
    }
    internal static bool HasAuthorizedPairing()
    {
        try { var id=Identity(); return id!=null && PairingStore.Load(id)!=null; }
        catch { return false; }
    }
    static bool Local(IPAddress ip) {
        var b=ip.GetAddressBytes();
        return b.Length==4 && (b[0]==10 || b[0]==192 && b[1]==168 || b[0]==172 && b[1]>=16 && b[1]<=31);
    }
    internal static string BackgroundStatus {get;private set;}="LEAL INFO • Aguardando conexão";
    static Form? current;
    internal static void ResumeWhenReady(Form owner)
    {
        var timer=new System.Windows.Forms.Timer {Interval=2000};
        void Attempt()
        {
            if(owner.IsDisposed || owner.Disposing || !owner.IsHandleCreated)return;
            try {
                if(current is {IsDisposed:true})current=null;
                if(current==null && PairingStore.Exists && Identity()!=null)Open(owner,true);
            }
            catch(Exception e){System.Diagnostics.Trace.WriteLine("Retomada do vínculo: "+e.GetType().Name);}
        }
        timer.Tick+=(_,_)=>Attempt();
        owner.Shown+=(_,_)=>Attempt();
        owner.Disposed+=(_,_)=>timer.Dispose();
        timer.Start();
        // Customize can run after Shown (Application.Idle); do not wait for the first tick.
        if(owner.IsHandleCreated)owner.BeginInvoke((Action)Attempt);
    }
    static bool opening;
    internal static async void Open(Form owner,bool automatic=false)
    {
        if(opening)return;
        if(current is { IsDisposed:false }) {if(!automatic){current.Show();current.Activate();}return;}
        opening=true;
        try {
            string? id=Identity();
            if(string.IsNullOrEmpty(id)) { if(!automatic)MessageBox.Show(owner,"Entre como administrador com licença Plus ou Pro ativa."); return; }
            var saved=PairingStore.Load(id);
#if SYNC_BACKGROUND
            if(!automatic || saved==null)return;
#endif
            if(automatic && saved==null)return;
            string email="";
            // A saved pairing already passed email confirmation. Resuming only requires
            // the same active license; a fresh enrollment request must not block startup.
            if(saved==null){
                var task=(Task)Core("CompanySync").GetMethod("GetPetEnrollmentAsync",Static)!.Invoke(null,null)!;
                await task;
                if(owner.IsDisposed)return;
                if(task.GetType().GetProperty("Result")!.GetValue(task) is not ValueTuple<string,string> enrollment ||
                   string.IsNullOrWhiteSpace(enrollment.Item1) || Identity()!=id) {
                    if(!automatic)MessageBox.Show(owner,"Não foi possível confirmar o e-mail da ativação."); return;
                }
                email=enrollment.Item1.Trim();
            }
            var ips=NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up)
                .SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(a=>a.Address).Where(Local).Distinct().ToArray();
            if(ips.Length==0){if(!automatic)MessageBox.Show(owner,"Conecte o PC à rede local privada.");return;}
            if(current is { IsDisposed:false }) {current.Show();current.Activate();return;}
            var dialog=new Form {Text="Sincronizar com APK • Cliente "+MobileConfiguration.Current.ClientCode+" v"+MobileConfiguration.Current.PetVersion,ClientSize=new Size(760,470),
                StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false};
            var address=new ComboBox{Left=24,Top=50,Width=460,DropDownStyle=ComboBoxStyle.DropDownList,DataSource=ips};
            var internet=new CheckBox{Left=24,Top=86,Width=500,Text="Internet (Wi-Fi / 4G / 5G)",Checked=saved?.Pair!=null};
            var info=new Label{Left=24,Top=120,Width=375,Height=240,Font=new Font("Segoe UI",11),
                Text="Escolha a conexão e clique em Gerar QR Code.\nNo celular, abra Sincronizar e toque em Ler QR Code do PC.\n\nPara usar 4G/5G ou outro Wi-Fi, marque Internet."};
            var start=new Button{Text=saved==null?"Gerar QR Code":"Reconectar",Left=24,Top=405,Width=210,Height=45};
            var stop=new Button{Text="Desvincular e fechar",Left=448,Top=405,Width=285,Height=45};
            var qr=new PictureBox{Left=430,Top=110,Width=290,Height=290,BackColor=Color.White,SizeMode=PictureBoxSizeMode.CenterImage};
            var manual=new Button{Text="Conexão manual",Left=248,Top=405,Width=185,Height=45,Enabled=false};
            string? manualDetails=null;
            manual.Click+=(_,_)=>{if(manualDetails!=null)MessageBox.Show(dialog,manualDetails,"Conexão manual");};
            void ClearQr(){PairingQrImage.Clear(qr);manualDetails=null;manual.Enabled=false;}
            dialog.Controls.AddRange(new Control[]{new Label{Left=24,Top=18,Width=460,Text="Endereço deste computador na rede local"},address,internet,info,qr,manual,start,stop});
            var cancel=new CancellationTokenSource();
            bool closing=false, revoke=false, running=false;
            Action? rotateQr=null;
            void Revoke(){PairingStore.Delete();revoke=true;closing=true;dialog.Close();}
            stop.Click+=(_,_)=>{try{Revoke();}catch{MessageBox.Show(dialog,"Não foi possível remover o vínculo salvo. Tente novamente.");}};
            dialog.FormClosing+=(_,e)=>{if(!closing && e.CloseReason==CloseReason.UserClosing && running){e.Cancel=true;dialog.Hide();}};
            owner.FormClosed+=(_,_)=>{closing=true;cancel.Cancel();if(!dialog.IsDisposed)dialog.Close();};
            dialog.FormClosed+=(_,_)=>{cancel.Cancel();ClearQr();};
            async Task Run(){
                running=true;start.Enabled=address.Enabled=internet.Enabled=false;
                try { saved=PairingStore.Load(id);await Serve((IPAddress)address.SelectedItem!,id,email,info,internet.Checked,(route,pin)=>{ClearQr();qr.Image=PairingQrImage.Render(route,pin,internet.Checked);manualDetails="IP ou acesso: "+route+"\nCódigo de vínculo: "+pin;manual.Enabled=true;},ClearQr,cancel.Token,saved,()=>revoke, action=>{rotateQr=action;start.Enabled=true;start.Text="Gerar QR Code";}); }
                catch(Exception) { if(!cancel.IsCancellationRequested) info.Text=internet.Checked?"Conexão indisponível. Confira a internet e a licença do PDV. A rede local continua disponível.":"Não foi possível iniciar a conexão. Confira o IP e a porta 47826."; }
                finally {
                    running=false;rotateQr=null;
                    if(automatic && !dialog.IsDisposed){closing=true;dialog.Close();}
                    else if(!cancel.IsCancellationRequested){start.Enabled=true;address.Enabled=internet.Enabled=!PairingStore.Exists;}
                }
            }
            start.Click+=async (_,_)=>{if(rotateQr!=null)rotateQr();else await Run();};
            dialog.FormClosed+=(_,_)=>{if(ReferenceEquals(current,dialog))current=null;};
            current=dialog;
            if(saved!=null && saved.Pair==null){
                var previous=ips.FirstOrDefault(a=>a.ToString()==saved.Address);
                if(previous==null){current=null;dialog.Dispose();return;}
                address.SelectedItem=previous;
            }
            if(automatic){dialog.ShowInTaskbar=false;dialog.Opacity=0;}
            dialog.Show(owner);
            if(automatic){dialog.Hide();dialog.Opacity=1;dialog.ShowInTaskbar=true;}
            if(saved!=null)_ = Run();
        } catch(Exception e) { System.Diagnostics.Trace.WriteLine("Sincronização: "+e.GetType().Name);
#if SYNC_TEST
System.Diagnostics.Trace.WriteLine(e.ToString());
#endif
 if(!automatic && !owner.IsDisposed) MessageBox.Show(owner,"Falha ao abrir sincronização ("+e.GetType().Name+")."); }
        finally {opening=false;}
    }
    static string? cachedBearer,cachedIdentity;
    static DateTimeOffset bearerExpires;
    static readonly HttpClient SessionHttp=new(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(30),MaxResponseContentBufferSize=16384};
    static async Task<string?> RelayBearer(string id)
    {
        if(Identity()!=id)return null;
        string code=MobileConfiguration.Current.ClientCode;
        if(cachedBearer!=null && cachedIdentity==id && bearerExpires>DateTimeOffset.UtcNow.AddSeconds(30))return cachedBearer;
        var task=(Task)Core("CompanySync").GetMethod("GetPetEnrollmentAsync",Static)!.Invoke(null,null)!;
        await task;
        if(task.GetType().GetProperty("Result")!.GetValue(task) is not ValueTuple<string,string> credentials || Identity()!=id)return null;
        using var body=new StringContent(JsonSerializer.Serialize(new{email=credentials.Item1,serial=credentials.Item2,clientCode=code}),Encoding.UTF8,"application/json");
        using var response=await SessionHttp.PostAsync(MobileConfiguration.BaseOrigin+"/host-session",body);
        response.EnsureSuccessStatusCode();
        using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync());var value=json.RootElement;
        if(value.GetProperty("clientCode").GetString()!=code || value.GetProperty("activationId").GetString()!=id || Identity()!=id)return null;
        var token=value.GetProperty("token").GetString();
        var expires=DateTimeOffset.FromUnixTimeSeconds(value.GetProperty("expiresAt").GetInt64());
        if(token==null||!System.Text.RegularExpressions.Regex.IsMatch(token,@"\A"+code+@"\.[a-f0-9]{64}\z")||expires<=DateTimeOffset.UtcNow||expires>DateTimeOffset.UtcNow.AddMinutes(6))return null;
        cachedBearer=token;cachedIdentity=id;bearerExpires=expires;return token;
    }
    static async Task Serve(IPAddress ip,string id,string email,Label info,bool internet,Action<string,string> showQr,Action clearQr,CancellationToken stop,SavedPairing? saved,Func<bool> revoke,Action<Action> setRotate)
    {
        using var processLease=SyncProcessLease.Acquire("listener")??throw new IOException("Outro processo atende o celular.");
        using var listener=new TcpListener(ip,47826);
        listener.Start(4);
        string code="";DateTimeOffset qrUntil=DateTimeOffset.MinValue;bool qrShown=false;
        byte[]? linkKey=saved?.Key;
        int failures=0;
        info.Text="Preparando QR Code…";
        string? token=saved?.Token;
        using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(stop);
        if(saved==null)lifetime.CancelAfter(TimeSpan.FromMinutes(5));
        using var authorizationTimer=new System.Windows.Forms.Timer{Interval=2000};
        authorizationTimer.Tick+=(_,_)=>{
            try { if(Identity()!=id || saved!=null && !PairingStore.Exists)lifetime.Cancel();
                if(qrShown&&DateTimeOffset.UtcNow>=qrUntil){clearQr();qrShown=false;} }
            catch { lifetime.Cancel(); }
        };
        authorizationTimer.Start();
        RelayHost? relay=null;
        try {
            if(internet){
                info.Text="Preparando acesso pela internet…";
                relay=await RelayHost.StartAsync(ip,()=>RelayBearer(id),()=>{PairingStore.Delete();lifetime.Cancel();},lifetime.Token,saved?.Pair,saved?.Host);

            }
            if(saved!=null&&relay!=null)await relay.PairedAsync();
            void Rotate(){
                code=RandomNumberGenerator.GetInt32(100000000).ToString("D8",System.Globalization.CultureInfo.InvariantCulture);
                qrUntil=DateTimeOffset.UtcNow.AddMinutes(5);qrShown=true;
                lifetime.CancelAfter(saved==null?TimeSpan.FromMinutes(5):Timeout.InfiniteTimeSpan);
                showQr(relay?.PairCode??ip.ToString(),code);
                info.Text="Leia o QR no aplicativo com o e-mail desta licença.\n\nVálido por 5 minutos. Até dois celulares autorizados, um em uso por vez.";
            }
            setRotate(Rotate);
            if(saved==null)Rotate();
            else {BackgroundStatus="LEAL INFO • Sincronização APK";info.Text="Vínculo restaurado. Para adicionar outro celular, gere um QR Code.";}
            while(!lifetime.IsCancellationRequested) {
                using var client=await listener.AcceptTcpClientAsync(lifetime.Token);
                if(!Local(((IPEndPoint)client.Client.RemoteEndPoint!).Address)) continue;
                using var timeout=CancellationTokenSource.CreateLinkedTokenSource(lifetime.Token);
                timeout.CancelAfter(internet?90000:6000);
                var ct=timeout.Token;
                try {
                    using var stream=client.GetStream();
                    byte[] challenge=RandomNumberGenerator.GetBytes(24);
                    await stream.WriteAsync(challenge,ct);
                    var salt=new byte[24];
                    await stream.ReadExactlyAsync(salt,ct);
                    challenge=SHA256.HashData(challenge.Concat(salt).ToArray())[..24];
                    byte[] secret;
                    string incomingDevice=Convert.ToHexString(salt.AsSpan(0,16)).ToLowerInvariant();
                    SavedPhone? selected=null;
                    if(saved!=null){
                        if(saved.DeviceId==incomingDevice||saved.DeviceId==null)selected=new SavedPhone(saved.DeviceId??incomingDevice,saved.Key,saved.Token);
                        else selected=saved.Additional?.FirstOrDefault(x=>x.DeviceId==incomingDevice);
                    }
                    bool pairing=selected==null;
                    if(pairing&&DateTimeOffset.UtcNow>=qrUntil){await stream.WriteAsync(new byte[]{2},ct);continue;}
                    await stream.WriteAsync(new byte[]{pairing?(byte)1:(byte)0},ct);
                    if(pairing) {
                        using var local=ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
                        byte[] pub=local.ExportSubjectPublicKeyInfo();
                        await stream.WriteAsync(pub,ct);
                        var peerBytes=new byte[91];
                        await stream.ReadExactlyAsync(peerBytes,ct);
                        using var peer=ECDiffieHellman.Create();
                        peer.ImportSubjectPublicKeyInfo(peerBytes,out int used);
                        if(used!=91 || peer.KeySize!=256) continue;
                        secret=local.DeriveKeyFromHash(peer.PublicKey,HashAlgorithmName.SHA256,challenge,Encoding.ASCII.GetBytes(code));
                    } else secret=selected!.Key;
                    using var cipher=new AesGcm(secret,16);
                    var header=new byte[2];
                    await stream.ReadExactlyAsync(header,ct);
                    int size=header[0]*256+header[1];
                    if(size<17 || size>2048) continue;
                    var packet=new byte[size];
                    await stream.ReadExactlyAsync(packet,ct);
                    byte[] plain=new byte[size-16];
                    if(pairing && ++failures>5) break;
                    cipher.Decrypt(challenge.AsSpan(0,12),packet.AsSpan(0,size-16),packet.AsSpan(size-16),plain,challenge);
                    using var json=JsonDocument.Parse(plain);
                    var req=json.RootElement;
                    var action=req.GetProperty("action").GetString();
                    if(Identity()!=id) break;
                    // A legacy saved pairing may omit the code. New requests that
                    // include a code must always match this signed installation.
                    if(req.TryGetProperty("clientCode",out var requestedClient)) {
                        if(requestedClient.ValueKind!=JsonValueKind.String || requestedClient.GetString()!=MobileConfiguration.Current.ClientCode) continue;
                    } else if(MobileConfiguration.Current.QrVersion!="1") continue;
                    object reply=new {error="Vínculo inválido ou expirado."};
                    bool end=false;
                    string device=req.TryGetProperty("deviceId",out var deviceValue)?deviceValue.GetString()??"":"";
                    if(device!=incomingDevice||!System.Text.RegularExpressions.Regex.IsMatch(device,@"\A[a-f0-9]{32}\z"))continue;
                    if(pairing&&action=="pair"){
                        var enrollment=await PhoneAccess.Call(req.TryGetProperty("phoneCode",out var otp)&&!string.IsNullOrEmpty(otp.GetString())?"verify":"enroll",req,id,()=>RelayBearer(id),ct);
                        if(enrollment.TryGetProperty("error",out _)||enrollment.TryGetProperty("codeRequired",out _))reply=enrollment;
                        else {
                            var fingerprint=Convert.ToHexString(SHA256.HashData(secret))[..6];
                            timeout.CancelAfter(60000);
                            if(MessageBox.Show(info.FindForm(),"Confirme apenas se o celular exibir a mesma referência:\n\n"+fingerprint,"Autorizar celular",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes||ct.IsCancellationRequested||Identity()!=id)continue;
                            if(enrollment.TryGetProperty("grant",out var grant)){
                                var committed=await PhoneAccess.Call("commit",PhoneAccess.With(req,"phoneGrant",grant.GetString()!),id,()=>RelayBearer(id),ct);
                                if(committed.TryGetProperty("error",out _)){reply=committed;}
                                else reply=new {ok=true};
                            } else reply=new {ok=true};
                            if(JsonSerializer.SerializeToElement(reply).TryGetProperty("ok",out _)){
                                string phoneToken=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                                var phone=new SavedPhone(device,secret,phoneToken);
                                if(saved==null)saved=new SavedPairing(id,ip.ToString(),secret,phoneToken,relay?.PairCode,relay?.HostKey,device);
                                else {
                                    if((saved.Additional?.Length??0)>=1)throw new InvalidOperationException("Limite de celulares.");
                                    saved=saved with {Additional=new[]{phone}};
                                }
                                PairingStore.Save(saved);linkKey=saved.Key;token=saved.Token;
                                if(relay!=null)await relay.PairedAsync();
                                clearQr();qrShown=false;qrUntil=DateTimeOffset.MinValue;
                                lifetime.CancelAfter(Timeout.InfiniteTimeSpan);
                                reply=new {token=phoneToken,clientCode=MobileConfiguration.Current.ClientCode,activationId=id};
                                info.Text="Celular autorizado. A sessão de uso é exclusiva; os vínculos permanecem salvos.";
                            }
                        }
                    }else if(selected!=null&&req.TryGetProperty("token",out var supplied)&&supplied.GetString()==selected.Token){
                        if(saved!.DeviceId==null){
                            var enrollment=await PhoneAccess.Call("enroll",req,id,()=>RelayBearer(id),ct);
                            if(enrollment.TryGetProperty("error",out _)||enrollment.TryGetProperty("codeRequired",out _))reply=enrollment;
                            else {
                                if(enrollment.TryGetProperty("grant",out var grant))enrollment=await PhoneAccess.Call("commit",PhoneAccess.With(req,"phoneGrant",grant.GetString()!),id,()=>RelayBearer(id),ct);
                                if(enrollment.TryGetProperty("error",out _))reply=enrollment;
                                else {saved=saved with{DeviceId=device};PairingStore.Save(saved);}
                            }
                        }
                        if(saved.DeviceId!=null){
                            var policyAction=action=="phone-claim"?"claim":action=="phone-release"?"release":action=="unlink"?"forget":"authorize";
                            var access=await PhoneAccess.Call(policyAction,req,id,()=>RelayBearer(id),ct);
                            reply=access;
                            if(access.TryGetProperty("ok",out var accessOk)&&accessOk.ValueKind==JsonValueKind.True&&action!="phone-release"){
                                if(action=="unlink"){
                                    if(saved.DeviceId==device){
                                        var other=saved.Additional?.SingleOrDefault();
                                        if(other==null){PairingStore.Delete();end=true;if(relay!=null)await relay.RevokeAsync();}
                                        else {saved=saved with{DeviceId=other.DeviceId,Key=other.Key,Token=other.Token,Additional=null};PairingStore.Save(saved);}
                                    }else{saved=saved with{Additional=null};PairingStore.Save(saved);}
                                    reply=new {ok=true};
                                }else if(action is "sales" or "period" or "cash" or "moves" or "report" or "release"){
                                    try{int page=req.GetProperty("page").GetInt32();reply=action=="release"?Release(page):Finance(action,page,req.GetProperty("query").GetString()??"");}
                                    catch{reply=new{error="Consulta indisponível. Confira o período e o PDV."};}
                                }else if(action=="products"){
                                    try{reply=ReadProducts(req.GetProperty("page").GetInt32(),req.GetProperty("query").GetString()??"");}
                                    catch{reply=new{error="Não foi possível ler os produtos."};}
                                }
                            }
                        }
                    }
                    var bytes=JsonSerializer.SerializeToUtf8Bytes(reply);
                    if(bytes.Length>500000) continue;
                    var frame=new byte[4+bytes.Length+16];
                    System.Buffers.Binary.BinaryPrimitives.WriteInt32BigEndian(frame,bytes.Length+16);
                    cipher.Encrypt(challenge.AsSpan(12),bytes,frame.AsSpan(4,bytes.Length),frame.AsSpan(4+bytes.Length),challenge);
                    await stream.WriteAsync(frame,ct);
                    if(end) break;
                } catch(Exception e) when(e is IOException or CryptographicException or JsonException or OperationCanceledException or KeyNotFoundException or InvalidOperationException or FormatException or ArgumentException) {}
            }
        } catch(OperationCanceledException) {}
        finally { BackgroundStatus="LEAL INFO • Reconectando";clearQr();if(relay!=null){if(revoke())await relay.RevokeAsync();await relay.DisposeAsync();}if(linkKey!=null) CryptographicOperations.ZeroMemory(linkKey); if(!stop.IsCancellationRequested) info.Text=PairingStore.Exists?"PDV desconectado. Vínculo salvo preservado; reconectando ao reabrir.":"Vínculo encerrado. Gere outro código para conectar."; }
    }
    static object Release(int part)
    {
#if SYNC_BACKGROUND
        // APK updates use their independent channel. This action is the
        // authenticated connectivity heartbeat for already updated phones.
        return new {version=0};
#else
        var dir=Path.Combine(Database.AppFolder,MobileConfiguration.Current.ApkFolder);
        PrepareUpdate(dir);
        var version=Directory.Exists(dir)?Directory.EnumerateFiles(dir,"*.apk")
            .Select(p=>int.TryParse(Path.GetFileNameWithoutExtension(p),out var n)?n:0).DefaultIfEmpty().Max():0;
        if(version<=0)return new {version=0};
        using var file=File.OpenRead(Path.Combine(dir,version+".apk"));
        if(file.Length is <=0 or >134217728)throw new IOException();
        if(part==-1)return new {version,size=file.Length,sha=Convert.ToHexString(SHA256.HashData(file))};
        long offset=part*300000L;
        if(offset<0||offset>=file.Length)throw new IOException();
        file.Position=offset;
        byte[] data=new byte[Math.Min(300000L,file.Length-offset)];
        file.ReadExactly(data);
        return new {version,data};
#endif
    }
    static void PrepareUpdate(string directory)
    {
        var assembly=typeof(MobileSession).Assembly;
        string? expected=assembly.GetCustomAttributes<AssemblyMetadataAttribute>()
            .Single(a=>a.Key=="MobileApkSha256").Value;
        if(expected==null||expected.Length!=64)throw new InvalidDataException();
        using var source=assembly.GetManifestResourceStream("LealInfoPDV.MobileUpdate.apk")??throw new InvalidDataException();
        if(source.Length is <1 or >134217728)throw new InvalidDataException();
        byte[] data=new byte[source.Length];source.ReadExactly(data);
        if(!string.Equals(Convert.ToHexString(SHA256.HashData(data)),expected,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
        Directory.CreateDirectory(directory);
        string target=Path.Combine(directory,"31.apk");
        if(File.Exists(target)){
            using var file=File.OpenRead(target);
            if(!string.Equals(Convert.ToHexString(SHA256.HashData(file)),expected,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
            return;
        }
        string temporary=Path.Combine(directory,Guid.NewGuid().ToString("N")+".tmp");
        try{File.WriteAllBytes(temporary,data);File.Move(temporary,target,false);}
        finally{if(File.Exists(temporary))File.Delete(temporary);}
    }
    static object Finance(string action,int page,string range)
    {
        if(page<0||page>1000000)throw new FormatException();
        var (start,end)=FinancePeriod.Resolve(action,range,DateTime.Today);
        using var db=OpenDatabase();
        using var cmd=db.CreateCommand();
        cmd.Parameters.AddWithValue("$a",start.ToString("yyyy-MM-dd"));
        cmd.Parameters.AddWithValue("$b",end.AddDays(1).ToString("yyyy-MM-dd"));
        cmd.CommandText=FinancePeriod.Query(action)+" LIMIT 51 OFFSET "+(page*50);
        using var r=cmd.ExecuteReader();
        var lines=new List<string>();
        var br=System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
        while(lines.Count<50 && r.Read()){
            var n=action is "cash" or "report"?2:3;
            var value=Convert.ToDecimal(r.GetValue(n)).ToString("C2",br);
            lines.Add((n==2?$"{r.GetValue(0)} ({r.GetValue(1)})":$"{r.GetValue(0)} • {r.GetValue(1)} • {r.GetValue(2)}")+" • "+value);
        }
        return new {lines,more=r.Read(),dates=start.ToString("dd/MM/yyyy")+" – "+end.ToString("dd/MM/yyyy")};
    }
#if SYNC_BACKGROUND
    static Microsoft.Data.Sqlite.SqliteConnection OpenDatabase()
    {
        var options=new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder{DataSource=Database.DbPath,Mode=Microsoft.Data.Sqlite.SqliteOpenMode.ReadOnly};
        var db=new Microsoft.Data.Sqlite.SqliteConnection(options.ToString());db.Open();return db;
    }
#elif SYNC_TEST
    static Microsoft.Data.Sqlite.SqliteConnection OpenDatabase()=>Database.Open();
#else
    static LealInfoPDV.Network.PdvConnection OpenDatabase()=>Database.Open();
#endif
    static object ReadProducts(int page,string query)
    {
        if(page<0 || page>1000000) throw new FormatException();
        using var db=OpenDatabase();
        using var cmd=db.CreateCommand();
        if(query.Length>100)throw new FormatException();
        cmd.Parameters.AddWithValue("$q",query.Trim());
        cmd.CommandText="SELECT id,COALESCE(barcode,''),name,price,stock FROM products WHERE active=1 AND (instr(lower(name),lower($q))>0 OR instr(COALESCE(barcode,''),$q)>0 OR CAST(id AS TEXT)=$q) ORDER BY name COLLATE NOCASE,id LIMIT 51 OFFSET "+(page*50).ToString(System.Globalization.CultureInfo.InvariantCulture);
        using var reader=cmd.ExecuteReader();
        var items=new List<object>();
        while(items.Count<50 && reader.Read()) items.Add(new {id=reader.GetValue(0),barcode=reader.GetValue(1),name=reader.GetValue(2),price=reader.GetValue(3),stock=reader.GetValue(4)});
        return new {items,more=reader.Read()};
    }
}



