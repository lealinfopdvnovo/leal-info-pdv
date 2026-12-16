using System.Diagnostics;
using Microsoft.Win32;
using System.Reflection;
using System.Runtime.Loader;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal static class Program
{
    const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
    const BindingFlags I=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    const string Code="014", VersionPet="1.4", CoreVersion="10.473";
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    static string Hash(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    static string HashFile(string path){using var file=File.OpenRead(path);return Convert.ToHexString(SHA256.HashData(file)).ToLowerInvariant();}
    static string PathKey(string app)=>"LealInfoPDV.Notificador."+Hash(Encoding.UTF8.GetBytes(app.ToUpperInvariant()))[..16].ToUpperInvariant();
    static bool Same(string a,string b)=>string.Equals(a,b,StringComparison.OrdinalIgnoreCase);
    static void NoLink(string path)
    {
        if((File.Exists(path)||Directory.Exists(path)) && (File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0) throw new InvalidDataException("Redirected path");
    }
    static string ReadIni(string path,string key)
    {
        NoLink(path);if(!File.Exists(path)||new FileInfo(path).Length>65536)throw new InvalidDataException("Notifier configuration absent");
        return File.ReadLines(path).FirstOrDefault(x=>x.StartsWith(key+"=",StringComparison.OrdinalIgnoreCase))?[(key.Length+1)..]??"";
    }
    static object? Prop(object o,string n)=>o.GetType().GetProperty(n,I)?.GetValue(o);
    static string TextProp(object o,string n)=>(string)(Prop(o,n)??throw new InvalidDataException(n));
    static Type Get(Assembly a,string n)=>a.GetType(n,true)!;
    static MethodInfo Method(Assembly a,string t,string n)=>Get(a,t).GetMethod(n,S)??throw new MissingMethodException(t,n);
    static object? Call(Assembly a,string t,string n,params object?[] args)=>Method(a,t,n).Invoke(null,args);
    static async Task<object?> Result(object? value)
    {
        var task=(Task)(value??throw new InvalidDataException("Missing task"));await task.ConfigureAwait(false);
        return task.GetType().GetProperty("Result")?.GetValue(task);
    }
    static Assembly LoadCore(string path)
    {
        var folder=Path.GetDirectoryName(path)!;
        AssemblyLoadContext.Default.Resolving+=(_,name)=>{
            var file=Path.Combine(folder,name.Name+".dll");if(!File.Exists(file))return null;
            NoLink(file);using var data=File.OpenRead(file);return AssemblyLoadContext.Default.LoadFromStream(data);
        };
        using var stream=File.OpenRead(path);return AssemblyLoadContext.Default.LoadFromStream(stream);
    }
    static string Resource(Assembly a,string name)
    {
        using var s=a.GetManifestResourceStream(name)??throw new InvalidDataException(name);
        using var reader=new StreamReader(s);return reader.ReadToEnd();
    }
    static bool PdvOpen(string app)
    {
        foreach(var p in Process.GetProcessesByName("LealInfoPDV"))
        {
            using(p){try{if(Same(p.MainModule?.FileName??"",app))return true;}catch{return true;}}
        }
        return false;
    }
    static bool NotifierOpen(string key,string agent)
    {
        var h=FindWindow("LealInfoPDV.UpdateNotifier.v1",key);if(h==IntPtr.Zero)return false;
        GetWindowThreadProcessId(h,out uint pid);
        try{using var p=Process.GetProcessById((int)pid);return Same(p.MainModule?.FileName??"",agent);}catch{return false;}
    }
    static string InstalledPet(string folder)
    {
        var d=Path.Combine(folder,"Extensions","PET");NoLink(d);
        var manifest=Path.Combine(d,"manifest.json");var dll=Path.Combine(d,"Pet.dll");NoLink(manifest);NoLink(dll);
        using var j=JsonDocument.Parse(File.ReadAllBytes(manifest));var m=j.RootElement;
        if(m.GetProperty("Identity").GetString()!=Code||m.GetProperty("TargetClientCode").GetString()!=Code||
            m.GetProperty("Assembly").GetString()!="Pet.dll"||m.GetProperty("ApiVersion").GetInt32()!=1||
            m.GetProperty("MinGlobalVersion").GetString()!=CoreVersion||m.GetProperty("MaxGlobalVersionExclusive").GetString()!="10.474"||
            !Same(m.GetProperty("Sha256").GetString()??"",HashFile(dll)))throw new InvalidDataException("Installed PET invalid");
        return m.GetProperty("Version").GetString()??"";
    }
    static object ReadLicense(Assembly a,string file,string sellerKey)
    {
        NoLink(file);if(!File.Exists(file)||new FileInfo(file).Length>1048576)throw new InvalidDataException("License absent");
        var p=Get(a,"LealInfoPDV.Network.ProtectedFile").GetMethod("Read",S)!.MakeGenericMethod(Get(a,"LealInfoPDV.Network.LicenseState"));
        var state=p.Invoke(null,new object[]{file})??throw new InvalidDataException("License absent");
        var signed=TextProp(state,"SignedLicense");
        using var env=JsonDocument.Parse(signed);
        using var payload=JsonDocument.Parse(Convert.FromBase64String(env.RootElement.GetProperty("Payload").GetString()!));
        string serial=payload.RootElement.GetProperty("ServerSerial").GetString()??"";
        if(!Regex.IsMatch(serial,@"\AEMAIL1-[0-9a-f]{64}\z"))throw new InvalidDataException("Email serial binding required");
        var terms=Call(a,"LealInfoPDV.Network.NetworkLicense","Decode",signed,serial,sellerKey)??throw new InvalidDataException("License invalid");
        if(TextProp(terms,"ClientCode")!=Code||Prop(terms,"Active") is not true||
            TextProp(terms,"ActivationBinding")!="email-serial-v1"||
            !(bool)(Call(a,"LealInfoPDV.Licensing.InstallationLicense","IsActivated",terms)??false))throw new InvalidDataException("Wrong license");
        var now=DateTimeOffset.UtcNow;
        if(Prop(state,"LastSeenUtc") is DateTimeOffset seen && seen>now)now=seen;
        if(Prop(terms,"ExpiresUtc") is DateTimeOffset expiry && expiry<=now)throw new InvalidDataException("Expired license");
        return terms;
    }
    static void WriteOffer(string config,object? manifest,string installed,Func<bool> mayWrite)
    {
        var folder=Path.GetDirectoryName(config)!;NoLink(folder);
        var offer=Path.Combine(folder,"offer.ini");NoLink(offer);
        if(!mayWrite())return;
        if(manifest is null){File.Delete(offer);return;}
        var version=TextProp(manifest,"Version");var sha=TextProp(manifest,"Sha256");
        if(!Regex.IsMatch(version,@"\A1\.\d+(?:\.\d+)*\z")||System.Version.Parse(version)<=System.Version.Parse(installed)||
           !Regex.IsMatch(sha,@"\A[a-f0-9]{64}\z"))throw new InvalidDataException("Wrong offer");
        var temp=Path.Combine(folder,"offer.014."+Guid.NewGuid().ToString("N")+".tmp");
        try
        {
            File.WriteAllText(temp,$"[Notifier]\r\nIdentity={Code}\r\nVersion={version}\r\nSha256={sha}\r\nExpires={DateTimeOffset.UtcNow.AddMinutes(2).ToUnixTimeSeconds()}\r\n",Encoding.Unicode);
            if(mayWrite()){NoLink(offer);File.Move(temp,offer,true);}
        }
        finally{File.Delete(temp);}
    }
    const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    static bool StartupAllowed(string config,string key)
    {
        var prefs=Path.Combine(Path.GetDirectoryName(config)!,"preferences.ini");
        NoLink(prefs);
        if(File.Exists(prefs)&&File.ReadLines(prefs).Any(l=>l.Trim().Equals("StartupEnabled=0",StringComparison.OrdinalIgnoreCase)))return false;
        using var run=Registry.CurrentUser.OpenSubKey(RunKey);
        return run?.GetValue(key) is string;
    }
    static void RemoveStartup(string key)
    {
        using var run=Registry.CurrentUser.OpenSubKey(RunKey,true);
        run?.DeleteValue("LealInfoPDV.PetOffer014."+key,false);
    }
    static async Task Run(string app,string config)
    {
        app=Path.GetFullPath(app);config=Path.GetFullPath(config);
        if(!Same(Path.GetFileName(app),"LealInfoPDV.exe")||!File.Exists(app))return;
        var folder=Path.GetDirectoryName(app)!;var programFiles=Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles))+Path.DirectorySeparatorChar;
        if(!folder.StartsWith(programFiles,StringComparison.OrdinalIgnoreCase))return;
        NoLink(app);NoLink(folder);
        var key=PathKey(app);
        var expected=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LealInfoPDV","Notificador",key,"agent.ini");
        if(!Same(config,expected)||ReadIni(config,"Identity")!=Code||!Same(ReadIni(config,"Application"),app)||ReadIni(config,"PetUpdatesEnabled")!="1")return;
        var core=Path.Combine(folder,"LealInfoPDV.dll");NoLink(core);
        if(FileVersionInfo.GetVersionInfo(core).FileVersion!="10.473.0.0"||InstalledPet(folder)!=VersionPet)return;
        var lockPath=Path.Combine(Path.GetDirectoryName(config)!,"pet-offer-014.lock");NoLink(lockPath);
        using var lockFile=new FileStream(lockPath,FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        try
        {
            var hash=HashFile(core);var a=LoadCore(core);
            var petDll=Path.Combine(folder,"Extensions","PET","Pet.dll");
            var petManifest=Path.Combine(folder,"Extensions","PET","manifest.json");
            var coreStamp=File.GetLastWriteTimeUtc(core);var petStamp=File.GetLastWriteTimeUtc(petDll);var manifestStamp=File.GetLastWriteTimeUtc(petManifest);
            var licenseType=Get(a,"LealInfoPDV.Licensing.InstallationLicense");
            var current=licenseType.GetProperty("Current",S)!;
            var seller=(string)Get(a,"LealInfoPDV.Network.SellerPublicKey").GetField("Pem",S)!.GetRawConstantValue()!;
            var license=Path.Combine((string)Get(a,"LealInfoPDV.Database").GetProperty("AppFolder",S)!.GetValue(null)!,"network.license");
            var publicKey=Resource(a,"pet-prod-public.pem");var fingerprint=Resource(a,"pet-prod-spki-sha256.txt").Trim();
            var agent=Path.GetFullPath(ReadIni(config,"Agent"));NoLink(agent);
            if(!agent.StartsWith(Path.GetDirectoryName(config)!+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))return;
            using(var embedded=a.GetManifestResourceStream("LealInfoPDV.UpdateNotifier.Native")!)
            {using var ms=new MemoryStream();embedded.CopyTo(ms);if(Hash(ms.ToArray())!=HashFile(agent))return;}
            if(!StartupAllowed(config,key) && !PdvOpen(app)){RemoveStartup(key);return;}
            var wait=DateTime.UtcNow.AddSeconds(90);
            while(!NotifierOpen(key,agent)&&DateTime.UtcNow<wait)await Task.Delay(1000);
            var next=DateTime.UtcNow;
            while(NotifierOpen(key,agent))
            {
                if(!StartupAllowed(config,key))RemoveStartup(key);
                if(ReadIni(config,"Identity")!=Code||ReadIni(config,"PetUpdatesEnabled")!="1"||
                    !Same(ReadIni(config,"Application"),app)||!Same(ReadIni(config,"Agent"),agent)||
                    File.GetLastWriteTimeUtc(core)!=coreStamp||File.GetLastWriteTimeUtc(petDll)!=petStamp||File.GetLastWriteTimeUtc(petManifest)!=manifestStamp)return;
                if(!PdvOpen(app)&&DateTime.UtcNow>=next)
                {
                    next=DateTime.UtcNow.AddSeconds(30);
                    try
                    {
                        var before=HashFile(license);
                        current.SetValue(null,ReadLicense(a,license,seller));
                        var session=await Result(Call(a,"LealInfoPDV.PetProductionSession","GetAsync"));
                        var result=session==null?null:await Result(Call(a,"LealInfoPDV.PetProductionOffers","QueryAsync",session,VersionPet,publicKey,fingerprint,CancellationToken.None));
                        var manifest=result==null?null:Prop(result,"Manifest");
                        // No request file, download, installation, activation, or license write.
                        WriteOffer(config,manifest,VersionPet,()=>!PdvOpen(app)&&NotifierOpen(key,agent)&&HashFile(license)==before&&HashFile(core)==hash&&InstalledPet(folder)==VersionPet&&ReadIni(config,"Identity")==Code);
                    }
                    catch{ /* leave only the existing short-lived offer; never log credentials */ }
                    finally{current.SetValue(null,null);}
                }
                await Task.Delay(2000);
            }
        }
        finally{lockFile.Dispose();}
    }
    static async Task<int> Main(string[] args)
    {
        try
        {
            if(args.Length==3&&args[0]=="--qa")return await Qa(args[1],args[2]);
            if(args.Length==1&&args[0]=="--startup")
            {
                var config=Path.Combine(Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"..","..")),"agent.ini");
                await Run(ReadIni(config,"Application"),config);return 0;
            }
            if(args.Length!=2)return 2;
            await Run(args[0],args[1]);return 0;
        }
        catch(Exception e){if(args.Length==3&&args[0]=="--qa")Console.Error.WriteLine(e);return 1;}
    }
    static async Task<int> Qa(string core,string root)
    {
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true"||
           !Path.GetFullPath(root).StartsWith(Path.GetFullPath(Environment.GetEnvironmentVariable("RUNNER_TEMP")!)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!File.Exists(Path.Combine(root,"QA-ISOLATED")))return 2;
        var a=LoadCore(Path.GetFullPath(core));using var rsa=RSA.Create(2048);
        var activation=new string('a',64);
        string Signed(string code)
        {
            var payload=JsonSerializer.SerializeToUtf8Bytes(new{ServerSerial="EMAIL1-"+activation,ComputerLimit=2,BillingMode="unico",ExpiresUtc=(string?)null,SellerContact="test",Revision=1,LicenseId="fixture",Plan="plus",ClientCode=code,Active=true,AdditionalTerminals=0,ActivationBinding="email-serial-v1",LicensedEmail="fixture@example.invalid",DistributionProfile="universal-v1"});
            return JsonSerializer.Serialize(new{Payload=Convert.ToBase64String(payload),Signature=Convert.ToBase64String(rsa.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))});
        }
        var license=Path.Combine(root,"network.license");
        var stateType=Get(a,"LealInfoPDV.Network.LicenseState");
        var save=Get(a,"LealInfoPDV.Network.ProtectedFile").GetMethod("Write",S)!.MakeGenericMethod(stateType);
        void Fixture(string code){var state=Activator.CreateInstance(stateType,true)!;stateType.GetProperty("SignedLicense",I)!.SetValue(state,Signed(code));save.Invoke(null,new[]{license,state});}
        Fixture(Code);var h=HashFile(license);
        ReadLicense(a,license,rsa.ExportSubjectPublicKeyInfoPem());if(HashFile(license)!=h)throw new Exception("License changed");
        Fixture("010");h=HashFile(license);bool rejected=false;
        try{ReadLicense(a,license,rsa.ExportSubjectPublicKeyInfoPem());}catch{rejected=true;}if(!rejected||HashFile(license)!=h)throw new Exception("Cross-client license accepted");
        Console.WriteLine("PASS actual core signed DPAPI licence read only; cross-client rejected");
        using var ec=ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var m=new{schemaVersion=2,clientCode=Code,activationId=activation,petVersion="1.5",sha256=new string('b',64),size=100,minCoreVersion=CoreVersion,maxCoreVersion=CoreVersion,petApiVersion=1};
        var bytes=JsonSerializer.SerializeToUtf8Bytes(m);
        var envelope=JsonSerializer.Serialize(new{manifest=m,signature=Convert.ToBase64String(ec.SignData(bytes,HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation))});
        var verify=Get(a,"LealInfo.PetQa.PetVerifier").GetMethod("Verify",S)!;
        var verified=verify.Invoke(null,new object[]{envelope,ec.ExportSubjectPublicKeyInfoPem(),Code,activation})!;
        // Actual original notifier; fixture only. Offer available before its first polling cycle, so no network feed request.
        var config=Path.Combine(root,"agent.ini");var app=Path.Combine(root,"LealInfoPDV.exe");File.Copy(Environment.ProcessPath!,app);
        var agent=Path.Combine(root,"Notifier.exe");
        using(var res=a.GetManifestResourceStream("LealInfoPDV.UpdateNotifier.Native")!){using var target=File.Create(agent);res.CopyTo(target);}
        var key="LealInfoPDV.Notificador.QA014."+Guid.NewGuid().ToString("N");
        File.WriteAllText(config,$"[Notifier]\r\nIdentity=014\r\nRoute=GLOBAL\r\nPetUpdatesEnabled=1\r\nApplication={app}\r\nAgent={agent}\r\nStartupKey={key}\r\n",Encoding.Unicode);
        if(PdvOpen(app))throw new Exception("Fixture PDV must be closed");
        WriteOffer(config,verified,VersionPet,()=>!PdvOpen(app));
        using var notifier=Process.Start(new ProcessStartInfo(agent){UseShellExecute=false,ArgumentList={"--config",config}})!;
        try{
            var deadline=DateTime.UtcNow.AddSeconds(32);bool seen=false;
            while(DateTime.UtcNow<deadline&&!notifier.HasExited)
            {
                var window=FindWindow("LealInfoPDV.UpdateNotice.v1","LEAL INFO PDV • Nova atualização");
                if(window!=IntPtr.Zero){GetWindowThreadProcessId(window,out var pid);if(pid==notifier.Id){seen=true;break;}}
                await Task.Delay(250);
            }
            if(!seen||PdvOpen(app))throw new Exception("No actual native notification with closed PDV");
            Console.WriteLine("PASS actual native notification window while fixture PDV process closed; signed synthetic offer; no installation");
        }
        finally{if(!notifier.HasExited){notifier.Kill();await notifier.WaitForExitAsync();}}
        return 0;
    }
}
