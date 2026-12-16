using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
namespace LealInfoPDV;
internal static class PetUpdateCompatibility
{
    internal static (string? Minimum,string? Maximum) Read(string root,string identity,string? loadedVersion,string coreVersion)
    {
        string extensions=Path.Combine(root,"Extensions"),folder=Path.Combine(extensions,"PET"),manifest=Path.Combine(folder,"manifest.json");
        foreach(var p in new[]{extensions,folder,manifest})
            if((File.Exists(p)||Directory.Exists(p)) && (File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)
                throw new InvalidDataException("Redirecionamento PET recusado.");
        if(!File.Exists(manifest))
        {
            if(!string.IsNullOrWhiteSpace(loadedVersion)||File.Exists(folder)||(Directory.Exists(folder)&&Directory.EnumerateFileSystemEntries(folder).Any()))
                throw new InvalidDataException("PET local incompleto; arquivos preservados.");
            return (null,null);
        }
        using var doc=JsonDocument.Parse(File.ReadAllText(manifest));var m=doc.RootElement;
        string? Get(string k)=>m.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString():null;
        var version=Get("Version");var assembly=Get("Assembly");
        if(string.IsNullOrEmpty(loadedVersion)||version!=loadedVersion||Get("Identity")!=identity||
            !Regex.IsMatch(version??"", @"\A1\.\d+(?:\.\d+)*\z")||m.GetProperty("ApiVersion").GetInt32()!=1||
            string.IsNullOrWhiteSpace(assembly)||assembly!=Path.GetFileName(assembly)||!assembly.EndsWith(".dll",StringComparison.OrdinalIgnoreCase)||assembly.Contains(':')||assembly.Contains('\\'))
            throw new InvalidDataException("PET não validado para esta instalação.");
        string dll=Path.Combine(folder,assembly);
        if(!File.Exists(dll)||(File.GetAttributes(dll)&FileAttributes.ReparsePoint)!=0||
            !Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dll))).Equals(Get("Sha256"),StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Integridade PET inválida.");
        var min=Get("MinGlobalVersion");var max=Get("MaxGlobalVersionExclusive");
        if(min==null||max==null)throw new InvalidDataException("Compatibilidade PET ausente.");
        LealInfo.Components.IndependentUpdater.ValidateCompatibility(coreVersion,min,max);
        return (min,max);
    }
}