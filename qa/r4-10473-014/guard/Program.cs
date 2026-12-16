using System.Security.Cryptography;
using System.Text.Json;
using LealInfoPDV.Network;
try
{
    if(args.Length!=1)return 10;
    var root=Path.GetFullPath(args[0]);
    var allowed=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"LEAL INFO PDV 10.471 TESTE");
    if(!root.TrimEnd('\\').Equals(allowed,StringComparison.OrdinalIgnoreCase))return 11;
    string dll=Path.Combine(root,"LealInfoPDV.dll");
    if(!Directory.Exists(root)||(File.GetAttributes(root)&FileAttributes.ReparsePoint)!=0||!File.Exists(dll)||(File.GetAttributes(dll)&FileAttributes.ReparsePoint)!=0)return 12;
    if(!Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dll))).Equals("5b0ba516d8cb4fc963121d081824f022e4f9a139439589a7d4c26424556d5de1",StringComparison.OrdinalIgnoreCase))return 13;
    string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LealInfoPDV-10471-Teste","network.license");
    if(!File.Exists(file)||(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)return 14;
    using var local=JsonDocument.Parse(ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser));var l=local.RootElement;
    using var envelope=JsonDocument.Parse(l.GetProperty("SignedLicense").GetString()!);var e=envelope.RootElement;
    byte[] payload=Convert.FromBase64String(e.GetProperty("Payload").GetString()!);
    using var rsa=RSA.Create();rsa.ImportFromPem(SellerPublicKey.Pem);
    if(!rsa.VerifyData(payload,Convert.FromBase64String(e.GetProperty("Signature").GetString()!),HashAlgorithmName.SHA256,RSASignaturePadding.Pss))return 15;
    using var terms=JsonDocument.Parse(payload);var t=terms.RootElement;
    if(t.GetProperty("ClientCode").GetString()!="014"||!t.GetProperty("Active").GetBoolean()||t.GetProperty("Revision").GetInt64()<=0||t.GetProperty("ActivationBinding").GetString()!="email-serial-v1")return 16;
    string? finger=l.GetProperty("ActivationFingerprint").GetString();
    if(finger==null||!System.Text.RegularExpressions.Regex.IsMatch(finger,@"\A[a-fA-F0-9]{64}\z")||!string.Equals(t.GetProperty("ServerSerial").GetString(),"EMAIL1-"+finger,StringComparison.Ordinal))return 17;
    if(!string.Equals(t.GetProperty("LicensedEmail").GetString()?.Trim(),l.GetProperty("ActivationEmail").GetString()?.Trim(),StringComparison.OrdinalIgnoreCase))return 18;
    if(t.TryGetProperty("ExpiresUtc",out var expiry)&&expiry.ValueKind!=JsonValueKind.Null&&expiry.GetDateTimeOffset()<=DateTimeOffset.UtcNow)return 19;
    return 0;
}
catch{return 20;}
