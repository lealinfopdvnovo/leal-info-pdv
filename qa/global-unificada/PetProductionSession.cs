using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;

namespace LealInfoPDV;

internal static class PetProductionSession
{
    internal sealed record Session(string ClientCode, string ActivationId, string Bearer, DateTimeOffset ExpiresAt, long Revision);

    private sealed record Challenge(string Id, string Nonce);
    private sealed record Issued(string ClientCode, string ActivationId, string Token, long ExpiresAt);

    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = false })
    {
        Timeout = TimeSpan.FromSeconds(20), MaxResponseContentBufferSize = 16384
    };
    private static Session? cachedSession;

    internal static bool TryIdentity(out string clientCode, out string activationId)
    {
        clientCode = activationId = "";
        if (InstallationLicense.Current is not { Active: true } terms ||
            !InstallationLicense.IsActivated(terms) || terms.ExpiresUtc <= DateTimeOffset.UtcNow ||
            !Regex.IsMatch(terms.ClientCode ?? "", @"\A[0-9]{3,9}\z"))
            return false;

        if (terms.ActivationBinding == "email-serial-v1")
        {
            if (!Regex.IsMatch(terms.ServerSerial, @"\AEMAIL1-[a-f0-9]{64}\z")) return false;
            activationId = terms.ServerSerial[7..];
        }
        else
        {
            if (!string.IsNullOrEmpty(terms.ActivationBinding) || string.IsNullOrWhiteSpace(terms.ServerSerial))
                return false;
            activationId = Convert.ToHexString(SHA256.HashData(
                Encoding.UTF8.GetBytes($"LEAL-PET-LEGACY-V1\n{terms.ClientCode}\n{terms.ServerSerial}"))).ToLowerInvariant();
        }
        clientCode = terms.ClientCode;
        return true;
    }

    internal static bool IsCurrent(Session session) =>
        session.ExpiresAt > DateTimeOffset.UtcNow && TryIdentity(out var code, out var id) &&
        session.ClientCode == code && session.ActivationId == id &&
        InstallationLicense.Current?.Revision == session.Revision;

    internal static async Task<Session?> GetAsync()
    {
        if (!TryIdentity(out var code, out var id)) return null;
        await Gate.WaitAsync();
        try
        {
            if (cachedSession is { } cached && IsCurrent(cached) && cached.ExpiresAt > DateTimeOffset.UtcNow.AddSeconds(30))
                return cached;
            cachedSession = null;

            if (!TryIdentity(out var currentCode, out var currentId) || currentCode != code || currentId != id)
                return null;
            var revision = InstallationLicense.Current?.Revision;
            if (revision is null) return null;
            Uri endpoint = PetProductionRoute.ForClient(code);
            HttpResponseMessage result;
            if (InstallationLicense.Current?.ActivationBinding == "email-serial-v1")
            {
                var credentials = await CompanySync.GetPetEnrollmentAsync();
                if (credentials is not { } value) return null;
                result = await Client.PostAsJsonAsync(new Uri(endpoint, "session/email"),
                    new { email = value.Email, serial = value.Serial });
            }
            else
            {
                result = await CompleteLegacyAsync(endpoint, code, id);
            }
            using var response = result;
            response.EnsureSuccessStatusCode();
            var issued = await response.Content.ReadFromJsonAsync<Issued>();
            if (issued is null || issued.ClientCode != code || issued.ActivationId != id ||
                !Regex.IsMatch(issued.Token, @"\A[A-Za-z0-9_-]{40,128}\z"))
                throw new InvalidDataException("Sessão PET inválida.");
            var expiry = DateTimeOffset.FromUnixTimeSeconds(issued.ExpiresAt);
            if (expiry <= DateTimeOffset.UtcNow || expiry > DateTimeOffset.UtcNow.AddMinutes(10))
                throw new InvalidDataException("Validade da sessão PET inválida.");
            var session = new Session(code, id, code + "." + issued.Token, expiry, revision.Value);
            if (IsCurrent(session)) cachedSession = session;
            return cachedSession;
        }
        finally { Gate.Release(); }
    }

    private static async Task<HttpResponseMessage> CompleteLegacyAsync(Uri endpoint, string code, string id)
    {
        var license = InstallationLicense.Store?.SignedText;
        if (string.IsNullOrEmpty(license) || !TryIdentity(out var currentCode, out var currentId) ||
            currentCode != code || currentId != id)
            throw new InvalidOperationException("Licença PET legada sem sessão válida.");
        using var challengeResponse = await Client.PostAsJsonAsync(new Uri(endpoint, "session/challenge"),
            new { signedLicense = license, publicKey = NetworkIdentity.Key.PublicKey });
        challengeResponse.EnsureSuccessStatusCode();
        var challenge = await challengeResponse.Content.ReadFromJsonAsync<Challenge>();
        if (challenge is null || !Regex.IsMatch(challenge.Id, @"\A[a-f0-9]{32}\z") ||
            !Regex.IsMatch(challenge.Nonce, @"\A[a-f0-9]{64}\z"))
            throw new InvalidDataException("Desafio PET legado inválido.");
        var proof = Encoding.UTF8.GetBytes(
            $"LEAL-PET-LEGACY-PROOF-V1\n{code}\n{id}\n{challenge.Id}\n{challenge.Nonce}");
        return await Client.PostAsJsonAsync(new Uri(endpoint, "session/complete"),
            new { challengeId = challenge.Id, signature = NetworkIdentity.Sign(Convert.ToBase64String(proof)) });
    }
}
