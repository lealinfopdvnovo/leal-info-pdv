using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace LealInfoPDV.Network;

public sealed record LicenseTerms(string ServerSerial, int ComputerLimit, string BillingMode,
    DateTimeOffset? ExpiresUtc, string SellerContact, long Revision, string LicenseId, string Plan = "plus", string ClientCode = "", bool Active = true,
    int? AdditionalTerminals = null)
{
    public string? ActivationBinding { get; init; }
    public string? LicensedEmail { get; init; }
    public int TotalComputers => AdditionalTerminals is int extra ? 2 + extra : Math.Max(2, ComputerLimit);
}
public sealed record SignedLicense(string Payload, string Signature);
internal sealed record RegisteredDevice(string Serial, string PublicKey, string Name);
internal sealed class LicenseState
{
    public string SignedLicense { get; set; } = "";
    public List<RegisteredDevice> Devices { get; set; } = new();
    public DateTimeOffset LastSeenUtc { get; set; }
    public string ActivationEmail { get; set; } = "";
    public string ActivationFingerprint { get; set; } = "";
}

public sealed class NetworkLicense
{
    private readonly object gate = new();
    private readonly string path;
    private string serial;
    private readonly string publicKey;
    private LicenseState state;
    public NetworkLicense(string path, string serial, string? verificationKey = null)
    {
        this.path = path; this.serial = serial; publicKey = verificationKey ?? SellerPublicKey.Pem;
        state = File.Exists(path) ? ProtectedFile.Read<LicenseState>(path) : new();
        if (!File.Exists(path)) Save();
    }
    public static string LimitNotice(int limit, string contact = "") =>
        "LIMITE DE COMPUTADORES ATINGIDO\n\nSua licença já está utilizando todos os computadores disponíveis.\n\n" +
        "Para adicionar outro caixa ou terminal, adquira uma licença de ponto adicional.\n\nEntre em contato com o vendedor." +
        (string.IsNullOrWhiteSpace(contact) ? "" : $"\n\nContato: {contact}");
    public LicenseTerms Terms
    {
        get { lock (gate) return TermsUnsafe(); }
    }
    public int RegisteredCount { get { lock (gate) return 1 + state.Devices.Count; } }
    private LicenseTerms TermsUnsafe() => string.IsNullOrEmpty(state.SignedLicense)
        ? new(serial, 2, "a_definir", null, "", 0, "BASE") : Verify(state.SignedLicense);
    private LicenseTerms Verify(string text) => Decode(text, serial, publicKey);
    internal static LicenseTerms Decode(string text, string serial, string publicKey)
    {
        var envelope = JsonSerializer.Deserialize<SignedLicense>(text) ?? throw new InvalidDataException("Licença inválida.");
        var payload = Convert.FromBase64String(envelope.Payload);
        using var rsa = RSA.Create(); rsa.ImportFromPem(publicKey);
        if (!rsa.VerifyData(payload, Convert.FromBase64String(envelope.Signature), HashAlgorithmName.SHA256, RSASignaturePadding.Pss))
            throw new InvalidDataException("A assinatura da licença é inválida. Contate o vendedor.");
        var terms = JsonSerializer.Deserialize<LicenseTerms>(payload) ?? throw new InvalidDataException("Licença inválida.");
        if (terms.ServerSerial != serial || terms.Plan is not ("standard" or "plus" or "pro") ||
            (terms.ClientCode.Length > 0 && !System.Text.RegularExpressions.Regex.IsMatch(terms.ClientCode, @"^[0-9]{3,9}$")) || terms.ComputerLimit < (terms.Plan == "standard" && terms.AdditionalTerminals == null ? 1 : 2) || terms.ComputerLimit > 1000 || terms.Revision < 1 ||
            terms.AdditionalTerminals is < 0 or > 998 || (terms.AdditionalTerminals != null && terms.ComputerLimit != terms.TotalComputers) ||
            terms.BillingMode is not ("unico" or "mensal") || (terms.BillingMode == "mensal" && terms.ExpiresUtc == null) ||
            (terms.BillingMode == "unico" && terms.ExpiresUtc != null) || string.IsNullOrWhiteSpace(terms.LicenseId))
            throw new InvalidDataException("Esta licença não é válida para este servidor ou modalidade.");
        if (terms.ActivationBinding != null &&
            (terms.ActivationBinding != Licensing.EmailSerialActivation.BindingMode ||
             !System.Text.RegularExpressions.Regex.IsMatch(terms.ServerSerial, "^EMAIL1-[0-9a-f]{64}$") ||
             terms.LicensedEmail != Licensing.EmailSerialActivation.NormalizeEmail(terms.LicensedEmail ?? "")))
            throw new InvalidDataException("Vínculo da licença inválido.");
        return terms;
    }
    internal void ActivateEmail(string signed, string email, string shortSerial)
    {
        lock (gate)
        {
            var normalized = Licensing.EmailSerialActivation.NormalizeEmail(email);
            var fingerprint = Licensing.EmailSerialActivation.Fingerprint(normalized, shortSerial);
            var terms = Licensing.EmailSerialActivation.Validate(signed, normalized, fingerprint, publicKey);
            var current = TermsUnsafe();
            if (current.ClientCode.Length > 0 && terms.ClientCode != current.ClientCode)
                throw new InvalidDataException("A licença pertence a outro cliente. Os dados existentes foram preservados.");
            if (terms.Revision < current.Revision ||
                (terms.Revision == current.Revision && signed != state.SignedLicense))
                throw new InvalidDataException("Esta licença foi substituída por uma revisão mais recente.");
            if (terms.TotalComputers < RegisteredCount || terms.ExpiresUtc <= EffectiveNow())
                throw new InvalidDataException("Licença incompatível com os pontos cadastrados ou vencida.");
            var previous = state; var previousSerial = serial;
            state = new LicenseState { SignedLicense = signed, Devices = previous.Devices,
                LastSeenUtc = previous.LastSeenUtc, ActivationEmail = normalized,
                ActivationFingerprint = fingerprint };
            serial = terms.ServerSerial;
            try { Save(); } catch { state = previous; serial = previousSerial; throw; }
        }
    }
    public void Import(string text)
    {
        lock (gate)
        {
            var terms = Verify(text);
            if (TermsUnsafe().ClientCode.Length>0 && terms.ClientCode!=TermsUnsafe().ClientCode)throw new InvalidDataException("A licença pertence a outro código de cliente.");
            if (terms.Revision <= TermsUnsafe().Revision) throw new InvalidDataException("Esta licença já foi aplicada ou foi substituída por uma mais recente.");
            if (terms.TotalComputers < RegisteredCount) throw new InvalidDataException("A licença possui menos pontos que os computadores já cadastrados.");
            if (terms.ExpiresUtc <= EffectiveNow()) throw new InvalidDataException("A licença está vencida. Contate o vendedor.");
            state.SignedLicense = text; Save();
        }
    }
    // A mesma chave pode concluir uma ativação interrompida; uma revisão substituída nunca volta a valer.
    internal void Activate(string text)
    {
        lock (gate)
        {
            var terms = Verify(text);
            if (terms.ClientCode.Length == 0) throw new InvalidDataException("Esta licença antiga não contém o código do cliente. Solicite ao vendedor uma nova chave de ativação para este serial.");
            var current = TermsUnsafe();
            if (terms == current)
            {
                CheckAccess();
                return;
            }
            Import(text);
            CheckAccess();
        }
    }
    private DateTimeOffset EffectiveNow()
    {
        var now = DateTimeOffset.UtcNow;
        if (now > state.LastSeenUtc) state.LastSeenUtc = now;
        return state.LastSeenUtc;
    }
    public void CheckAccess() => CheckAccessCore(true);
    internal void CheckAccessReadOnly() => CheckAccessCore(false);
    private void CheckAccessCore(bool persist)
    {
        lock (gate)
        {
            var terms = TermsUnsafe();
            if (!terms.Active) throw new InvalidOperationException("A licença está inativa. Entre em contato com o vendedor.");
            var now = EffectiveNow(); if(persist)Save();
            if (terms.ExpiresUtc <= now) throw new InvalidOperationException("A licença mensal está vencida. Entre em contato com o vendedor para renovar." +
                (string.IsNullOrWhiteSpace(terms.SellerContact) ? "" : "\nContato: " + terms.SellerContact));
        }
    }
    internal void Reload() { lock(gate) state=ProtectedFile.Read<LicenseState>(path); }
    internal string SignedText { get { lock(gate) return state.SignedLicense; } }
    internal void Register(string deviceSerial, string key, string name)
    {
        lock (gate)
        {
            CheckAccess();
            if (string.IsNullOrWhiteSpace(deviceSerial) || string.IsNullOrWhiteSpace(key) || deviceSerial == serial)
                throw new InvalidOperationException("Identificação de computador inválida.");
            var existing = state.Devices.FirstOrDefault(d => d.Serial == deviceSerial);
            if (existing != null)
            {
                if (existing.PublicKey != key) throw new InvalidOperationException("Este computador foi reinstalado ou a identidade mudou. Contate o vendedor.");
                return;
            }
            if (state.Devices.Any(d => d.PublicKey == key)) throw new InvalidOperationException("Identidade já utilizada por outro computador. Contate o vendedor.");
            var terms = TermsUnsafe();
            if (RegisteredCount >= terms.TotalComputers) throw new InvalidOperationException(LimitNotice(terms.TotalComputers, terms.SellerContact));
            state.Devices.Add(new(deviceSerial, key, name)); Save();
        }
    }
    private void Save() => ProtectedFile.Write(path, state);
}

internal static class ProtectedFile
{
    // Licença, identidade e cadastro não ficam em configurações editáveis do banco.
    internal static T Read<T>(string path) => JsonSerializer.Deserialize<T>(ProtectedData.Unprotect(
        File.ReadAllBytes(path), null, DataProtectionScope.CurrentUser)) ?? throw new InvalidDataException("Arquivo protegido inválido.");
    internal static void Write<T>(string path, T value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(temp, ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(value), null, DataProtectionScope.CurrentUser));
            File.Move(temp, path, true);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}

