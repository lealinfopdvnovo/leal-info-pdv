using System.Text;
using System.Text.Json;

namespace LealInfoPDV.Pets.Shared;

internal static class PhoneAccess
{
    static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(30),MaxResponseContentBufferSize=16384};
    internal static async Task<JsonElement> Call(string action,JsonElement request,string activation,Func<Task<string?>> bearer,CancellationToken ct)
    {
        string Value(string name)=>request.TryGetProperty(name,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
        var token=await bearer();
        if(token==null)throw new InvalidOperationException("Licença online indisponível.");
        var values=new Dictionary<string,object?>{
            ["email"]=Value("email"),["token"]=Value("accountToken"),["deviceId"]=Value("deviceId"),
            ["hostBearer"]="Bearer "+token,["clientCode"]=MobileConfiguration.Current.ClientCode,["binding"]=activation,
            ["phoneAction"]=action,["grant"]=Value("phoneGrant"),["challenge"]=Value("phoneChallenge"),
            ["code"]=Value("phoneCode"),["lease"]=Value("phoneLease")
        };
        if(request.TryGetProperty("replaceEpoch",out var epoch)&&epoch.TryGetInt64(out var number))values["replaceEpoch"]=number;
        using var body=new StringContent(JsonSerializer.Serialize(values),Encoding.UTF8,"application/json");
        using var response=await Http.PostAsync("https://leal-pdv-apk-auth-006.lealinfopdvnovo.workers.dev/auth/v2/pdv",body,ct);
        using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        var result=json.RootElement.Clone();
        if(!response.IsSuccessStatusCode&&!result.TryGetProperty("error",out _))throw new InvalidOperationException("Autorização indisponível.");
        return result;
    }
    internal static JsonElement With(JsonElement source,string key,string value)
    {
        var copy=JsonSerializer.Deserialize<Dictionary<string,JsonElement>>(source.GetRawText())!;
        copy[key]=JsonSerializer.SerializeToElement(value);return JsonSerializer.SerializeToElement(copy);
    }
}
