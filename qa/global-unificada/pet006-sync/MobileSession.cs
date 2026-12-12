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
            using var dialog=new Form {Text="Sincronizar com APK • PET 006 v1.3",ClientSize=new Size(510,330),
                StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false};
            var address=new ComboBox{Left=24,Top=50,Width=460,DropDownStyle=ComboBoxStyle.DropDownList,DataSource=ips};
            var info=new Label{Left=24,Top=100,Width=465,Height=150,Font=new Font("Segoe UI",11),
                Text="Escolha o IP da rede do celular e clique em Gerar código.\nApenas consulta de produtos. Fechar encerra o vínculo."};
            var start=new Button{Text="Gerar código",Left=24,Top=260,Width=210,Height=45};
            var stop=new Button{Text="Desvincular e fechar",Left=248,Top=260,Width=235,Height=45};
            dialog.Controls.AddRange(new Control[]{new Label{Left=24,Top=18,Width=460,Text="Endereço deste computador na rede local"},address,info,start,stop});
            using var cancel=new CancellationTokenSource();
            stop.Click+=(_,_)=>dialog.Close();
            dialog.FormClosed+=(_,_)=>cancel.Cancel();
            start.Click+=async (_,_)=>{
                start.Enabled=address.Enabled=false;
                try { await Serve((IPAddress)address.SelectedItem!,id,enrollment.Item1.Trim(),info,cancel.Token); }
                catch(Exception) { if(!cancel.IsCancellationRequested) info.Text="Não foi possível iniciar a conexão. Confira o IP e a porta 47826."; }
                finally { if(!cancel.IsCancellationRequested) start.Enabled=address.Enabled=true; }
            };
            dialog.ShowDialog(owner);
            cancel.Cancel();
        } catch(Exception e) { if(!owner.IsDisposed) MessageBox.Show(owner,"Falha ao abrir sincronização ("+e.GetType().Name+")."); }
    }
    static async Task Serve(IPAddress ip,string id,string email,Label info,CancellationToken stop)
    {
        using var listener=new TcpListener(ip,47826);
        listener.Start(4);
        byte[] key=RandomNumberGenerator.GetBytes(16);
        using var cipher=new AesGcm(key,16);
        string code=Convert.ToHexString(key);
        CryptographicOperations.ZeroMemory(key);
        info.Text="No celular, use o e-mail da licença e o IP "+ip+"\nCódigo válido por 5 minutos\n"+
            string.Join(" ",code.Chunk(4).Select(x=>new string(x)))+"\nMantenha esta janela aberta.";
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
                    var header=new byte[2];
                    await stream.ReadExactlyAsync(header,ct);
                    int size=header[0]*256+header[1];
                    if(size<17 || size>2048) continue;
                    var packet=new byte[size];
                    await stream.ReadExactlyAsync(packet,ct);
                    byte[] plain=new byte[size-16];
                    cipher.Decrypt(challenge.AsSpan(0,12),packet.AsSpan(0,size-16),packet.AsSpan(size-16),plain,challenge);
                    using var json=JsonDocument.Parse(plain);
                    var req=json.RootElement;
                    var action=req.GetProperty("action").GetString();
                    if(Identity()!=id) break;
                    object reply=new {error="Vínculo inválido ou expirado."};
                    bool end=false;
                    if(token==null && action=="pair") {
                        if(string.Equals(email,req.GetProperty("email").GetString()?.Trim(),StringComparison.OrdinalIgnoreCase)){
                            token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                            reply=new {token};
                            lifetime.CancelAfter(TimeSpan.FromMinutes(30));
                            info.Text="Celular vinculado • 006 PLUS\nConsulta liberada por 30 minutos.\nFechar esta janela revoga o acesso.";
                        } else reply=new {error="E-mail diferente da licença do PDV."};
                    } else if(token!=null && req.GetProperty("token").GetString()==token) {
                        if(action=="unlink"){reply=new {ok=true};end=true;}
                        if(action=="products") {
                            try {reply=ReadProducts(req.GetProperty("page").GetInt32());}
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
                } catch(Exception e) when(e is IOException or CryptographicException or JsonException or OperationCanceledException or KeyNotFoundException or InvalidOperationException or FormatException) {}
            }
        } catch(OperationCanceledException) {}
        finally { if(!stop.IsCancellationRequested) info.Text="Vínculo encerrado. Gere outro código para conectar."; }
    }
    static object ReadProducts(int page)
    {
        if(page<0 || page>1000000) throw new FormatException();
        using var db=Database.Open();
        using var cmd=db.CreateCommand();
        cmd.CommandText="SELECT id,COALESCE(barcode,''),name,price,stock FROM products WHERE active=1 ORDER BY id LIMIT 51 OFFSET "+(page*50).ToString(System.Globalization.CultureInfo.InvariantCulture);
        using var reader=cmd.ExecuteReader();
        var items=new List<object>();
        while(items.Count<50 && reader.Read()) items.Add(new {id=reader.GetValue(0),barcode=reader.GetValue(1),name=reader.GetValue(2),price=reader.GetValue(3),stock=reader.GetValue(4)});
        return new {items,more=reader.Read()};
    }
}
