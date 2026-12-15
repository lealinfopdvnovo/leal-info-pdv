using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal sealed record SavedPhone(string DeviceId, byte[] Key, string Token);
internal sealed record SavedPairing(string Activation, string Address, byte[] Key, string Token, string? Pair, string? Host, string? DeviceId=null, SavedPhone[]? Additional=null);

internal static class PairingStore
{
    static string FileName => Path.Combine(Database.AppFolder,MobileConfiguration.Current.PairingFile);
    static byte[] Entropy=>Encoding.UTF8.GetBytes(MobileConfiguration.Current.PairingContext);
    internal static bool Exists => File.Exists(FileName);
    internal static SavedPairing? Load(string activation)
    {
        if(!Exists)return null;
        if(new FileInfo(FileName).Length>16384)throw new InvalidDataException();
        var plain=ReadProtected(File.ReadAllBytes(FileName),MobileConfiguration.Current.ClientCode);
        try {
            var value=JsonSerializer.Deserialize<SavedPairing>(plain)??throw new InvalidDataException();
            if(value.Activation!=activation)throw new InvalidDataException("Vínculo de outra ativação.");
            Validate(value);return value;
        } finally {CryptographicOperations.ZeroMemory(plain);}
    }
    // Keep the homologated v1 context. Read the v2 candidate without rewriting it.
    internal static byte[] ReadProtected(byte[] bytes,string clientCode)
    {
        if(!Regex.IsMatch(clientCode,@"\A[0-9]{3,9}\z"))throw new InvalidDataException();
        try { return ProtectedData.Unprotect(bytes,Encoding.UTF8.GetBytes($"LealInfoPDV/{clientCode}/pairing/v1"),DataProtectionScope.CurrentUser); }
        catch(CryptographicException) { return ProtectedData.Unprotect(bytes,Encoding.UTF8.GetBytes($"LealInfoPDV/{clientCode}/pairing/v2"),DataProtectionScope.CurrentUser); }
    }
    static void Validate(SavedPairing value)
    {
        if(value.DeviceId!=null&&!Regex.IsMatch(value.DeviceId,@"\A[a-f0-9]{32}\z"))throw new InvalidDataException();
        if(value.Additional is {Length:>1})throw new InvalidDataException();
        foreach(var phone in value.Additional??Array.Empty<SavedPhone>())
            if(!Regex.IsMatch(phone.DeviceId,@"\A[a-f0-9]{32}\z")||phone.DeviceId==value.DeviceId||phone.Key.Length!=32||!Regex.IsMatch(phone.Token,@"\A[A-Fa-f0-9]{64}\z"))throw new InvalidDataException();
        if(string.IsNullOrWhiteSpace(value.Activation)||value.Key.Length!=32||
           !Regex.IsMatch(value.Token,"\\A[A-Fa-f0-9]{64}\\z")||
           !System.Net.IPAddress.TryParse(value.Address,out _)||
           ((value.Pair==null)!=(value.Host==null))||
           value.Pair!=null&&(!Regex.IsMatch(value.Pair,"\\A[a-f0-9]{32}\\z")||!Regex.IsMatch(value.Host!,"\\A[a-f0-9]{64}\\z")))throw new InvalidDataException();
    }
    internal static void Save(SavedPairing value)
    {
        Validate(value);
        var plain=JsonSerializer.SerializeToUtf8Bytes(value);
        string temp=FileName+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            var encrypted=ProtectedData.Protect(plain,Entropy,DataProtectionScope.CurrentUser);
            Directory.CreateDirectory(Path.GetDirectoryName(FileName)!);
            using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None,4096,FileOptions.WriteThrough)){
                file.Write(encrypted);file.Flush(true);
            }
            if(File.Exists(FileName)&&!File.Exists(FileName+".before-two-phones"))File.Copy(FileName,FileName+".before-two-phones",false);
            File.Move(temp,FileName,true);
        } finally {CryptographicOperations.ZeroMemory(plain);if(File.Exists(temp))File.Delete(temp);}
    }
    internal static void Delete(){if(Exists)File.Delete(FileName);}
}

