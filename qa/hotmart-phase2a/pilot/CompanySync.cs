using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Net.Http.Json;
using System.Text.Json;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;

namespace LealInfoPDV;

// This source is included only by the Phase 2A QA build recipe.
internal static class CompanySync
{
    private sealed record Pending(string ClientCode, string Email, string Serial, string? Token,
        string? CompanyName, string? DeliveredName);
    private sealed record Reserved(string ClientCode, string Token);

    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly HttpClient Http = new(new HttpClientHandler
    {
        AllowAutoRedirect = false
    }) { Timeout = TimeSpan.FromSeconds(8) };
    private static string QueuePath => Path.Combine(Database.AppFolder, "phase2a-company-sync.protected");
    private static readonly Uri Origin = new("https://leal-pdv-hotmart37.lealinfopdvnovo.workers.dev/");
    internal static bool IsPilotCode(string? code) => code is "006" or "007";

    internal static async Task RememberActivationAsync(string email, string serial)
    {
        if (InstallationLicense.Current is not { Active: true, ActivationBinding: "email-serial-v1" } terms ||
            !IsPilotCode(terms.ClientCode))
            return;
        await Gate.WaitAsync();
        try
        {
            var past = Read();
            if (past?.ClientCode != terms.ClientCode || past.Email != email || past.Serial != serial)
                ProtectedFile.Write(QueuePath, new Pending(terms.ClientCode, email, serial, null, null, null));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException) { }
        finally { Gate.Release(); }
        _ = RetryAsync();
    }

    internal static async Task RememberCompanyAsync(string tradeName, string legalName)
    {
        var name = (string.IsNullOrWhiteSpace(tradeName) ? legalName : tradeName).Trim();
        if (name.Length == 0 || name.Length > 120) return;
        await Gate.WaitAsync();
        try
        {
            var pending = Read();
            if (MatchesActiveLicense(pending) && pending!.CompanyName != name)
                ProtectedFile.Write(QueuePath, pending with { CompanyName = name });
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException) { }
        finally { Gate.Release(); }
        _ = RetryAsync();
    }

    internal static async Task RetryAsync()
    {
        if (!await Gate.WaitAsync(0)) return;
        try
        {
            var pending = Read();
            if (!MatchesActiveLicense(pending)) return;
            for (var attempt = 0; attempt < 2; attempt++)
            {
                if (pending!.Token == null)
                {
                    using var reserve = await Http.PostAsJsonAsync(new Uri(Origin, "/v1/company-sync/reserve"),
                        new { pending.Email, pending.Serial });
                    if (!reserve.IsSuccessStatusCode) return;
                    var data = await reserve.Content.ReadFromJsonAsync<Reserved>(Json);
                    if (data?.ClientCode != pending.ClientCode || string.IsNullOrWhiteSpace(data.Token)) return;
                    pending = pending with { Token = data.Token };
                    ProtectedFile.Write(QueuePath, pending);
                }
                if (pending.CompanyName == null || pending.CompanyName == pending.DeliveredName) return;
                using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(Origin, "/v1/company-sync/company"))
                {
                    Content = JsonContent.Create(new { companyName = pending.CompanyName })
                };
                request.Headers.Authorization = new("Bearer", pending.ClientCode + "." + pending.Token);
                using var response = await Http.SendAsync(request);
                if (response.StatusCode == HttpStatusCode.Forbidden)
                {
                    pending = pending with { Token = null };
                    ProtectedFile.Write(QueuePath, pending);
                    continue;
                }
                if (response.StatusCode == HttpStatusCode.NoContent)
                    ProtectedFile.Write(QueuePath, pending with { DeliveredName = pending.CompanyName });
                return;
            }
        }
        catch (Exception e) when (e is IOException or HttpRequestException or TaskCanceledException or JsonException
            or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException) { }
        finally { Gate.Release(); }
    }

    private static Pending? Read() => File.Exists(QueuePath) ? ProtectedFile.Read<Pending>(QueuePath) : null;
    private static bool MatchesActiveLicense(Pending? pending) => pending != null && IsPilotCode(pending.ClientCode) &&
        InstallationLicense.Current is { Active: true, ActivationBinding: "email-serial-v1" } terms &&
        terms.ClientCode == pending.ClientCode &&
        terms.ServerSerial == EmailSerialActivation.Identity(EmailSerialActivation.Fingerprint(pending.Email, pending.Serial));
}
