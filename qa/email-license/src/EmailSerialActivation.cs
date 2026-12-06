using System.Net;
using System.Net.Http;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using LealInfoPDV.Network;

namespace LealInfoPDV.Licensing;

internal static class EmailSerialActivation
{
    internal const string BindingMode = "email-serial-v1";
    internal static string NormalizeEmail(string input)
    {
        var email = input.Trim().ToLowerInvariant();
        if (email.Length > 254 || !Regex.IsMatch(email, @"^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$") ||
            !MailAddress.TryCreate(email, out var parsed) || parsed.Address != email)
            throw new InvalidDataException("Informe o e-mail cadastrado na licença.");
        return email;
    }
    internal static string NormalizeSerial(string input)
    {
        var serial = input.Trim().ToUpperInvariant();
        if (!Regex.IsMatch(serial, @"^LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}$"))
            throw new InvalidDataException("Confira o serial recebido por e-mail.");
        return serial;
    }
    internal static string Fingerprint(string email, string serial) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(
            "LEAL-EMAIL-SERIAL-V1\n" + NormalizeEmail(email) + "\n" + NormalizeSerial(serial)))).ToLowerInvariant();
    internal static string Identity(string fingerprint) => "EMAIL1-" + fingerprint;

    internal static LicenseTerms Validate(string signed, string email, string fingerprint, string? publicKey = null)
    {
        var terms = NetworkLicense.Decode(signed, Identity(fingerprint), publicKey ?? SellerPublicKey.Pem);
        if (terms.ActivationBinding != BindingMode || terms.LicensedEmail != NormalizeEmail(email) ||
            !InstallationLicense.IsActivated(terms) || terms.ExpiresUtc <= DateTimeOffset.UtcNow)
            throw new InvalidDataException("E-mail e serial não correspondem a uma licença ativa.");
        return terms;
    }

    // Only an exact, unguessable capability document is readable; no client listing.
    internal static async Task<string> LookupAsync(string email, string serial, CancellationToken cancellationToken = default)
    {
        var id = Fingerprint(email, serial);
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        return await LookupWithClientAsync(email, id, client, cancellationToken);
    }
    internal static async Task<string> LookupWithClientAsync(string email, string id, HttpClient client, CancellationToken cancellationToken = default, string? verificationKey = null)
    {
        if (!Regex.IsMatch(id, "^[0-9a-f]{64}$")) throw new InvalidDataException("Identificador de ativação inválido.");
        var uri = "https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/activationKeys/" + id;
        using var response = await client.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
            throw new InvalidDataException("E-mail ou serial não encontrado. Confira os dados enviados pelo vendedor.");
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException("Não foi possível consultar a ativação. Sua instalação foi preservada. Tente novamente ou contate o vendedor.");
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        using var bounded = new MemoryStream();
        var buffer = new byte[8192]; int read;
        while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
        {
            if (bounded.Length + read > 65536) throw new InvalidDataException("Resposta de ativação inválida.");
            bounded.Write(buffer, 0, read);
        }
        using var document = JsonDocument.Parse(bounded.ToArray());
        return ParseResponse(document.RootElement, email, id, verificationKey);
    }
    internal static string ParseResponse(JsonElement document, string email, string fingerprint, string? publicKey = null)
    {
        var fields = document.GetProperty("fields");
        if (!fields.GetProperty("enabled").GetProperty("booleanValue").GetBoolean())
            throw new InvalidDataException("Licença inativa. Entre em contato com o vendedor.");
        var signed = fields.GetProperty("signedLicense").GetProperty("stringValue").GetString()
            ?? throw new InvalidDataException("Resposta de ativação inválida.");
        Validate(signed, email, fingerprint, publicKey);
        return signed;
    }

    internal static string ResolveLocalIdentity(string path, string? verificationKey = null)
    {
        if (File.Exists(path))
        {
            var state = ProtectedFile.Read<LicenseState>(path);
            if (state.ActivationEmail.Length > 0 || state.ActivationFingerprint.Length > 0)
            {
                if (!Regex.IsMatch(state.ActivationFingerprint, "^[0-9a-f]{64}$"))
                    throw new InvalidDataException("Cadastro protegido de ativação inválido.");
                Validate(state.SignedLicense, state.ActivationEmail, state.ActivationFingerprint, verificationKey);
                return Identity(state.ActivationFingerprint);
            }
            if (string.IsNullOrEmpty(state.SignedLicense)) return "UNACTIVATED";
            return Database.DeviceSerial(); // Compatibility for existing signed hardware licences only.
        }
        return "UNACTIVATED"; // A new installation never needs a Windows or hardware number.
    }
}
