using System.Net;
using System.Net.Sockets;
using System.Net.NetworkInformation;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Reflection;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Sync006;

internal static class MobileSession
{
    const BindingFlags Static = BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public;
    static Type Core(string name) => typeof(IPetToolbarHost).Assembly.GetType("LealInfoPDV."+name,true)!;
    static string? Identity()
    {
        if (!Auth.IsAdmin) return null;
        var terms=Core("Licensing.InstallationLicense").GetProperty("Current",Static)!.GetValue(null);
        if (terms?.GetType().GetProperty("Plan")?.GetValue(terms) as string != "plus") return null;
        object?[] args={null,null};
        return Core("PetProductionSession").GetMethod("TryIdentity",Static)!.Invoke(null,args) is true &&
            args[0] as string=="006" ? args[1] as string : null;
    }
    static bool Local(IPAddress ip) {
        var b=ip.GetAddressBytes();
        return b.Length==4 && (b[0]==10 || b[0]==192 && b[1]==168 || b[0]==172 && b[1]>=16 && b[1]<=31);
    }
    static Form? current;
    internal static async void Open(Form owner)
    {
        try {
            string? id=Identity();
            if(string.IsNullOrEmpty(id)) { MessageBox.Show(owner,"Entre como administrador do 006 Plus ativo."); return; }
            var task=(Task)Core("CompanySync").GetMethod("GetPetEnrollmentAsync",Static)!.Invoke(null,null)!;
            await task;
            if(owner.IsDisposed) return;
            if(task.GetType().GetProperty("Result")!.GetValue(task) is not ValueTuple<string,string> enrollment ||
               string.IsNullOrWhiteSpace(enrollment.Item1) || Identity()!=id) {
                MessageBox.Show(owner,"Não foi possível confirmar o e-mail da ativação."); return;
            }
            var ips=NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up)
                .SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(a=>a.Address).Where(Local).Distinct().ToArray();
            if(ips.Length==0){MessageBox.Show(owner,"Conecte o PC à rede local privada.");return;}
            if(current is { IsDisposed:false }) {current.Show();current.Activate();return;}
            var dialog=new Form {Text="Sincronizar com APK • PET 006 v1.5",ClientSize=new Size(510,330),
                StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false};
            var address=new ComboBox{Left=24,Top=50,Width=460,DropDownStyle=ComboBoxStyle.DropDownList,DataSource=ips};
            var info=new Label{Left=24,Top=100,Width=465,Height=150,Font=new Font("Segoe UI",11),
                Text="Escolha o IP da rede do celular e clique em Gerar código.\nProdutos, vendas, caixa e atualização local. O X oculta esta janela."};
            var start=new Button{Text="Gerar código",Left=24,Top=260,Width=210,Height=45};
            var stop=new Button{Text="Desvincular e fechar",Left=248,Top=260,Width=235,Height=45};
            dialog.Controls.AddRange(new Control[]{new Label{Left=24,Top=18,Width=460,Text="Endereço deste computador na rede local"},address,info,start,stop});
            var cancel=new CancellationTokenSource();
            bool closing=false;
            stop.Click+=(_,_)=>{closing=true;dialog.Close();};
            dialog.FormClosing+=(_,e)=>{if(!closing && e.CloseReason==CloseReason.UserClosing && !start.Enabled){e.Cancel=true;dialog.Hide();}};
            owner.FormClosed+=(_,_)=>{closing=true;cancel.Cancel();if(!dialog.IsDisposed)dialog.Close();};
            dialog.FormClosed+=(_,_)=>cancel.Cancel();
            start.Click+=async (_,_)=>{
                start.Enabled=address.Enabled=false;
                try { await Serve((IPAddress)address.SelectedItem!,id,enrollment.Item1.Trim(),info,cancel.Token); }
                catch(Exception) { if(!cancel.IsCancellationRequested) info.Text="Não foi possível iniciar a conexão. Confira o IP e a porta 47826."; }
                finally { if(!cancel.IsCancellationRequested) start.Enabled=address.Enabled=true; }
            };
            current=dialog;
            dialog.Show(owner);
        } catch(Exception e) { if(!owner.IsDisposed) MessageBox.Show(owner,"Falha ao abrir sincronização ("+e.GetType().Name+")."); }
    }
    static async Task Serve(IPAddress ip,string id,string email,Label info,CancellationToken stop)
    {
        using var listener=new TcpListener(ip,47826);
        listener.Start(4);
        string code=RandomNumberGenerator.GetInt32(100000000).ToString("D8",System.Globalization.CultureInfo.InvariantCulture);
        byte[]? linkKey=null;
        int failures=0;
        info.Text="IP do computador   "+ip+"\nCódigo de vínculo   "+code+"\nUse em até 5 minutos e confirme no computador.\nO X oculta esta janela.";
        string? token=null;
        using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(stop);
        lifetime.CancelAfter(TimeSpan.FromMinutes(5));
        try {
            while(!lifetime.IsCancellationRequested) {
                using var client=await listener.AcceptTcpClientAsync(lifetime.Token);
                if(!Local(((IPEndPoint)client.Client.RemoteEndPoint!).Address)) continue;
                using var timeout=CancellationTokenSource.CreateLinkedTokenSource(lifetime.Token);
                timeout.CancelAfter(6000);
                var ct=timeout.Token;
                try {
                    using var stream=client.GetStream();
                    byte[] challenge=RandomNumberGenerator.GetBytes(24);
                    await stream.WriteAsync(challenge,ct);
                    var salt=new byte[24];
                    await stream.ReadExactlyAsync(salt,ct);
                    challenge=SHA256.HashData(challenge.Concat(salt).ToArray())[..24];
                    byte[] secret;
                    bool pairing=linkKey==null;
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
                    } else secret=linkKey!;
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
                    object reply=new {error="Vínculo inválido ou expirado."};
                    bool end=false;
                    if(token==null && action=="pair") {
                        if(string.Equals(email,req.GetProperty("email").GetString()?.Trim(),StringComparison.OrdinalIgnoreCase)){
                            var fingerprint=Convert.ToHexString(SHA256.HashData(secret))[..6];
                            timeout.CancelAfter(60000);
                            if(MessageBox.Show(info.FindForm(),"Confirme apenas se o celular exibir a mesma referência:\n\n"+fingerprint,
                               "Autorizar celular • 006",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes ||
                               ct.IsCancellationRequested || Identity()!=id) break;
                            linkKey=secret;
                            token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                            reply=new {token};
                            lifetime.CancelAfter(Timeout.InfiniteTimeSpan);
                            info.Text="Celular vinculado • 006 PLUS • PET 1.5\nO X oculta a janela e mantém a consulta.\nDesvincular ou sair do PDV encerra o acesso.";
                        } else reply=new {error="E-mail diferente da licença do PDV."};
                    } else if(token!=null && req.GetProperty("token").GetString()==token) {
                        reply=new {error="Consulta não reconhecida pelo PET 006 v1.5."};
                        if(action=="unlink"){reply=new {ok=true};end=true;}
                        if(action is "sales" or "period" or "cash" or "moves" or "report" or "release"){
                            try {
                                int page=req.GetProperty("page").GetInt32();
                                reply=action=="release"?Release(page):Finance(action,page,req.GetProperty("query").GetString()??"");
                            }catch {reply=new {error="Consulta indisponível. Confira o período e o PDV."};}
                        }
                        if(action=="products") {
                            try {reply=ReadProducts(req.GetProperty("page").GetInt32(),req.GetProperty("query").GetString()??"");}
                            catch {reply=new {error="Não foi possível ler os produtos."};}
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
        finally { if(linkKey!=null) CryptographicOperations.ZeroMemory(linkKey); if(!stop.IsCancellationRequested) info.Text="Vínculo encerrado. Gere outro código para conectar."; }
    }
    static object Release(int part)
    {
        var dir=Path.Combine(Database.AppFolder,"APK-006");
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
    }
    static object Finance(string action,int page,string range)
    {
        if(page<0||page>1000000)throw new FormatException();
        var today=DateTime.Today;
        var start=today;
        var end=today;
        if(action=="period"){
            var dates=range.Split('|');
            start=DateTime.ParseExact(dates[0],"dd/MM/yyyy",System.Globalization.CultureInfo.InvariantCulture);
            end=DateTime.ParseExact(dates[1],"dd/MM/yyyy",System.Globalization.CultureInfo.InvariantCulture);
            if(start>end)throw new FormatException();
        }
        using var db=Database.Open();
        using var cmd=db.CreateCommand();
        cmd.Parameters.AddWithValue("$a",start.ToString("yyyy-MM-dd"));
        cmd.Parameters.AddWithValue("$b",end.AddDays(1).ToString("yyyy-MM-dd"));
        string sales=" FROM sales WHERE sold_at >= $a AND sold_at < $b";
        string cash=" FROM cash_movements WHERE occurred_at >= $a AND occurred_at < $b";
        cmd.CommandText=(action switch {
            "cash"=>"SELECT type,COUNT(*),ROUND(SUM(amount),2)"+cash+" GROUP BY type ORDER BY type",
            "moves"=>"SELECT substr(occurred_at,12,5),type,description,amount"+cash+" ORDER BY occurred_at DESC,id DESC",
            "report"=>"SELECT 'Total',COUNT(*),COALESCE(ROUND(SUM(total),2),0)"+sales+" UNION ALL SELECT payment,COUNT(*),ROUND(SUM(total),2)"+sales+" GROUP BY payment",
            _=>"SELECT id,sold_at,payment,total"+sales+" ORDER BY sold_at DESC,id DESC"
        })+" LIMIT 51 OFFSET "+(page*50);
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
    static object ReadProducts(int page,string query)
    {
        if(page<0 || page>1000000) throw new FormatException();
        using var db=Database.Open();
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
