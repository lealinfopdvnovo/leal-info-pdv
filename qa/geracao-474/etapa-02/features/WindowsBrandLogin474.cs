using System;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace LealInfoPDV.Generation474;
internal sealed class WindowsBrandLogin474
{
    const string Endpoint="https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/brand-qa/desktop/session";
    static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(15)};
    internal sealed record Identity(string Company,string Activation,string User,string Client,string Plan,long Expires);
    internal Identity Verified {get;}
    string? token;
    internal static WindowsBrandLogin474? Current {get;private set;}
    private WindowsBrandLogin474(Identity verified,string code){Verified=verified;token=code;}
    internal bool Active=>ReferenceEquals(Current,this)&&token!=null&&DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()<Verified.Expires;
    internal string? Bearer=>Active?token:null;
    internal BrandQa474Host.Scope? Scope=>Active?new(Verified.Company,Verified.Activation,"desktop","owner"):null;
    internal string DatabaseFolder=>Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LealInfoPDV-474-QA",Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Verified.Company+"|"+Verified.Activation))).ToLowerInvariant());
    internal static string AuthorizedDatabaseFolder=>Current is { Active:true } a?a.DatabaseFolder:throw new UnauthorizedAccessException("Sessão de dono 474 necessária.");
    internal bool OwnsDatabase(BrandQa474Host.Scope scope)=>Scope==scope&&string.Equals(Path.GetFullPath(Database.AppFolder),Path.GetFullPath(DatabaseFolder),StringComparison.OrdinalIgnoreCase)&&Network.NetworkConfiguration.Current.Mode=="local";
    static async Task<Identity> Verify(string code){
        if(!Regex.IsMatch(code,@"\A[A-Za-z0-9_-]{43}\z"))throw new UnauthorizedAccessException("Código 474 inválido.");
        using var request=new HttpRequestMessage(HttpMethod.Post,Endpoint);
        request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",code);request.Content=JsonContent.Create(new{});
        using var response=await Http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead).ConfigureAwait(false);
        if(!response.IsSuccessStatusCode||response.Content.Headers.ContentType?.MediaType!="application/json")throw new UnauthorizedAccessException("Sessão recusada.");
        using var stream=await response.Content.ReadAsStreamAsync().ConfigureAwait(false);using var ms=new MemoryStream();
        byte[] buffer=new byte[1024];for(int n;(n=await stream.ReadAsync(buffer).ConfigureAwait(false))>0;){if(ms.Length+n>8192)throw new InvalidDataException();ms.Write(buffer,0,n);}
        using var j=JsonDocument.Parse(ms.ToArray());var v=j.RootElement;
        string S(string k)=>v.GetProperty(k).GetString()??"";
        var identity=new Identity(S("company"),S("activation"),S("user"),S("client"),S("plan"),v.GetProperty("expires").GetInt64());
        long now=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        if(S("generation")!="474"||S("device")!="desktop"||S("role")!="owner"||!v.GetProperty("active").GetBoolean()||
          !new[]{identity.Company,identity.Activation,identity.User}.All(x=>Regex.IsMatch(x,@"\AQA474_[A-Za-z0-9_-]{43}\z"))||
          identity.Client is not ("900000475" or "900000476")||identity.Plan is not ("standard" or "plus" or "pro")||identity.Expires<=now||identity.Expires>now+40*60000)
            throw new UnauthorizedAccessException("Identidade 474 recusada.");
        return identity;
    }
    internal void Revalidate(){
        var b=Bearer??throw new UnauthorizedAccessException("Sessão 474 expirada.");
        try{if(Verify(b).GetAwaiter().GetResult()!=Verified)throw new UnauthorizedAccessException("Identidade alterada.");}
        catch{Close();throw;}
    }
    internal void Close(){token=null;if(ReferenceEquals(Current,this))Current=null;}
    internal static bool Ask(){
        Current?.Close();
        using var f=new Form{Text="LEAL INFO PDV — prova privada 474",Width=540,Height=225,StartPosition=FormStartPosition.CenterScreen};
        var hint=new Label{Text="Credencial temporária da empresa fictícia Windows. Não use senha ou serial comercial.",Dock=DockStyle.Top,Height=55};
        var code=new TextBox{Dock=DockStyle.Top,UseSystemPasswordChar=true,MaxLength=43};
        var btn=new Button{Text="Verificar sessão 474",Dock=DockStyle.Top,Height=38};
        var status=new Label{Dock=DockStyle.Top,Height=32};f.Controls.Add(status);f.Controls.Add(btn);f.Controls.Add(code);f.Controls.Add(hint);
        f.AcceptButton=btn;btn.Click+=async(_,_)=>{
            btn.Enabled=false;string supplied=code.Text.Trim();code.Clear();
            try{var identity=await Verify(supplied);if(f.IsDisposed)return;Current=new WindowsBrandLogin474(identity,supplied);f.DialogResult=DialogResult.OK;}
            catch{if(!f.IsDisposed){status.Text="Sessão 474 recusada. Nenhum serviço antigo utilizado.";btn.Enabled=true;}}
        };
        return f.ShowDialog()==DialogResult.OK&&Current is { Active:true };
    }
}
