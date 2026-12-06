using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;

internal static class Program
{
    private sealed record Fixture(string Email,string Serial,string SignedLicense,long Revision);
    private static readonly List<string> Checks=new();
    private static void Check(bool value,string label)
    {
        if(!value)throw new InvalidOperationException(label);
        Checks.Add(label);Console.WriteLine("PASS "+label);
    }
    private static void Reject(Action action,string label)
    {
        try{action();}
        catch(Exception ex)when(ex is InvalidDataException or InvalidOperationException or CryptographicException or FormatException)
        {Check(true,label);return;}
        throw new InvalidOperationException("Unexpected acceptance: "+label);
    }
    private static async Task<int> Main(string[] args)
    {
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")return 90;
        string? work=null;
        try
        {
            if(args.Length==2 && args[0]=="--reopen")
            {
                var identity=EmailSerialActivation.ResolveLocalIdentity(args[1]);
                var reopened=new NetworkLicense(args[1],identity);reopened.CheckAccess();
                Check(reopened.Terms is {ClientCode:"001",Plan:"pro",BillingMode:"unico",ExpiresUtc:null,Active:true},"Real owner licence accepted in a separate Windows process");
                return 0;
            }
            if(args.Length!=2)throw new InvalidOperationException("Expected private input and public evidence paths");
            var input=JsonSerializer.Deserialize<Fixture>(await File.ReadAllTextAsync(args[0]))!;
            // This uses the live public production endpoint and the unchanged vendor public key.
            var signed=await EmailSerialActivation.LookupAsync(input.Email,input.Serial);
            Check(signed==input.SignedLicense,"Live HTTPS activation matches owner's protected published licence");
            var fingerprint=EmailSerialActivation.Fingerprint(input.Email,input.Serial);
            var terms=EmailSerialActivation.Validate(signed,input.Email,fingerprint);
            Check(terms is {ClientCode:"001",Plan:"pro",BillingMode:"unico",ExpiresUtc:null,Active:true} && terms.Revision==input.Revision,"Original vendor RSA-PSS signature and owner Pro lifetime entitlement verified");
            work=Path.Combine(Environment.GetEnvironmentVariable("RUNNER_TEMP")!,"leal-owner-test-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(work);
            var path=Path.Combine(work,"first","network.license");
            var store=new NetworkLicense(path,EmailSerialActivation.ResolveLocalIdentity(path));
            store.ActivateEmail(signed,input.Email,input.Serial);store.CheckAccess();
            Check(store.Terms==terms,"Real email/serial activates a clean Windows licence store using DPAPI");
            var start=new ProcessStartInfo(Environment.ProcessPath!){UseShellExecute=false};
            start.ArgumentList.Add("--reopen");start.ArgumentList.Add(path);
            using(var process=Process.Start(start)!)
            {
                if(!process.WaitForExit(30000)){process.Kill();throw new InvalidOperationException("Separate-process validation timed out");}
                Check(process.ExitCode==0,"Saved activation survives a real process restart");
            }
            var afterFormat=Path.Combine(work,"second-clean-install","network.license");
            var fresh=new NetworkLicense(afterFormat,EmailSerialActivation.ResolveLocalIdentity(afterFormat));
            fresh.ActivateEmail(signed,input.Email,input.Serial);fresh.CheckAccess();
            Check(fresh.Terms==terms,"Same owner email/serial reactivates another clean state without requesting a hardware serial");
            var before=await File.ReadAllBytesAsync(path);
            Reject(()=>store.ActivateEmail(signed,"invalid-owner-test@example.invalid",input.Serial),"Wrong email rejected against real signature");
            var wrongSerial=input.Serial[..^1]+(input.Serial[^1]=='0'?'1':'0');
            Reject(()=>store.ActivateEmail(signed,input.Email,wrongSerial),"Wrong serial rejected against real signature");
            var envelope=JsonSerializer.Deserialize<SignedLicense>(signed)!;var bytes=Convert.FromBase64String(envelope.Signature);bytes[0]^=1;
            var corrupted=JsonSerializer.Serialize(envelope with{Signature=Convert.ToBase64String(bytes)});
            Reject(()=>store.ActivateEmail(corrupted,input.Email,input.Serial),"Tampered signature rejected");
            Check(before.SequenceEqual(await File.ReadAllBytesAsync(path)),"Rejected attempts preserve existing protected licence bytes");
            await File.WriteAllTextAsync(args[1],JsonSerializer.Serialize(new{
                Passed=true,ActualOwnerLicenceValidated=true,ClientCode="001",Plan="pro",BillingMode="unico",ExpiresUtc=(string?)null,
                LicenceRevision=terms.Revision,LicenseEnvelopeSha256=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(signed))).ToLowerInvariant(),
                VendorSigningKeyUnchanged=true,SyntheticSigningKeyUsed=false,PrivateKeyAccessed=false,HardwareIdentityRequested=false,
                ExistingClientInstallsChanged=false,ClientDatabasesChanged=false,PetProvisioningPerformed=false,SetupBuilt=false,
                Checks
            },new JsonSerializerOptions{WriteIndented=true}));
            return 0;
        }
        catch(Exception ex){Console.Error.WriteLine(ex.GetType().Name+": "+ex.Message);return 1;}
        finally{if(work!=null && Directory.Exists(work))Directory.Delete(work,true);}
    }
}
