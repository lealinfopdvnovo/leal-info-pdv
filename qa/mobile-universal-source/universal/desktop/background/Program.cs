using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.Loader;
using LealInfoPDV.Mobile;

internal static class Program
{
    [STAThread] static void Main(string[] args)
    {
        AssemblyLoadContext.Default.Resolving+=(_,name)=>{
            var file=Path.Combine(AppContext.BaseDirectory,name.Name+".dll");
            return File.Exists(file)?AssemblyLoadContext.Default.LoadFromAssemblyPath(file):null;
        };
        try {
            if(args.Length==2 && args[0]=="--runtime-probe") { Probe(args[1]);return; }
            Run();
        }
        catch(Exception e) {
            try{File.WriteAllText(Path.Combine(AppContext.BaseDirectory,"startup-error.txt"),DateTimeOffset.Now+" "+e.GetType().Name);}catch{}
        }
    }
    [MethodImpl(MethodImplOptions.NoInlining)] static void Probe(string file)
    {
        if(LealInfoPDV.Auth.Current!=null)throw new InvalidOperationException();
        File.WriteAllText(file,typeof(LealInfoPDV.IPetToolbarHost).Assembly.GetName().Version!.ToString());
    }
    [MethodImpl(MethodImplOptions.NoInlining)] static void Run()
    {
        string original=File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"pdv-path.txt")).Trim();
        if(!File.Exists(original)||!File.Exists(Path.Combine(Path.GetDirectoryName(original)!,"LealInfoMobile.dll")))return;
        using var single=SyncProcessLease.Acquire("background");
        if(single==null)return;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using var owner=new HiddenOwner();
        using var menu=new ContextMenuStrip();
        menu.Items.Add("Abrir PDV",null,(_,_)=>Process.Start(new ProcessStartInfo(original){UseShellExecute=true}));
        menu.Items.Add("Encerrar sincronização",null,(_,_)=>owner.Close());
        using var icon=new NotifyIcon{Icon=System.Drawing.SystemIcons.Application,Text="LEAL INFO • Sincronização APK",ContextMenuStrip=menu,Visible=true};
        using var life=new System.Windows.Forms.Timer{Interval=2000};
        life.Tick+=(_,_)=>{
            if(!File.Exists(original)){owner.Close();return;}
            icon.Visible=!SyncProcessLease.DesktopRunning();
            icon.Text=MobileSession.BackgroundStatus;
        };
        life.Start();
        MobileSession.ResumeWhenReady(owner);
        Application.Run(owner);
    }
    sealed class HiddenOwner:Form
    {
        public HiddenOwner(){ShowInTaskbar=false;Opacity=0;Text="LEAL INFO Sincronização";}
        protected override void SetVisibleCore(bool value){base.SetVisibleCore(false);if(!IsHandleCreated)CreateHandle();}
    }
}
namespace LealInfoPDV.Mobile {
    internal static class PairingQrImage {
        internal static Bitmap Render(string route,string pin,bool internet)=>throw new InvalidOperationException("Vincule o celular pelo PDV.");
        internal static void Clear(PictureBox box){box.Image?.Dispose();box.Image=null;}
    }
}

