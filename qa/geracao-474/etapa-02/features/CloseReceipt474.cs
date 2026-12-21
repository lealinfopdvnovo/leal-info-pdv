using System;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace LealInfoPDV.Generation474;
internal sealed record CloseReceipt474(string TerminalId,string ClosureId,string BusinessDay,long TotalSoldCents,string Signature);
internal static class CloseReceiptSigner474
{
    // Called only with the verified 474 scope, its isolated database and the
    // already enrolled terminal's non-exportable key. Never generate a
    // replacement key here; never send user-entered totals.
    internal static CloseReceipt474 SignCommitted(SqliteConnection db,string company,string activation,string user,string terminalId,string closureId,ECDsa key)
    {
        foreach(var id in new[]{company,activation,user,terminalId,closureId})
            if(id==null||!Regex.IsMatch(id,"^[A-Za-z0-9_-]{16,128}$"))throw new InvalidOperationException("Identidade 474 inválida");
        if(key.KeySize!=256)throw new InvalidOperationException("Chave 474 incompatível");
        using var sql=db.CreateCommand();
        sql.CommandText="SELECT business_day,total_cents FROM close_outbox_474 WHERE company=$company AND activation=$activation AND closure_id=$id";
        sql.Parameters.AddWithValue("$company",company);sql.Parameters.AddWithValue("$activation",activation);sql.Parameters.AddWithValue("$id",closureId);
        using var row=sql.ExecuteReader();
        if(!row.Read())throw new InvalidOperationException("Fechamento não confirmado");
        var day=row.GetString(0);var cents=row.GetInt64(1);
        if(!DateOnly.TryParseExact(day,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out _)||cents<0||cents>9007199254740991L)throw new InvalidOperationException("Registro 474 inválido");
        var message=Encoding.ASCII.GetBytes(string.Join("\n","474:committed-close:v1",company,activation,user,terminalId,closureId,day,cents.ToString(CultureInfo.InvariantCulture)));
        var signature=key.SignData(message,HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        return new(terminalId,closureId,day,cents,Convert.ToBase64String(signature));
    }
}

// Explicit send after a committed close, never retries automatically.
// Caller supplies only the verified native 474 session and enrolled key.
internal sealed class CloseReceiptHttp474
{
    static readonly System.Net.Http.HttpClient Http=new(new System.Net.Http.HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(20)};
    static readonly Uri Endpoint=new("https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/features/desktop/close/receipt");
    readonly Func<string?> currentSession;
    internal CloseReceiptHttp474(Func<string?> currentSession)=>this.currentSession=currentSession??throw new ArgumentNullException(nameof(currentSession));
    internal async System.Threading.Tasks.Task<string> SendAsync(CloseReceipt474 receipt,System.Threading.CancellationToken cancellationToken)
    {
        var token=currentSession();
        if(token==null||!Regex.IsMatch(token,"^[A-Za-z0-9_-]{43,128}$"))throw new InvalidOperationException("Sessão 474 indisponível");
        using var req=new System.Net.Http.HttpRequestMessage(System.Net.Http.HttpMethod.Post,Endpoint);
        req.Headers.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",token);
        req.Content=System.Net.Http.Json.JsonContent.Create(new {terminalId=receipt.TerminalId,closureId=receipt.ClosureId,businessDay=receipt.BusinessDay,totalSoldCents=receipt.TotalSoldCents,signature=receipt.Signature});
        using var response=await Http.SendAsync(req,System.Net.Http.HttpCompletionOption.ResponseHeadersRead,cancellationToken);
        response.EnsureSuccessStatusCode();
        if(response.Content.Headers.ContentType?.MediaType!="application/json")throw new System.IO.InvalidDataException();
        using var input=await response.Content.ReadAsStreamAsync(cancellationToken);
        using var output=new System.IO.MemoryStream();var bytes=new byte[1024];
        for(int count;(count=await input.ReadAsync(bytes.AsMemory(),cancellationToken))>0;){if(output.Length+count>4096)throw new System.IO.InvalidDataException();output.Write(bytes,0,count);}
        if(!String.Equals(token,currentSession(),StringComparison.Ordinal))throw new InvalidOperationException("Sessão alterada");
        using var json=System.Text.Json.JsonDocument.Parse(output.ToArray());var root=json.RootElement;
        if(root.TryGetProperty("duplicate",out var duplicate)&&duplicate.ValueKind==System.Text.Json.JsonValueKind.True)return "Fechamento já registrado; nenhum novo envio.";
        if(!root.TryGetProperty("queued",out var queued)||queued.ValueKind!=System.Text.Json.JsonValueKind.True)throw new System.IO.InvalidDataException();
        var state=root.TryGetProperty("push",out var push)?push.GetString():null;
        return state=="accepted_by_fcm"?"Alerta aceito pelo Firebase; recebimento no celular ainda não confirmado.":"Alerta registrado; envio não confirmado.";
    }
}
