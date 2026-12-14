using System.Reflection;
using System.Text.RegularExpressions;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal sealed record MobileConfiguration(string ClientCode)
{
    internal const string BaseOrigin = "https://leal-pdv-mobile.lealinfopdvnovo.workers.dev";
    internal string PetVersion => "10.471";
    internal string QrVersion => "2";
    internal string RelayOrigin => BaseOrigin + "/clients/" + ClientCode;
    internal string PairingFile => $"mobile-{ClientCode}-pairing.bin";
    internal string PairingContext => $"LealInfoPDV/{ClientCode}/pairing/v1";
    internal string AutostartName => $"LealInfoPDV-10471-Sync-{ClientCode}";
    internal string HostFolder => $"sync-host-{ClientCode}";
    internal string LockPrefix => $"mobile-{ClientCode}-";
    internal string ApkFolder => $"apk-{ClientCode}";
    internal static bool AllowsPlan(string? plan) => plan is "plus" or "pro";

    internal static MobileConfiguration Current
    {
        get
        {
#if SYNC_BACKGROUND
            BackgroundPolicy.RefreshLicense();
#endif
            var type = typeof(IPetToolbarHost).Assembly.GetType("LealInfoPDV.PetProductionSession", true)!;
            object?[] args = { null, null };
            var method = type.GetMethod("TryIdentity", BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic)!;
            if (method.Invoke(null,args) is not true || args[0] is not string code ||
                !Regex.IsMatch(code, @"\A[0-9]{3,9}\z"))
                throw new InvalidDataException("Licença da instalação indisponível.");
            if (code is "004" or "006" or "008") throw new InvalidDataException("Licença aposentada.");
            return new MobileConfiguration(code);
        }
    }
}

