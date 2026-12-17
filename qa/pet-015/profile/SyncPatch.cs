using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using Microsoft.Win32;
using LealInfoPDV;
using System.Windows.Forms;

namespace LealInfoPDV.PetCustomization;

// Only the background host DLL for 015; never alter core, notifier, activation,
// database, pairing or Run entry. Keep the original apphost and runtime.
internal static class SyncPatch
{
    const string OriginalHash="968AF7789CB62FB03B7203C58490E245B7D3B1D287DBC8ED6FD76CF3CD35B0B8";
    const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    const string Resource="LealInfoPDV.Pet015.SyncHost.dll";
    static readonly ConditionalWeakTable<Form,System.Windows.Forms.Timer> attached=new();
    static string Hash(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes));
    static string HashFile(string file){using var stream=File.OpenRead(file);return Convert.ToHexString(SHA256.HashData(stream));}
    static bool SafeDir(string path)=>Directory.Exists(path)&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0;
    static bool Same(string a,string b)=>string.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);
    static void Log(string stage){try{File.WriteAllText(Path.Combine(Database.AppFolder,"sync-patch-015.status"),DateTimeOffset.UtcNow.ToString("O")+" "+stage);}catch{}}
    internal static void Attach(Form form)
    {
        if(!Profile.Allowed()||!Auth.IsAdmin||typeof(IPetExtension).Assembly.GetName().Version?.ToString()!="10.474.0.0"||attached.TryGetValue(form,out _))return;
        var timer=new System.Windows.Forms.Timer{Interval=3000};
        attached.Add(form,timer);
        bool running=false;
        timer.Tick+=async(_,_)=>{
            if(running||form.IsDisposed||!Profile.Allowed()||!Auth.IsAdmin)return;
            running=true;
            try{if(await Task.Run(Apply))timer.Stop();}
            catch(Exception e){Log("pending-"+e.GetType().Name);}
            finally{running=false;}
        };
        form.Disposed+=(_,_)=>{timer.Stop();timer.Dispose();};
        timer.Start();
    }
    static bool DesktopHeld(string root)
    {
        string path=Path.Combine(root,"mobile-015-desktop.lock");
        if(!File.Exists(path))return false;
        try{using var f=File.Open(path,FileMode.Open,FileAccess.ReadWrite,FileShare.None);return false;}
        catch(IOException){return true;}
    }
    static Process? RunningExact(string executable)
    {
        foreach(var p in Process.GetProcessesByName("LealInfoSync")){
            try{if(Same(p.MainModule!.FileName,executable))return p;}catch{}
            p.Dispose();
        }
        return null;
    }
    static Process Launch(string executable)=>Process.Start(new ProcessStartInfo(executable){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Path.GetDirectoryName(executable)!})??throw new IOException();
    static bool Apply()
    {
        if(!Profile.Allowed()||!Auth.IsAdmin)return false;
        string root=Database.AppFolder,parent=Path.Combine(root,"sync-host-015"),dir=Path.Combine(parent,"10.471");
        if(!SafeDir(root)||!SafeDir(parent)||!SafeDir(dir))return false;
        string dll=Path.Combine(dir,"LealInfoSync.dll"),exe=Path.Combine(dir,"LealInfoSync.exe"),backup=Path.Combine(dir,"LealInfoSync.dll.pet015-v10.bak");
        if(!File.Exists(dll)||!File.Exists(exe)||!File.Exists(Path.Combine(dir,"installed.ok")))return false;
        foreach(var file in new[]{dll,exe,Path.Combine(dir,"LealInfoPDV.dll"),Path.Combine(dir,"pdv-path.txt")})
            if(!File.Exists(file)||(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)return false;
        string pdv=Path.Combine(Path.GetDirectoryName(typeof(IPetExtension).Assembly.Location)!,"LealInfoPDV.exe");
        if(!Same(File.ReadAllText(Path.Combine(dir,"pdv-path.txt")).Trim(),pdv)||HashFile(Path.Combine(dir,"LealInfoPDV.dll"))!=HashFile(typeof(IPetExtension).Assembly.Location)){
            Log("refused-core-mismatch");return true;
        }
        using var resource=typeof(SyncPatch).Assembly.GetManifestResourceStream(Resource)??throw new InvalidDataException();
        if(resource.Length is <1000 or >2000000)throw new InvalidDataException();
        using var mem=new MemoryStream();resource.CopyTo(mem);byte[] bytes=mem.ToArray();
        string desired=Hash(bytes),current=HashFile(dll);
        if(current==desired){Log("host-dll-already-current");return true;}
        if(current!=OriginalHash||File.Exists(backup)){Log("refused-unrecognized-host");return true;}
        using(var key=Registry.CurrentUser.OpenSubKey(RunKey,false)){
            var configured=(key?.GetValue("LealInfoPDV-10471-Sync-015") as string)?.Trim().Trim('"');
            if(string.IsNullOrEmpty(configured)||!Same(configured,exe)){Log("startup-not-configured");return false;}
        }
        if(!DesktopHeld(root)||!Profile.Allowed()||!Auth.IsAdmin)return false;
        using var old=RunningExact(exe);
        if(old==null)return false;
        string stage=Path.Combine(dir,"LealInfoSync."+Guid.NewGuid().ToString("N")+".tmp");
        bool stopped=false,swapped=false;
        try{
            using(var f=new FileStream(stage,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes);f.Flush(true);}
            if(HashFile(stage)!=desired||HashFile(dll)!=OriginalHash||!DesktopHeld(root)||!Profile.Allowed()||!Auth.IsAdmin)return false;
            old.Kill();if(!old.WaitForExit(8000))throw new IOException("Old background host did not stop.");
            stopped=true;
            File.Replace(stage,dll,backup);swapped=true;
            if(HashFile(dll)!=desired||HashFile(backup)!=OriginalHash)throw new InvalidDataException();
            using var next=Launch(exe);
            if(next.WaitForExit(2500))throw new IOException("Updated background host exited.");
            Log("host-dll-installed");return true;
        }catch{
            if(swapped&&File.Exists(backup)){
                using var next=RunningExact(exe);
                if(next!=null){next.Kill();if(!next.WaitForExit(8000))throw;}
                File.Replace(backup,dll,null);
                if(HashFile(dll)!=OriginalHash)throw new InvalidDataException("Rollback hash mismatch");
            }
            if(stopped){using var restarted=Launch(exe);}
            Log("rolled-back");return false;
        }finally{if(File.Exists(stage))File.Delete(stage);}
    }
}
