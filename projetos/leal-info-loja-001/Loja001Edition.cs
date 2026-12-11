namespace LealInfoPDV;

internal static class Loja001Edition
{
    internal static bool IsTrial => true;
    internal static bool Accepts(string? clientCode) =>
        string.Equals(clientCode, "001", StringComparison.Ordinal);

    internal static string IsolatedRoot(Environment.SpecialFolder folder) =>
        Path.Combine(Environment.GetFolderPath(folder), "LealInfoLoja001-Homologacao");
}
