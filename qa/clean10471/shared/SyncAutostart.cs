using System.Diagnostics;
using System.IO.Compression;
using Microsoft.Win32;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal static class SyncAutostart
{
    const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    static string RunName=>MobileConfiguration.Current.AutostartName;
    internal static void Attach(Form owner)
    {
        if(!Auth.IsAdmin)return;
        var desktop=SyncProcessLease.Acquire("desktop");
        if(desktop==null)return;
        var timer=new System.Windows.Forms.Timer{Interval=5000};
        bool installing=false,installed=false;
        async void Ensure()
        {
            if(installed||installing||owner.IsDisposed||!MobileSession.HasAuthorizedPairing())return;
            installing=true;
            try {
                string root=AppContext.BaseDirectory;
                string target=await Task.Run(()=>Install(root));
                if(owner.IsDisposed)return;
                using(var run=Registry.CurrentUser.CreateSubKey(RunKey))run.SetValue(RunName,"\""+target+"\"");
                using var process=Process.Start(new ProcessStartInfo(target){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Path.GetDirectoryName(target)!});
                installed=true;
            } catch(Exception e) {
                Trace.WriteLine("Inicialização da sincronização: "+e.GetType().Name);
            } finally {installing=false;}
        }
        timer.Tick+=(_,_)=>Ensure();
        owner.Disposed+=(_,_)=>{timer.Dispose();desktop.Dispose();};
        timer.Start();Ensure();
    }
    internal static string Install(string source)
    {
        var executable=Path.Combine(source,"LealInfoPDV.exe");
        foreach(var name in new[]{"LealInfoPDV.exe","LealInfoPDV.dll","hostfxr.dll","hostpolicy.dll","coreclr.dll"})
            if(!File.Exists(Path.Combine(source,name)))throw new FileNotFoundException("Runtime instalado incompleto",name);
        var parent=Path.Combine(Database.AppFolder,MobileConfiguration.Current.HostFolder);
        var target=Path.Combine(parent,MobileConfiguration.Current.PetVersion);
        var host=Path.Combine(target,"LealInfoSync.exe");
        if(File.Exists(Path.Combine(target,"installed.ok")))return host;
        Directory.CreateDirectory(parent);
        var stage=Path.Combine(parent,Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        try {
            // Reuse the self-contained runtime already installed with this PDV.
            // No customer databases, credentials or settings are copied.
            foreach(var file in Directory.EnumerateFiles(source,"*.dll"))File.Copy(file,Path.Combine(stage,Path.GetFileName(file)));
            var runtimes=Path.Combine(source,"runtimes");
            if(Directory.Exists(runtimes))foreach(var file in Directory.EnumerateFiles(runtimes,"*.dll",SearchOption.AllDirectories)){
                var destination=Path.Combine(stage,Path.GetRelativePath(source,file));
                Directory.CreateDirectory(Path.GetDirectoryName(destination)!);File.Copy(file,destination);
            }
            using var bytes=typeof(SyncAutostart).Assembly.GetManifestResourceStream("LealInfoPDV.SyncHost.zip")??throw new InvalidDataException();
            using var zip=new ZipArchive(bytes,ZipArchiveMode.Read);
            string[] expected={"LealInfoSync.exe","LealInfoSync.dll","LealInfoSync.deps.json","LealInfoSync.runtimeconfig.json"};
            if(zip.Entries.Count!=expected.Length || zip.Entries.Any(x=>!expected.Contains(x.FullName)||x.Length>2000000))throw new InvalidDataException();
            foreach(var entry in zip.Entries)entry.ExtractToFile(Path.Combine(stage,entry.FullName),true);
            File.WriteAllText(Path.Combine(stage,"pdv-path.txt"),executable);
            File.WriteAllText(Path.Combine(stage,"installed.ok"),MobileConfiguration.Current.PetVersion);
            Directory.Move(stage,target);
            return host;
        } finally {if(Directory.Exists(stage))Directory.Delete(stage,true);}
    }
}

