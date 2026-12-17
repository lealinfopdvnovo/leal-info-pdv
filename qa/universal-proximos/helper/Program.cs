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
    const string Contract="universal-pet-notifier-v1";
    static bool ValidCode(string code)=>Regex.IsMatch(code,@"\A[0-9]{3,9}\z");
    static bool PetVersion(string v)=>Regex.IsMatch(v,@"\A1\.\d+(?:\.\d+){0,2}\z")&&Version.TryParse(v,out _);
    static Version Normalize(Version v)=>new(v.Major,v.Minor,Math.Max(0,v.Build),Math.Max(0,v.Revision));
    static string CoreVersionOf(Assembly a)
    {
        var v=a.GetName().Version??throw new InvalidDataException("Core version absent");
        return $"{v.Major}.{v.Minor}";
    }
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
    static string InstalledPet(string folder,string code,string coreVersion)
    {
        var extensions=Path.Combine(folder,"Extensions");var d=Path.Combine(extensions,"PET");
        NoLink(extensions);NoLink(d);
        if(File.Exists(extensions)||File.Exists(d))throw new InvalidDataException("Invalid PET directory");
        if(!Directory.Exists(d)||!Directory.EnumerateFileSystemEntries(d).Any())return "0.0";
        var manifest=Path.Combine(d,"manifest.json");NoLink(manifest);
        if(!File.Exists(manifest)||new FileInfo(manifest).Length>65536)throw new InvalidDataException("Incomplete PET");
        using var j=JsonDocument.Parse(File.ReadAllBytes(manifest));var m=j.RootElement;
        var name=m.GetProperty("Assembly").GetString()??"";
        var version=m.GetProperty("Version").GetString()??"";
        if(m.GetProperty("Identity").GetString()!=code||m.GetProperty("TargetClientCode").GetString()!=code||
            !PetVersion(version)||m.GetProperty("ApiVersion").GetInt32()!=1||
            name!=Path.GetFileName(name)||!name.EndsWith(".dll",StringComparison.OrdinalIgnoreCase)||
            name.Contains(':')||name.Contains('\\'))throw new InvalidDataException("Installed PET identity or schema invalid");
        var dll=Path.Combine(d,name);NoLink(dll);
        var min=Normalize(Version.Parse(m.GetProperty("MinGlobalVersion").GetString()!));
        var max=Normalize(Version.Parse(m.GetProperty("MaxGlobalVersionExclusive").GetString()!));
        var installed=Normalize(Version.Parse(coreVersion));
        if(installed<min||installed>=max||!File.Exists(dll)||!Same(m.GetProperty("Sha256").GetString()??"",HashFile(dll)))
            throw new InvalidDataException("Installed PET integrity or compatibility invalid");
        return version;
    }
    static object ReadLicense(Assembly a,string file,string sellerKey,string code)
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
        if(!ValidCode(code)||TextProp(terms,"ClientCode")!=code||Prop(terms,"Active") is not true||
            TextProp(terms,"ActivationBinding")!="email-serial-v1"||TextProp(terms,"DistributionProfile")!="universal-v1"||TextProp(terms,"Plan") is not ("standard" or "plus" or "pro")||
            !(bool)(Call(a,"LealInfoPDV.Licensing.InstallationLicense","IsActivated",terms)??false))throw new InvalidDataException("Wrong license");
        var now=DateTimeOffset.UtcNow;
        if(Prop(state,"LastSeenUtc") is DateTimeOffset seen && seen>now)now=seen;
        if(Prop(terms,"ExpiresUtc") is DateTimeOffset expiry && expiry<=now)throw new InvalidDataException("Expired license");
        return terms;
    }
    static void WriteOffer(string config,object? manifest,string installed,string code,Func<bool> mayWrite)
    {
        var folder=Path.GetDirectoryName(config)!;NoLink(folder);
        var offer=Path.Combine(folder,"offer.ini");NoLink(offer);
        if(!mayWrite())return;
        if(manifest is null){File.Delete(offer);return;}
        var version=TextProp(manifest,"Version");var sha=TextProp(manifest,"Sha256");
        if(!ValidCode(code)||!PetVersion(version)||Normalize(Version.Parse(version))<=Normalize(Version.Parse(installed))||
           !Regex.IsMatch(sha,@"\A[a-f0-9]{64}\z"))throw new InvalidDataException("Wrong offer");
        var temp=Path.Combine(folder,"offer.universal."+Guid.NewGuid().ToString("N")+".tmp");
        try
        {
            File.WriteAllText(temp,$"[Notifier]\r\nIdentity={code}\r\nVersion={version}\r\nSha256={sha}\r\nExpires={DateTimeOffset.UtcNow.AddMinutes(2).ToUnixTimeSeconds()}\r\n",Encoding.Unicode);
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
        run?.DeleteValue("LealInfoPDV.PetOfferUniversal."+key,false);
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
        var code=ReadIni(config,"Identity");
        if(!Same(config,expected)||!ValidCode(code)||!Same(ReadIni(config,"Application"),app)||ReadIni(config,"PetUpdatesEnabled")!="1")return;
        var core=Path.Combine(folder,"LealInfoPDV.dll");NoLink(core);
        if(!File.Exists(core))return;
        var lockPath=Path.Combine(Path.GetDirectoryName(config)!,"pet-offer-universal.lock");NoLink(lockPath);
        using var lockFile=new FileStream(lockPath,FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        try
        {
            var hash=HashFile(core);var a=LoadCore(core);
            // No existing core may run this prospective helper.
            if(!a.GetCustomAttributes<AssemblyMetadataAttribute>().Any(m=>m.Key=="UniversalPetOfferContract"&&m.Value==Contract))return;
            var coreVersion=CoreVersionOf(a);
            var installed=InstalledPet(folder,code,coreVersion);
            var coreStamp=File.GetLastWriteTimeUtc(core);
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
                if(ReadIni(config,"Identity")!=code||ReadIni(config,"PetUpdatesEnabled")!="1"||
                    !Same(ReadIni(config,"Application"),app)||!Same(ReadIni(config,"Agent"),agent)||
                    File.GetLastWriteTimeUtc(core)!=coreStamp||InstalledPet(folder,code,coreVersion)!=installed)return;
                if(!PdvOpen(app)&&DateTime.UtcNow>=next)
                {
                    next=DateTime.UtcNow.AddSeconds(30);
                    try
                    {
                        var before=HashFile(license);
                        current.SetValue(null,ReadLicense(a,license,seller,code));
                        var session=await Result(Call(a,"LealInfoPDV.PetProductionSession","GetAsync"));
                        var result=session==null?null:await Result(Call(a,"LealInfoPDV.PetProductionOffers","QueryAsync",session,installed,publicKey,fingerprint,CancellationToken.None));
                        var manifest=result==null?null:Prop(result,"Manifest");
                        // No request file, download, installation, activation, or license write.
                        WriteOffer(config,manifest,installed,code,()=>!PdvOpen(app)&&NotifierOpen(key,agent)&&HashFile(license)==before&&HashFile(core)==hash&&InstalledPet(folder,code,coreVersion)==installed&&ReadIni(config,"Identity")==code);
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
        var coreVersion=CoreVersionOf(a);
        const string first="015",second="016",future="987654321";
        string Activation(string code)=>Hash(Encoding.UTF8.GetBytes("QA:"+code));
        string Signed(string code,string plan,bool active=true)
        {
            var payload=JsonSerializer.SerializeToUtf8Bytes(new{ServerSerial="EMAIL1-"+Activation(code),ComputerLimit=2,BillingMode="unico",ExpiresUtc=(string?)null,SellerContact="test",Revision=1,LicenseId="fixture",Plan=plan,ClientCode=code,Active=active,AdditionalTerminals=0,ActivationBinding="email-serial-v1",LicensedEmail="fixture@example.invalid",DistributionProfile="universal-v1"});
            return JsonSerializer.Serialize(new{Payload=Convert.ToBase64String(payload),Signature=Convert.ToBase64String(rsa.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))});
        }
        var license=Path.Combine(root,"network.license");
        var stateType=Get(a,"LealInfoPDV.Network.LicenseState");
        var save=Get(a,"LealInfoPDV.Network.ProtectedFile").GetMethod("Write",S)!.MakeGenericMethod(stateType);
        void Fixture(string code,string plan,bool active=true){var state=Activator.CreateInstance(stateType,true)!;stateType.GetProperty("SignedLicense",I)!.SetValue(state,Signed(code,plan,active));save.Invoke(null,new[]{license,state});}
        void Reject(Action action){bool rejected=false;try{action();}catch{rejected=true;}if(!rejected)throw new Exception("Invalid fixture accepted");}
        foreach(var code in new[]{first,second,future})foreach(var plan in new[]{"standard","plus","pro"}){
            Fixture(code,plan);var h=HashFile(license);
            var terms=ReadLicense(a,license,rsa.ExportSubjectPublicKeyInfoPem(),code);
            if(TextProp(terms,"Plan")!=plan||HashFile(license)!=h)throw new Exception("License changed");
            Reject(()=>ReadLicense(a,license,rsa.ExportSubjectPublicKeyInfoPem(),code==first?second:first));
            if(HashFile(license)!=h)throw new Exception("Rejected fixture changed");
        }
        Fixture(first,"plus",false);Reject(()=>ReadLicense(a,license,rsa.ExportSubjectPublicKeyInfoPem(),first));
        Console.WriteLine("PASS new customer codes and all three plans; DPAPI signed licence read only; cross-client and inactive rejected");
        var pdvRoot=Path.Combine(root,"pdv-files");Directory.CreateDirectory(pdvRoot);
        if(InstalledPet(pdvRoot,first,coreVersion)!="0.0")throw new Exception("Absent PET");
        var petFolder=Path.Combine(pdvRoot,"Extensions","PET");Directory.CreateDirectory(petFolder);
        if(InstalledPet(pdvRoot,first,coreVersion)!="0.0")throw new Exception("Empty PET");
        var petDll=Path.Combine(petFolder,"Pet.dll");File.WriteAllText(petDll,"synthetic QA bytes; not a loadable PET");
        Reject(()=>InstalledPet(pdvRoot,first,coreVersion));
        var petHash=HashFile(petDll);var manifest=Path.Combine(petFolder,"manifest.json");
        void Manifest(string code,string sha,string min,string max)=>File.WriteAllText(manifest,JsonSerializer.Serialize(new{Identity=code,TargetClientCode=code,Assembly="Pet.dll",Version="1.2",ApiVersion=1,MinGlobalVersion=min,MaxGlobalVersionExclusive=max,Sha256=sha}));
        Manifest(first,petHash,coreVersion,"99.0");
        if(InstalledPet(pdvRoot,first,coreVersion)!="1.2")throw new Exception("Valid schema rejected");
        Reject(()=>InstalledPet(pdvRoot,second,coreVersion));
        Manifest(first,new string('0',64),coreVersion,"99.0");Reject(()=>InstalledPet(pdvRoot,first,coreVersion));
        Manifest(first,petHash,"99.0","100.0");Reject(()=>InstalledPet(pdvRoot,first,coreVersion));
        Console.WriteLine("PASS absent/empty PET accepted as 0.0; partial, cross-client, bad hash and incompatible version rejected");
        using var ec=ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var m=new{schemaVersion=2,clientCode=first,activationId=Activation(first),petVersion="1.0",sha256=new string('b',64),size=100,minCoreVersion=coreVersion,maxCoreVersion=coreVersion,petApiVersion=1};
        var bytes=JsonSerializer.SerializeToUtf8Bytes(m);
        var envelope=JsonSerializer.Serialize(new{manifest=m,signature=Convert.ToBase64String(ec.SignData(bytes,HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation))});
        var verify=Get(a,"LealInfo.PetQa.PetVerifier").GetMethod("Verify",S)!;
        var verified=verify.Invoke(null,new object[]{envelope,ec.ExportSubjectPublicKeyInfoPem(),first,Activation(first)})!;
        Reject(()=>verify.Invoke(null,new object[]{envelope,ec.ExportSubjectPublicKeyInfoPem(),second,Activation(first)}));
        Reject(()=>verify.Invoke(null,new object[]{envelope,ec.ExportSubjectPublicKeyInfoPem(),first,Activation(second)}));
        Console.WriteLine("PASS signed first PET offer rejects other client and activation");
        var config=Path.Combine(root,"agent.ini");var app=Path.Combine(root,"LealInfoPDV.exe");File.Copy(Environment.ProcessPath!,app);
        var agent=Path.Combine(root,"Notifier.exe");
        using(var res=a.GetManifestResourceStream("LealInfoPDV.UpdateNotifier.Native")!){using var target=File.Create(agent);res.CopyTo(target);}
        var key="LealInfoPDV.Notificador.QAUniversal."+Guid.NewGuid().ToString("N");
        File.WriteAllText(config,$"[Notifier]\r\nIdentity={first}\r\nRoute=GLOBAL\r\nPetUpdatesEnabled=1\r\nApplication={app}\r\nAgent={agent}\r\nStartupKey={key}\r\n",Encoding.Unicode);
        WriteOffer(config,verified,"0.0",first,()=>!PdvOpen(app));
        using var notifier=Process.Start(new ProcessStartInfo(agent){UseShellExecute=false,ArgumentList={"--config",config}})!;
        try{
            var deadline=DateTime.UtcNow.AddSeconds(32);bool seen=false;
            while(DateTime.UtcNow<deadline&&!notifier.HasExited)
            {
                var window=FindWindow("LealInfoPDV.UpdateNotice.v1",null!);
                if(window!=IntPtr.Zero){GetWindowThreadProcessId(window,out var pid);if(pid==notifier.Id){seen=true;break;}}
                await Task.Delay(250);
            }
            if(!seen||PdvOpen(app))throw new Exception("No actual native notification with closed PDV");
            Console.WriteLine("PASS actual original native notification for synthetic new client without PET and PDV closed; no installation");
        }
        finally{if(!notifier.HasExited){notifier.Kill();await notifier.WaitForExitAsync();}}
        return 0;
    }
}
