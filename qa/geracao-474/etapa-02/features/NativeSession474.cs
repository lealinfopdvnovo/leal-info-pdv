using System;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;

namespace LealInfoPDV.Generation474;

// QA only: authenticates a server-issued fictional licence bearer, not the
// commercial login. Keep bearer in memory. No user-entered company or totals.
internal sealed class NativeSession474 : IDisposable
{
    static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(15)};
    static readonly Uri Root=new("https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/features/desktop/");
    readonly string bearer;
    readonly ECDsa terminalKey;
    readonly long expiry;
    internal string Company{get;}
    internal string Activation{get;}
    internal string User{get;}
    internal string Terminal{get;}
    internal string Plan{get;}
    bool disposed;
    internal bool Active=>!disposed&&DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()<expiry;
    internal DailyCloseUi474.VerifiedScope? Scope=>Active?new(Company,Activation,Plan):null;
    NativeSession474(string t,JsonElement r,ECDsa key){
        bearer=t;terminalKey=key;Company=r.GetProperty("company").GetString()!;Activation=r.GetProperty("activation").GetString()!;
        User=r.GetProperty("user").GetString()!;Terminal=r.GetProperty("terminalId").GetString()!;Plan=r.GetProperty("plan").GetString()!;
        expiry=r.GetProperty("expires").GetInt64();
        if(r.GetProperty("generation").GetString()!="474"||r.GetProperty("device").GetString()!="desktop"||
          r.GetProperty("role").GetString()!="owner"||!r.GetProperty("active").GetBoolean()||
          !Company.StartsWith("QA474_",StringComparison.Ordinal)||!Activation.StartsWith("QA474_",StringComparison.Ordinal)||
          Plan is not ("plus" or "pro")||!Active)throw new InvalidOperationException("Sessão fictícia 474 inválida");
        foreach(var id in new[]{Company,Activation,User,Terminal})if(!Regex.IsMatch(id,"^[A-Za-z0-9_-]{16,128}$"))throw new InvalidOperationException("Identidade inválida");
    }
    static async Task<JsonDocument> Call(string credential,string route,object data,CancellationToken ct){
        using var request=new HttpRequestMessage(HttpMethod.Post,new Uri(Root,route));request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",credential);request.Content=JsonContent.Create(data);
        using var response=await Http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,ct);response.EnsureSuccessStatusCode();
        if(response.Content.Headers.ContentType?.MediaType!="application/json")throw new System.IO.InvalidDataException();
        using var input=await response.Content.ReadAsStreamAsync(ct);using var output=new System.IO.MemoryStream();var buffer=new byte[1024];
        for(int n;(n=await input.ReadAsync(buffer.AsMemory(),ct))>0;){if(output.Length+n>8192)throw new System.IO.InvalidDataException();output.Write(buffer,0,n);}
        return JsonDocument.Parse(output.ToArray());
    }
    internal static async Task<NativeSession474> Login(string credential,CancellationToken ct){
        if(!Regex.IsMatch(credential??"","^[A-Za-z0-9_-]{43,128}$"))throw new InvalidOperationException("Informe uma sessão de teste 474 emitida no servidor.");
        using var info=await Call(credential,"session",new{},ct);
        // Persistent Windows CNG key, unique to the preassigned fictional terminal.
        string terminal=info.RootElement.GetProperty("terminalId").GetString()!;
        if(!Regex.IsMatch(terminal??"","^QA474_[A-Za-z0-9_-]{16,121}$"))throw new InvalidOperationException("Terminal QA inválido");
        string keyName="LEAL-PDV-474-QA-"+terminal;
        var provider=CngProvider.MicrosoftSoftwareKeyStorageProvider;
        using var k=CngKey.Exists(keyName,provider)?CngKey.Open(keyName,provider):CngKey.Create(CngAlgorithm.ECDsaP256,keyName,new CngKeyCreationParameters{Provider=provider,ExportPolicy=CngExportPolicies.None,KeyUsage=CngKeyUsages.Signing});
        var signingKey=new ECDsaCng(k);
        NativeSession474? session=null;
        try{session=new(credential,info.RootElement,signingKey);using var enrolled=await Call(credential,"terminal/register",new{publicKey=signingKey.ExportSubjectPublicKeyInfoPem()},ct);
            if(!enrolled.RootElement.GetProperty("registered").GetBoolean())throw new InvalidOperationException("Terminal não registrado");
            return session;
        }catch{signingKey.Dispose();throw;}
    }
    internal async Task<string> SendCommitted(SqliteConnection db,DailyCloseUi474.VerifiedScope scope,DailyCloseRecord474 closure,CancellationToken ct){
        if(Scope!=scope)throw new InvalidOperationException("Sessão 474 alterada");
        var receipt=CloseReceiptSigner474.SignCommitted(db,Company,Activation,User,Terminal,closure.ClosureId,terminalKey);
        return await new CloseReceiptHttp474(()=>Active?bearer:null).SendAsync(receipt,ct);
    }
    public void Dispose(){disposed=true;terminalKey.Dispose();}
}
