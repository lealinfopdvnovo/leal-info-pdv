using System.Diagnostics;
using System.Security.Cryptography;
using Microsoft.Win32;

namespace LealInfoPDV;

// Common component, never part of an individual PET. Runs only in the future candidate.
internal static class UniversalPetOfferHost
{
    const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    static int working;
    static bool Allowed(string code)
    {
        var terms=Licensing.InstallationLicense.Current;
        return terms is { Active:true, ActivationBinding:"email-serial-v1", DistributionProfile:"universal-v1" } &&
            Licensing.InstallationLicense.IsActivated(terms) && (terms.ExpiresUtc is null || terms.ExpiresUtc>DateTimeOffset.UtcNow) &&
            terms.ClientCode==code && PetProductionSession.TryIdentity(out var current,out _) && current==code;
    }
    static void NoLink(string p)
    {
        if((File.Exists(p)||Directory.Exists(p))&&(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)throw new IOException("Redirected path");
    }
    static string Hash(Stream s)=>Convert.ToHexString(SHA256.HashData(s)).ToLowerInvariant();
    static string FileHash(string p){using var f=File.OpenRead(p);return Hash(f);}
    static string Ini(string file,string key)
    {
        NoLink(file);
        if(!File.Exists(file)||new FileInfo(file).Length>65536)return "";
        return File.ReadLines(file).FirstOrDefault(x=>x.StartsWith(key+"=",StringComparison.OrdinalIgnoreCase))?[(key.Length+1)..]??"";
    }
    internal static void Ensure(string config,string startupKey,string folder)
    {
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")=="true"&&Environment.GetEnvironmentVariable("LEAL_NOTIFIER_ISOLATED_TEST")=="1")return;
        var code=Licensing.InstallationLicense.Current?.ClientCode??"";
        if(!Allowed(code)||Interlocked.Exchange(ref working,1)!=0)return;
        _=Task.Run(()=>{
            try{Start(code,config,startupKey,folder);}
            catch(Exception e){Trace.WriteLine("Universal PET notifier: "+e.GetType().Name);}
            finally{Interlocked.Exchange(ref working,0);}
        });
    }
    static void Start(string code,string config,string startupKey,string folder)
    {
        var app=Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"LealInfoPDV.exe"));
        if(!string.Equals(Environment.ProcessPath,app,StringComparison.OrdinalIgnoreCase)||
           !app.StartsWith(Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles))+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||
           Ini(config,"Identity")!=code||Ini(config,"PetUpdatesEnabled")!="1"||
           !string.Equals(Ini(config,"Application"),app,StringComparison.OrdinalIgnoreCase)||!Allowed(code))return;
        NoLink(folder);
        using var resource=typeof(UniversalPetOfferHost).Assembly.GetManifestResourceStream("LealInfoPDV.PetOfferUniversal.Helper")??throw new IOException("Missing helper");
        var digest=Hash(resource);resource.Position=0;
        var parent=Path.Combine(folder,"pet-offer-universal");NoLink(parent);Directory.CreateDirectory(parent);
        var target=Path.Combine(parent,digest[..16]);NoLink(target);Directory.CreateDirectory(target);
        var exe=Path.Combine(target,"LealInfoPDV.PetOfferUniversal.exe");NoLink(exe);
        if(!File.Exists(exe)||FileHash(exe)!=digest)
        {
            var temp=Path.Combine(target,Guid.NewGuid().ToString("N")+".tmp");
            try{using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None))resource.CopyTo(output);
                if(FileHash(temp)!=digest)throw new IOException("Helper integrity");
                File.Move(temp,exe,true);}
            finally{File.Delete(temp);}
        }
        if(FileHash(exe)!=digest||!Allowed(code)||Ini(config,"Identity")!=code)return;
        using(var run=Registry.CurrentUser.OpenSubKey(RunKey,true))
        {
            var name="LealInfoPDV.PetOfferUniversal."+startupKey;
            if(run?.GetValue(startupKey) is string&&Ini(Path.Combine(folder,"preferences.ini"),"StartupEnabled")!="0")
            {
                var command="\""+exe+"\" --startup";
                if(command.Length>260)throw new IOException("Startup command too long");
                run.SetValue(name,command,RegistryValueKind.String);
            }
            else run?.DeleteValue(name,false);
        }
        foreach(var p in Process.GetProcessesByName("LealInfoPDV.PetOfferUniversal"))
            using(p){try{if(string.Equals(p.MainModule?.FileName,exe,StringComparison.OrdinalIgnoreCase))return;}catch{}}
        using var child=Process.Start(new ProcessStartInfo(exe){UseShellExecute=false,CreateNoWindow=true,ArgumentList={app,config}});
    }
}
