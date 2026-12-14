using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using LealInfoPDV;

namespace LealInfoPDV.Mobile;

internal sealed record SavedPairing(string Activation, string Address, byte[] Key, string Token, string? Pair, string? Host);

internal static class PairingStore
{
    static string FileName => Path.Combine(Database.AppFolder,"mobile-pairing.bin");
    static readonly byte[] Entropy=Encoding.UTF8.GetBytes("LealInfoPDV/mobile/pairing/v1");
    internal static bool Exists => File.Exists(FileName);
    internal static SavedPairing? Load(string activation)
    {
        if(!Exists)return null;
        if(new FileInfo(FileName).Length>16384)throw new InvalidDataException();
        var plain=ProtectedData.Unprotect(File.ReadAllBytes(FileName),Entropy,DataProtectionScope.CurrentUser);
        try {
            var value=JsonSerializer.Deserialize<SavedPairing>(plain)??throw new InvalidDataException();
            if(value.Activation!=activation)return null;
            Validate(value);return value;
        } finally {CryptographicOperations.ZeroMemory(plain);}
    }
    static void Validate(SavedPairing value)
    {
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
            File.Move(temp,FileName,true);
        } finally {CryptographicOperations.ZeroMemory(plain);if(File.Exists(temp))File.Delete(temp);}
    }
    internal static void Delete(){if(Exists)File.Delete(FileName);}
}

