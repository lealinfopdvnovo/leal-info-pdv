using System.Text.Json;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Reflection;
using LealInfo.Components;
using LealInfoPDV.Licensing;

namespace LealInfoPDV;

// A signed product entitlement, never a client number heuristic or editable setting.
internal static class UniversalDistribution
{
    internal const string Profile="universal-v1";
    internal static bool IsUniversalProduct(string app)
    {
        string marker=Path.Combine(app,"universal.profile");
        if(File.Exists(marker)&&(File.GetAttributes(marker)&FileAttributes.ReparsePoint)==0&&
           new FileInfo(marker).Length<=128&&File.ReadAllText(marker).Trim()==Profile)return true;
        return Path.GetFullPath(app).TrimEnd(Path.DirectorySeparatorChar).Equals(
            Path.GetFullPath(AppContext.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar),StringComparison.OrdinalIgnoreCase)&&
            typeof(UniversalDistribution).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>()
                .Any(a=>a.Key=="InstallerProduct"&&a.Value==Profile);
    }
    internal static bool RequiresEmailActivation(LealInfoPDV.Network.LicenseTerms? license,string app)=>
        IsUniversalProduct(app)&&license?.ActivationBinding!=EmailSerialActivation.BindingMode;
    internal static void RequireUniversalReady(string app)
    {
        if(!IsUniversalProduct(app))return;
        var license=InstallationLicense.Current;
        if(license is null||!InstallationLicense.IsActivated(license)||RequiresEmailActivation(license,app)||license.ExpiresUtc<=DateTimeOffset.UtcNow)
            throw new InvalidDataException("Ative o produto universal com o e-mail e o serial da licença. Seus cadastros e backups foram preservados.");
        if(!ClientPolicy.Default.IsActive(license.ClientCode))throw new InvalidDataException("Licença inativa para este produto.");
    }
    internal static bool SupportsLegacyCommonFeed(JsonElement feed)=>
        UsesCommonOnly(AppContext.BaseDirectory)&&!feed.TryGetProperty("SchemaVersion",out _)&&
        feed.TryGetProperty("Component",out var component)&&component.ValueKind==JsonValueKind.String&&component.GetString()=="GLOBAL";
    internal static void AssertUpdatePreservesActivation(string package)
    {
        if(!UsesCommonOnly(AppContext.BaseDirectory))return;
        using var zip=ZipFile.OpenRead(package);
        var entries=zip.Entries.Where(e=>e.FullName=="LealInfoPDV.dll").ToArray();
        if(entries.Length!=1||entries[0].Length<=0||entries[0].Length>64*1024*1024)throw new InvalidDataException("Atualização universal sem núcleo compatível.");
        using var input=entries[0].Open();using var bytes=new MemoryStream();
        var buffer=new byte[81920];int count;
        while((count=input.Read(buffer,0,buffer.Length))>0){if(bytes.Length+count>entries[0].Length)throw new InvalidDataException("Núcleo universal inválido.");bytes.Write(buffer,0,count);}
        bytes.Position=0;using var pe=new PEReader(bytes);var reader=pe.GetMetadataReader();
        string? profile=null;
        foreach(var handle in reader.GetAssemblyDefinition().GetCustomAttributes()){
            var attribute=reader.GetCustomAttribute(handle);
            if(attribute.Constructor.Kind!=HandleKind.MemberReference)continue;
            var member=reader.GetMemberReference((MemberReferenceHandle)attribute.Constructor);
            if(member.Parent.Kind!=HandleKind.TypeReference)continue;
            var type=reader.GetTypeReference((TypeReferenceHandle)member.Parent);
            if(reader.GetString(type.Name)!="AssemblyMetadataAttribute"||reader.GetString(type.Namespace)!="System.Reflection")continue;
            var blob=reader.GetBlobReader(attribute.Value);if(blob.ReadUInt16()!=1)throw new InvalidDataException("Metadado universal inválido.");
            if(blob.ReadSerializedString()=="DistributionProfile"){
                if(profile!=null)throw new InvalidDataException("Perfil universal duplicado.");
                profile=blob.ReadSerializedString();
            }
        }
        if(profile!=Profile)throw new InvalidDataException("Esta atualização não preserva a ativação do produto universal. A instalação atual foi mantida.");
    }
    internal static bool UsesCommonOnly(string app)
    {
        var license=InstallationLicense.Current;
        if(license is null || !InstallationLicense.IsActivated(license) || !license.Active ||
           license.ExpiresUtc<=DateTimeOffset.UtcNow ||
           (license.DistributionProfile!=null&&license.DistributionProfile!=Profile) ||
           license.ActivationBinding!=EmailSerialActivation.BindingMode ||
           !ClientUpdateIdentity.IsValidClientCode(license.ClientCode) ||
           !ClientPolicy.Default.IsActive(license.ClientCode))return false;
        // The setup identifies the universal PRODUCT, without rewriting older signed licences.
        if(license.DistributionProfile==null&&!IsUniversalProduct(app))return false;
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
