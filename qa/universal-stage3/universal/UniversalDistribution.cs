using System.Text.Json;
using LealInfo.Components;
using LealInfoPDV.Licensing;

namespace LealInfoPDV;

// A signed product entitlement, never a client number heuristic or editable setting.
internal static class UniversalDistribution
{
    internal const string Profile="universal-v1";
    internal static bool UsesCommonOnly(string app)
    {
        var license=InstallationLicense.Current;
        if(license is null || !InstallationLicense.IsActivated(license) || !license.Active ||
           license.ExpiresUtc<=DateTimeOffset.UtcNow || license.DistributionProfile!=Profile ||
           license.ActivationBinding!=EmailSerialActivation.BindingMode ||
           !ClientUpdateIdentity.IsValidClientCode(license.ClientCode) ||
           !ClientPolicy.Default.IsActive(license.ClientCode))return false;
        // An existing accessory, even incomplete, stays under the original loader/protections.
        string pet=Path.Combine(app,"Extensions","PET");
        if(Directory.Exists(pet)||File.Exists(pet))return false;
        string exe=Path.Combine(app,"LealInfoPDV.exe");
        if(File.Exists(exe)){
            using var file=File.OpenRead(exe);
            if(file.Length>=16){file.Position=file.Length-16;var magic=new byte[16];file.ReadExactly(magic);
                if(magic.AsSpan().SequenceEqual(System.Text.Encoding.ASCII.GetBytes("LEAL-PET-BOOT-01")))return false;}
        }
        return true;
    }
    internal static Installed Installed(string identity,string global,string app)
    {
        if(InstallationLicense.Current?.ClientCode!=identity)throw new InvalidDataException("A identidade da atualização não corresponde à licença.");
        if(UsesCommonOnly(app))return new(global,"0.0",identity,null,null,PetRuntime.ApiVersion);
        string manifest=Path.Combine(app,"Extensions","PET","manifest.json");
        if(!File.Exists(manifest))throw new InvalidDataException("PET existente sem manifesto. Seus arquivos foram preservados.");
        using var json=JsonDocument.Parse(File.ReadAllText(manifest));
        var pet=json.RootElement;
        if(pet.GetProperty("Identity").GetString()!=identity)throw new InvalidDataException("PET pertence a outro cliente.");
        string? Bound(string name)=>pet.TryGetProperty(name,out var value)?value.GetString():null;
        string? minimum=Bound("MinGlobalVersion"),maximum=Bound("MaxGlobalVersionExclusive");
        if(minimum is null||maximum is null)throw new InvalidDataException("PET sem compatibilidade declarada. Migração precisa ser validada antes de atualizar componentes.");
        IndependentUpdater.ValidateCompatibility(global,minimum,maximum);
        return new(global,PetRuntime.CurrentVersion??"",identity,minimum,maximum,PetRuntime.ApiVersion);
    }
}
