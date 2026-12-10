using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using LealInfo.PetQa;

namespace LealInfoPDV;

internal static class PetProductionOffers
{
    private static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = false })
    {
        Timeout = TimeSpan.FromSeconds(20),
        MaxResponseContentBufferSize = 65536
    };

    internal sealed record VerifiedOffer(string Envelope, PetManifest Manifest);

    internal static async Task<VerifiedOffer?> QueryAsync(
        PetProductionSession.Session session, string installedVersion, string publicKeyPem, string expectedSpkiSha256,
        CancellationToken cancellationToken)
    {
        if (!PetProductionSession.IsCurrent(session)) return null;
        string code = session.ClientCode;

        using var key = ECDsa.Create();
        key.ImportFromPem(publicKeyPem);
        if (!CryptographicOperations.FixedTimeEquals(
            SHA256.HashData(key.ExportSubjectPublicKeyInfo()), Convert.FromHexString(expectedSpkiSha256)))
            throw new CryptographicException("Chave pública PET de produção divergente.");

        var installed = Version.Parse(installedVersion);
        string core = UpdateManager.CurrentVersion;
        var endpoint = new UriBuilder(PetProductionRoute.ForClient(code))
        {
            Query = $"installed={Uri.EscapeDataString(installedVersion)}&core={Uri.EscapeDataString(core)}&api={PetRuntime.ApiVersion}"
        };
        using var request = new HttpRequestMessage(HttpMethod.Get, endpoint.Uri);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.Bearer);
        using var response = await Client.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
        using var result = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        if (result.RootElement.ValueKind == JsonValueKind.Null) return null;
        var descriptor = result.RootElement;
        if (descriptor.GetProperty("SchemaVersion").GetInt32() != 2 ||
            descriptor.GetProperty("Component").GetString() != "PET" ||
            descriptor.GetProperty("TargetClientCode").GetString() != code)
            throw new InvalidDataException("Oferta PET de produção incompatível.");

        string envelope = descriptor.GetProperty("SignedManifest").GetRawText();
        var offer = PetVerifier.Verify(envelope, publicKeyPem, code, session.ActivationId);
        if (!PetProductionSession.IsCurrent(session) ||
            !PetVerifier.Compatible(offer, core, PetRuntime.ApiVersion) ||
            Normalize(Version.Parse(offer.Version)) <= Normalize(installed))
            return null;
        return new VerifiedOffer(envelope, offer);
    }

    private static Version Normalize(Version version) =>
        new(version.Major, version.Minor, Math.Max(version.Build, 0), Math.Max(version.Revision, 0));
}
