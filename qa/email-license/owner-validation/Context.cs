namespace LealInfoPDV
{
    // The real production activation/licence sources are compiled unchanged.
    // No database/UI is used in this isolated licence test. Any hardware fallback fails.
    internal static class Database
    {
        internal static string DeviceSerial() => throw new InvalidOperationException("Unexpected hardware identity access during email activation.");
    }
}
namespace LealInfoPDV.Licensing
{
    internal static class InstallationLicense
    {
        internal static bool IsActivated(Network.LicenseTerms terms) => terms.Active && terms.ClientCode.Length > 0 && terms.Revision > 0;
    }
}
