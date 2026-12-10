using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LealInfo.PetQa;

public sealed record PetManifest(string ActivationId, string Version, string Sha256, long Size,
    string MinCoreVersion, string MaxCoreVersion, int PetApiVersion);

public static class PetVerifier
{
    private const long MaxPackageBytes = 100L * 1024 * 1024;

    public static PetManifest Verify(string envelopeJson, string publicKeyPem, string signedClientCode,
        string signedActivationId)
    {
        if (!Regex.IsMatch(signedClientCode,"\\A[0-9]{3,9}\\z")) throw new InvalidDataException("wrong_pet_client");
        using var envelope = JsonDocument.Parse(envelopeJson);
        var root = envelope.RootElement;
        var manifest = root.GetProperty("manifest");
        if (manifest.EnumerateObject().Count() != 9 || manifest.GetProperty("schemaVersion").GetInt32() != 2 ||
            manifest.GetProperty("clientCode").GetString() != signedClientCode ||
            manifest.GetProperty("activationId").GetString() != signedActivationId ||
            !Regex.IsMatch(signedActivationId, "\\A[a-f0-9]{64}\\z"))
            throw new InvalidDataException("invalid_manifest_identity");
        var data = new PetManifest(signedActivationId, Text(manifest,"petVersion"), Text(manifest,"sha256"),
            manifest.GetProperty("size").GetInt64(), Text(manifest,"minCoreVersion"), Text(manifest,"maxCoreVersion"),
            manifest.GetProperty("petApiVersion").GetInt32());
        if (!Regex.IsMatch(data.Sha256,"\\A[a-f0-9]{64}\\z") || data.Size < 1 || data.Size > MaxPackageBytes ||
            data.PetApiVersion < 1 || ParseVersion(data.MinCoreVersion) > ParseVersion(data.MaxCoreVersion))
            throw new InvalidDataException("invalid_manifest");
        ParseVersion(data.Version);

        var payload = JsonSerializer.SerializeToUtf8Bytes(new {
            schemaVersion = 2, clientCode = signedClientCode, activationId = data.ActivationId,
            petVersion = data.Version, sha256 = data.Sha256, size = data.Size, minCoreVersion = data.MinCoreVersion,
            maxCoreVersion = data.MaxCoreVersion, petApiVersion = data.PetApiVersion
        });
        var signature = root.GetProperty("signature").GetBytesFromBase64();
        using var key = ECDsa.Create();
        key.ImportFromPem(publicKeyPem);
        if (key.ExportParameters(false).Curve.Oid.Value != "1.2.840.10045.3.1.7" ||
            signature.Length != 64 || !key.VerifyData(payload, signature, HashAlgorithmName.SHA256,
                DSASignatureFormat.IeeeP1363FixedFieldConcatenation))
            throw new CryptographicException("invalid_pet_signature");
        return data;
    }

    public static bool Compatible(PetManifest pet, string coreVersion, int petApiVersion)
    {
        var core = ParseVersion(coreVersion);
        return pet.PetApiVersion == petApiVersion &&
            core >= ParseVersion(pet.MinCoreVersion) && core <= ParseVersion(pet.MaxCoreVersion);
    }

    public static async Task VerifyPackageAsync(Stream package, PetManifest pet, CancellationToken cancel = default)
    {
        if (!package.CanSeek || package.Length != pet.Size) throw new InvalidDataException("integrity_failed");
        package.Position = 0;
        var actual = await SHA256.HashDataAsync(package, cancel);
        if (!CryptographicOperations.FixedTimeEquals(actual, Convert.FromHexString(pet.Sha256)))
            throw new InvalidDataException("integrity_failed");
        package.Position = 0;
    }

    private static string Text(JsonElement obj,string name) =>
        obj.GetProperty(name).GetString() ?? throw new InvalidDataException("invalid_manifest");

    private static Version ParseVersion(string value)
    {
        if (!Regex.IsMatch(value,"\\A[0-9]{1,8}(\\.[0-9]{1,8}){1,3}\\z"))
            throw new InvalidDataException("invalid_version");
        var parts = Array.ConvertAll(value.Split('.'),int.Parse);
        Array.Resize(ref parts,4);
        return new Version(parts[0],parts[1],parts[2],parts[3]);
    }
}
