using System.Reflection;
using System.Runtime.Loader;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using System.Drawing;
using System.Windows.Forms;

class Test
{
    const BindingFlags S=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
    const BindingFlags I=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    [DllImport("user32.dll",SetLastError=true)] static extern bool PostMessage(IntPtr hwnd,uint message,IntPtr wParam,IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint cmd);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd,int index);
    static void Assert(bool ok,string message){if(!ok)throw new Exception(message);}
    static bool Behind(IntPtr top,IntPtr bottom){
        var h=top;
        for(int i=0;i<500 && h!=IntPtr.Zero;i++){h=GetWindow(h,2);if(h==bottom)return true;}
        return false;
    }

    [STAThread] static int Main(string[] args)
    {
        var core=Path.GetFullPath(args[0]);var root=Path.GetDirectoryName(core)!;
        AssemblyLoadContext.Default.Resolving+=(_,n)=>{var p=Path.Combine(root,n.Name+".dll");return File.Exists(p)?AssemblyLoadContext.Default.LoadFromAssemblyPath(p):null;};
        var a=AssemblyLoadContext.Default.LoadFromAssemblyPath(core);
        var pet=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.GetFullPath(args[1]));
        var profile=pet.GetType("LealInfoPDV.PetCustomization.Profile",true)!;
        var bridge=pet.GetType("LealInfoPDV.PetCustomization.Bridge",true)!;
        var guard=profile.GetMethod("Allowed",S)!;
        var lic=a.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!;
        var cur=lic.GetProperty("Current",S)!;
        var network=a.GetType("LealInfoPDV.Network.NetworkLicense",true)!;
        var serial="EMAIL1-"+new string('a',64);
        using var rsa=RSA.Create(2048);
        void Set(string code,string plan,bool active=true)
        {
            var payload=JsonSerializer.SerializeToUtf8Bytes(new{ServerSerial=serial,ComputerLimit=2,BillingMode="unico",ExpiresUtc=(string?)null,SellerContact="test",Revision=1,LicenseId="fixture",Plan=plan,ClientCode=code,Active=active,AdditionalTerminals=0,ActivationBinding="email-serial-v1",LicensedEmail="fixture@example.invalid",DistributionProfile="universal-v1"});
            var envelope=JsonSerializer.Serialize(new{Payload=Convert.ToBase64String(payload),Signature=Convert.ToBase64String(rsa.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))});
            cur.SetValue(null,network.GetMethod("Decode",S)!.Invoke(null,new object[]{envelope,serial,rsa.ExportSubjectPublicKeyInfoPem()}));
        }
        int status=1;
        Application.SetHighDpiMode(HighDpiMode.SystemAware);
        Application.EnableVisualStyles();
        EventHandler? start=null;
        start=async (_,_)=>{
            Application.Idle-=start;
            try{
                Assert(!(bool)guard.Invoke(null,null)!,"Unlicensed guard enabled");
                foreach(var code in new[]{"015","003","010"})foreach(var plan in new[]{"standard","plus","pro"}){
                    Set(code,plan);
                    Assert((bool)guard.Invoke(null,null)! == (code=="015" && plan!="standard"),"Guard mismatch");
                }
                Console.WriteLine("PASS signed synthetic license guard: only 015 Plus/Pro, Standard untouched");
                var hostType=a.GetType("LealInfoPDV.IPetToolbarHost",true)!;
                var proxy=DispatchProxy.Create(hostType,typeof(ToolbarRecorder));
                var capture=(ToolbarRecorder)proxy;
                var skin=pet.GetType("LealInfoPDV.PetCustomization.PhoneGoldSkin",true)!;
                Assert((bool)skin.GetMethod("Apply",S)!.Invoke(null,new[]{proxy})!,"Appearance update failed");
                Assert(capture.Count==1 && capture.Method=="UpdatePetToolbarButton" && (string)capture.Args![0]! =="pet.015.sync.apk","Appearance must only update the existing sync button");
                var appearance=capture.Args[1]!;
                var at=appearance.GetType();
                Assert((string)at.GetProperty("Label")!.GetValue(appearance)! =="SINCRONIZAR CELULAR","Caption mismatch");
                Assert((Color)at.GetProperty("Top")!.GetValue(appearance)! ==Color.FromArgb(244,213,124),"Top color mismatch");
                Assert((Color)at.GetProperty("Bottom")!.GetValue(appearance)! ==Color.FromArgb(142,86,9),"Bottom color mismatch");
                Assert(at.GetProperty("Before")!.GetValue(appearance)==null,"Toolbar order cannot change");
                using(var goldIcon=((Func<Image>)at.GetProperty("Icon")!.GetValue(appearance)!)()){
                    Assert(goldIcon.Width==128 && goldIcon.Height==128,"Invalid approved icon resolution");
                }
                Console.WriteLine("PASS PET 015 appearance-only update, exact label and gold icon; no new shortcut or action");

                var realType=a.GetType("LealInfoPDV.Licensing.HotmartBrandSplashForm",true)!;
                var instance=Activator.CreateInstance(profile)!;
                // Reproduce the actual two consecutive ShowDialog calls used by Program.
                // These are the real 10.474 forms, with only isolated runner data.
                Set("015","plus");
                var db=a.GetType("LealInfoPDV.Database",true)!;
                db.GetMethod("Initialize",S)!.Invoke(null,null);
                var auth=a.GetType("LealInfoPDV.Auth",true)!;
                if((int)auth.GetMethod("UserCount",S)!.Invoke(null,null)! == 0)
                    auth.GetMethod("CreateUser",S)!.Invoke(null,new object[]{"QA Visual","qa_visual","LocalFixtureOnly!","ADMINISTRADOR","","",false});
                var loginType=a.GetType("LealInfoPDV.LoginForm",true)!;
                using var realDesktop=new Form{FormBorderStyle=FormBorderStyle.None,WindowState=FormWindowState.Maximized,BackColor=Color.Magenta,ShowInTaskbar=false};
                realDesktop.Show();
                object? realBridge=null;
                IntPtr realH=IntPtr.Zero;
                using(var real=(Form)Activator.CreateInstance(realType,true)!){
                    EventHandler? attach=null;
                    attach=(_,_)=>{
                        if(!real.Visible)return;
                        Application.Idle-=attach;
                        profile.GetMethod("Customize",I)!.Invoke(instance,new object[]{real});
                        realBridge=profile.GetField("bridge",I)!.GetValue(instance);
                    };
                    Application.Idle+=attach;
                    try { real.ShowDialog(); } finally { Application.Idle-=attach; }
                    Assert(realBridge!=null,"Actual modal splash was not customized");
                    realH=(IntPtr)bridge.GetProperty("Handle",I)!.GetValue(realBridge)!;
                    Assert(IsWindow(realH)&&IsWindowVisible(realH),"Actual opening frame vanished after modal close");
                    Assert((GetWindowLong(realH,-20)&8)!=0,"Gap not protected by opening frame");
                    Assert((bool)bridge.GetProperty("HasFrame",I)!.GetValue(realBridge)!,"Actual full-opacity splash frame absent");
                }
                // Explicitly raise an unrelated ordinary window in the inter-dialog gap.
                realDesktop.BringToFront();
                Assert(Behind(realH,realDesktop.Handle),"Foreground window can cover the opening frame");
                using(var realLogin=(Form)Activator.CreateInstance(loginType,true)!){
                    bool partial=false,done=false; Exception? monitorError=null;
                    var watch=System.Diagnostics.Stopwatch.StartNew();
                    using var monitor=new System.Windows.Forms.Timer{Interval=16};
                    monitor.Tick+=(_,_)=>{
                        try{
                            if(watch.ElapsedMilliseconds>8000)throw new Exception("Actual login handoff timed out");
                            if(!IsWindow(realH)){
                                Assert(realLogin.Opacity>=.999 && partial,"Opening lost before actual login was opaque and crossfaded");
                                done=true;monitor.Stop();realLogin.Close();return;
                            }
                            Assert(Behind(realH,realDesktop.Handle),"Desktop above opening frame during handoff");
                            Assert(!IsWindowEnabled(realH),"Cover can accept input");
                            var cover=(Form)bridge.GetField("curtain",I)!.GetValue(realBridge)!;
                            Assert(cover.BackgroundImage!=null,"Opening artwork absent");
                            if(cover.Opacity<.999){
                                Assert(realLogin.Visible && realLogin.Opacity>=.999,"Fade exposes an unpainted login");
                                partial=true;
                            }
                        }catch(Exception ex){monitorError=ex;monitor.Stop();realLogin.Close();}
                    };
                    realLogin.Shown+=(_,_)=>monitor.Start();
                    realLogin.ShowDialog();
                    if(monitorError!=null)throw monitorError;
                    Assert(done&&!IsWindow(realH),"Real modal transition or cleanup failed");
                }
                realDesktop.Close();
                ((IDisposable)realBridge!).Dispose();
                Console.WriteLine("PASS actual 10.474 modal opening and modal login, desktop sentinel behind artwork, natural crossfade and release; isolated synthetic user only");
                using var splash=new Form{FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,Bounds=new Rectangle(50,50,640,440),Opacity=.6,BackColor=Color.FromArgb(35,100,180)};
                using var login=new Form{FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,Bounds=splash.Bounds,Opacity=0};
                Form? current=null;
                splash.Show(); await Task.Delay(100);
                var ctor=bridge.GetConstructor(I,null,new[]{typeof(Form),typeof(Func<Form?>)},null)!;
                using var transaction=(IDisposable)ctor.Invoke(new object[]{splash,(Func<Form?>)(()=>current)});
                IntPtr h=(IntPtr)bridge.GetProperty("Handle",I)!.GetValue(transaction)!;
                Console.WriteLine($"Bridge HWND check: exists={IsWindow(h)} enabled={IsWindowEnabled(h)} behind={Behind(splash.Handle,h)}");
                Assert(IsWindow(h),"Bridge window missing");
                Assert(!IsWindowEnabled(h),"Bridge accepts input");
                Assert(Behind(splash.Handle,h),"Bridge not behind synthetic splash");
                var styles=GetWindowLong(h,-20);
                Assert((styles & 0x08000000)!=0 && (styles & 8)==0,"Bridge activation or topmost risk");
                Assert(!(bool)bridge.GetProperty("HasFrame",I)!.GetValue(transaction)!,"Captured too early during fade-in");
                splash.Opacity=1;await Task.Delay(180);
                Assert((bool)bridge.GetProperty("HasFrame",I)!.GetValue(transaction)!,"Fully opaque frame not captured");
                var shot=(Bitmap)bridge.GetField("frame",I)!.GetValue(transaction)!;
                Assert(shot.GetPixel(100,100).ToArgb()==splash.BackColor.ToArgb(),"Captured pixels do not match source");
                var cover=(Form)bridge.GetField("curtain",I)!.GetValue(transaction)!;
                Assert(ReferenceEquals(cover.BackgroundImage,shot),"Backdrop is not the opening image");
                splash.Opacity=0; splash.Close(); await Task.Delay(150);
                Assert(IsWindow(h),"Bridge lost in inter-form gap");
                login.Show(); current=login; await Task.Delay(150);
                Assert(IsWindow(h)&&Behind(h,login.Handle),"Opening frame not above transparent login");
                Assert(ReferenceEquals(cover.BackgroundImage,shot),"Opening image lost when login begins");
                login.Opacity=.5;await Task.Delay(150);Assert(IsWindow(h)&&ReferenceEquals(cover.BackgroundImage,shot),"Opening image removed prematurely");
                login.Opacity=1;await Task.Delay(180);Assert(IsWindow(h)&&cover.Opacity>0&&cover.Opacity<1,"Crossfade did not begin");await Task.Delay(500);Assert(!IsWindow(h),"Bridge not released after opaque login");
                login.Close();
                Console.WriteLine("PASS additional synthetic HWND transition: opening frame survives gap and crossfades only into opaque login; disabled, no activation; temporary topmost released");
                using var delayed=new Form{FormBorderStyle=FormBorderStyle.None,Bounds=new Rectangle(50,50,640,440),StartPosition=FormStartPosition.Manual,BackColor=Color.DarkBlue};
                delayed.Show();await Task.Delay(80);
                using var timeout=(IDisposable)ctor.Invoke(new object[]{delayed,(Func<Form?>)(()=>null)});
                var timeoutH=(IntPtr)bridge.GetProperty("Handle",I)!.GetValue(timeout)!;
                await Task.Delay(180);
                Assert((bool)bridge.GetProperty("HasFrame",I)!.GetValue(timeout)!,"Missing timeout fixture frame");
                delayed.Close();await Task.Delay(10500);
                Assert(!IsWindow(timeoutH),"Timeout did not close bridge");
                Console.WriteLine("PASS timeout removes visual bridge even if login absent");
                status=0;
            }catch(Exception e){Console.Error.WriteLine(e);}
            finally{cur.SetValue(null,null);Application.ExitThread();}
        };
        Application.Idle+=start;Application.Run();return status;
    }
}

public class ToolbarRecorder : DispatchProxy
{
    public int Count; public string? Method; public object?[]? Args;
    protected override object? Invoke(MethodInfo? targetMethod,object?[]? args){Count++;Method=targetMethod?.Name;Args=args;return true;}
}
