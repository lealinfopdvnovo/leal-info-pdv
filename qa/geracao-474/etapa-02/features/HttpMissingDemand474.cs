using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
namespace LealInfoPDV.Generation474;
// Only the authenticated 474 host can supply its current session. No legacy
// URL, token read from settings, or user-selected company is permitted here.
internal sealed class HttpMissingDemand474 : IMissingDemand474
{
    static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = TimeSpan.FromSeconds(15) };
    static readonly Uri Root = new("https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/features/desktop/missing/");
    readonly Func<string?> currentSession;
    internal HttpMissingDemand474(Func<string?> currentSession) => this.currentSession = currentSession ?? throw new ArgumentNullException(nameof(currentSession));
    async Task<JsonDocument> Call(string action,object data,CancellationToken ct)
    {
        var token=currentSession();
        if(token==null||!System.Text.RegularExpressions.Regex.IsMatch(token,"^[A-Za-z0-9_-]{43,128}$"))throw new InvalidOperationException("Sessão 474 indisponível");
        using var request=new HttpRequestMessage(HttpMethod.Post,new Uri(Root,action));
        request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",token);
        request.Content=JsonContent.Create(data);
        using var response=await Http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,ct);
        response.EnsureSuccessStatusCode();
        if(response.Content.Headers.ContentType?.MediaType!="application/json")throw new InvalidDataException();
        using var stream=await response.Content.ReadAsStreamAsync(ct);
        using var bytes=new MemoryStream();byte[] buffer=new byte[4096];
        for(int n;(n=await stream.ReadAsync(buffer.AsMemory(),ct))>0;){if(bytes.Length+n>1024*1024)throw new InvalidDataException();bytes.Write(buffer,0,n);}
        if(!String.Equals(token,currentSession(),StringComparison.Ordinal))throw new InvalidOperationException("Sessão alterada");
        return JsonDocument.Parse(bytes.ToArray());
    }
    public async Task RecordAsync(string requestId,string name,int quantity,CancellationToken ct)
    {
        using var result=await Call("record",new {requestId,name,quantity},ct);
        if(!result.RootElement.TryGetProperty("duplicate",out var d)||d.ValueKind is not (JsonValueKind.True or JsonValueKind.False))throw new InvalidDataException();
    }
    public async Task<IReadOnlyList<DemandRow474>> ListAsync(CancellationToken ct)
    {
        using var result=await Call("list",new Dictionary<string,string>(),ct);
        var rows=new List<DemandRow474>();
        foreach(var item in result.RootElement.GetProperty("rows").EnumerateArray()){
            var name=item.GetProperty("name").GetString();var count=item.GetProperty("quantity").GetInt32();
            if(String.IsNullOrWhiteSpace(name)||count<1)throw new InvalidDataException();rows.Add(new(name,count));
        }
        return rows;
    }
}
