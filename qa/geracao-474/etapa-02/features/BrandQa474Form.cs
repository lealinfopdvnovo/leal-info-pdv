using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace LealInfoPDV.Generation474;

// QA-only native dialog, tied to a verified session supplied by the host.
// No file dialog, local file transfer or company picker.
internal sealed class BrandQa474Form : Form
{
    const string Base="https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/brand-qa/desktop/";
    static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(25)};
    readonly Func<string?> token;
    readonly Func<string,string,bool> isCurrentCompany;
    readonly Action<byte[]> applyVerified;
    readonly CancellationTokenSource lifetime=new();
    readonly PictureBox preview=new(){SizeMode=PictureBoxSizeMode.Zoom,Dock=DockStyle.Fill,BackColor=Color.White};
    readonly Label status=new(){Text="Verifique a sessão fictícia 474.",AutoSize=true};
    readonly TextBox handoff=new(){ReadOnly=true,Width=370};
    readonly Button begin=new(){Text="Criar código de transferência",AutoSize=true,Enabled=false};
    readonly Button refresh=new(){Text="Buscar prévia",AutoSize=true,Enabled=false};
    readonly Button save=new(){Text="Salvar logo",AutoSize=true,Enabled=false};
    string? company,activation,credential,hash;
    byte[]? pending;
    bool busy;
    internal BrandQa474Form(Func<string?> verifiedToken,Func<string,string,bool> isCurrentCompany,Action<byte[]> applyVerified)
    {
        token=verifiedToken;this.isCurrentCompany=isCurrentCompany;this.applyVerified=applyVerified;
        Text="LEAL INFO 474 — Marca da empresa (QA)";ClientSize=new Size(600,650);
        var top=new FlowLayoutPanel{Dock=DockStyle.Top,Height=95,Padding=new Padding(8),AutoScroll=true};
        top.Controls.Add(begin);top.Controls.Add(handoff);top.Controls.Add(refresh);top.Controls.Add(save);
        var footer=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=62,Padding=new Padding(8)};footer.Controls.Add(status);
        Controls.Add(preview);Controls.Add(top);Controls.Add(footer);
        Shown+=async(_,_)=>await Run(Connect);begin.Click+=async(_,_)=>await Run(Begin);
        refresh.Click+=async(_,_)=>await Run(RefreshPreview);save.Click+=async(_,_)=>await Run(Save);
        FormClosed+=(_,_)=>{lifetime.Cancel();preview.Image?.Dispose();pending=null;credential=null;handoff.Clear();};
    }
    void Guard(){if(credential==null||credential!=token()||company==null||activation==null||!isCurrentCompany(company,activation))throw new InvalidOperationException("Sessão ou empresa alterada.");}
    async Task<(HttpStatusCode,byte[],string?)> Call(string op,object data,int max,bool allowAbsent=false)
    {
        if(credential==null||credential!=token())throw new InvalidOperationException("Sessão expirada.");
        using var req=new HttpRequestMessage(HttpMethod.Post,Base+op);
        req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",credential);req.Content=JsonContent.Create(data);
        using var res=await Http.SendAsync(req,HttpCompletionOption.ResponseHeadersRead,lifetime.Token);
        if(allowAbsent&&res.StatusCode==HttpStatusCode.NotFound)return(res.StatusCode,Array.Empty<byte>(),null);
        res.EnsureSuccessStatusCode();using var input=await res.Content.ReadAsStreamAsync(lifetime.Token);using var ms=new MemoryStream();
        var buf=new byte[8192];for(int n;(n=await input.ReadAsync(buf.AsMemory(),lifetime.Token))>0;){if(ms.Length+n>max)throw new InvalidDataException();ms.Write(buf,0,n);}
        if(credential!=token())throw new InvalidOperationException("Sessão alterada.");
        string? digest=res.Headers.TryGetValues("x-sha256",out var d)?System.Linq.Enumerable.Single(d):null;
        if(op=="preview"&&res.Content.Headers.ContentType?.MediaType!="image/png")throw new InvalidDataException();
        return(res.StatusCode,ms.ToArray(),digest);
    }
    async Task<JsonDocument> Json(string op,object data){var r=await Call(op,data,8192);return JsonDocument.Parse(r.Item2);}
    async Task Connect(){credential=token();if(!Regex.IsMatch(credential??"","^[A-Za-z0-9_-]{43,128}$"))throw new InvalidOperationException("Sessão 474 ausente.");
        using var d=await Json("session",new{});var j=d.RootElement;
        if(j.GetProperty("generation").GetString()!="474"||j.GetProperty("device").GetString()!="desktop"||j.GetProperty("role").GetString()!="owner"||!j.GetProperty("active").GetBoolean())throw new InvalidOperationException("Sessão recusada.");
        company=j.GetProperty("company").GetString();activation=j.GetProperty("activation").GetString();Guard();
        status.Text="Sessão do dono verificada. Nenhuma marca será aplicada antes de Salvar.";
    }
    async Task Begin(){Guard();using var d=await Json("begin",new{});Guard();handoff.Text=d.RootElement.GetProperty("handoff").GetString();status.Text="Envie somente o código acima ao ChatGPT para transferir a logo aprovada. Não envie arquivo ou licença.";}
    async Task RefreshPreview(){Guard();pending=null;hash=null;var previous=preview.Image;preview.Image=null;previous?.Dispose();
        var r=await Call("preview",new{},2*1024*1024,true);Guard();if(r.Item1==HttpStatusCode.NotFound){status.Text="Nenhuma prévia aguardando aprovação.";return;}
        var digest=Convert.ToHexString(SHA256.HashData(r.Item2)).ToLowerInvariant();if(digest!=r.Item3)throw new InvalidDataException("Imagem divergente.");
        using var stream=new MemoryStream(r.Item2);using var img=Image.FromStream(stream,true,true);
        if(img.Width<1||img.Height<1||img.Width>4096||img.Height>4096||(long)img.Width*img.Height>8000000)throw new InvalidDataException();
        preview.Image=new Bitmap(img);pending=r.Item2;hash=digest;handoff.Clear();
        status.Text="Prévia recebida. Confira a imagem; ainda não está aplicada.";
    }
    async Task Save(){Guard();if(pending==null||hash==null)return;
        if(MessageBox.Show(this,"Aplicar esta logo à empresa autenticada?","Salvar logo",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        Guard();var bytes=pending;var digest=hash;
        using var d=await Json("save",new{sha256=digest});Guard();
        if(!d.RootElement.GetProperty("saved").GetBoolean()||d.RootElement.GetProperty("sha256").GetString()!=digest)throw new InvalidDataException("Aplicação não confirmada.");
        applyVerified(bytes);pending=null;hash=null;status.Text="Logo salva pelo dono. SHA-256 confirmado.";
    }
    async Task Run(Func<Task> fn){if(busy)return;busy=true;SetButtons(false);try{await fn();}catch(OperationCanceledException)when(lifetime.IsCancellationRequested){}catch{if(!IsDisposed)status.Text="Operação não confirmada. Nenhuma nova tentativa automática.";}finally{busy=false;if(!IsDisposed)SetButtons(company!=null&&activation!=null&&credential==token()&&isCurrentCompany(company,activation));}}
    void SetButtons(bool enabled){begin.Enabled=refresh.Enabled=enabled;save.Enabled=enabled&&pending!=null&&hash!=null;}
}
