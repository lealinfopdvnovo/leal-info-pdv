"""Physical brand QA composition only; NOT the commercial activation or installer.
Run on pinned disposable candidate after prepare-features.py and prepare-brand.py.
The full MainForm and database are kept. Non-brand entry points are closed for the
proof window. No legacy login, update, network host, CEP query, backup upload or LIA.
"""
from pathlib import Path
import shutil,sys
root=Path(sys.argv[1]).resolve()
if root.name!='candidate' or not (root/'LealInfoPDV.csproj').is_file():raise SystemExit('candidate only')
def read(p):return (root/p).read_text(encoding='utf-8-sig')
def write(p,s):(root/p).write_text(s,encoding='utf-8')
def once(s,a,b):
    if s.count(a)!=1:raise SystemExit('unexpected source anchor '+a[:100])
    return s.replace(a,b)
login='WindowsBrandLogin474.cs'
if (root/login).exists():raise SystemExit('already composed')
shutil.copyfile(Path(__file__).with_name(login),root/login)
write('Program.cs', '''using System;
using System.Windows.Forms;
using System.Net;
using System.Net.Http;
using LealInfoPDV.Generation474;
namespace LealInfoPDV;
internal static class Program
{
    sealed class Qa474Proxy : IWebProxy {
        public ICredentials? Credentials {get;set;}
        public bool IsBypassed(Uri uri)=>uri.Scheme=="https"&&uri.Port==443&&uri.Host=="leal-pdv-474.lealinfopdvnovo.workers.dev";
        public Uri GetProxy(Uri uri)=>IsBypassed(uri)?uri:throw new UnauthorizedAccessException("Origem de rede fora do 474.");
    }
    [STAThread]
    static void Main(){
        HttpClient.DefaultProxy=new Qa474Proxy();
        ApplicationConfiguration.Initialize();
        try{
            if(!WindowsBrandLogin474.Ask())return;
            var session=WindowsBrandLogin474.Current!;
            using var ownership=new RestoreEngine(Database.AppFolder).AcquireOwnership();
            Network.NetworkConfiguration.Load();
            if(Network.NetworkConfiguration.Current.Mode!="local")throw new UnauthorizedAccessException("Banco 474 precisa estar isolado e local.");
            Licensing.InstallationLicense.Bind474(session);
            Database.Initialize();
            Auth.Bind474(session);
            using var main=new MainForm();
            BrandQa474Host.Attach(main,()=>session.Scope,()=>session.Bearer,session.OwnsDatabase);
            Application.Run(main);
        }catch(Exception){MessageBox.Show("A sessão ou o banco exclusivo 474 não foi confirmado. Nenhum login comercial será usado.","Prova privada 474");}
        finally{Auth.Logout();WindowsBrandLogin474.Current?.Close();}
    }
}
''')
db=read('Database.cs')
db=once(db,'Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LealInfoPDV")','global::LealInfoPDV.Generation474.WindowsBrandLogin474.AuthorizedDatabaseFolder')
write('Database.cs',db)
# The server has already verified the signed 474 licence; the old LicenseTerms
# is a presentation adapter only, never a locally manufactured signed license.
lic=read('Licensing/InstallationLicense.cs')
a=lic.index('    internal static void LoadLocal()')
lic=lic[:a]+'''    internal static void Bind474(global::LealInfoPDV.Generation474.WindowsBrandLogin474 login){
        if(!login.Active)throw new UnauthorizedAccessException();
        var s=login.Verified;
        Current=new LicenseTerms(Database.DeviceSerial(),s.Plan=="standard"?1:2,"mensal",DateTimeOffset.FromUnixTimeMilliseconds(s.Expires),"",1,s.Activation,s.Plan,s.Client,true);
        Store=null;
    }
    internal static void LoadLocal()=>throw new UnauthorizedAccessException("Licença legada bloqueada.");
    internal static void RefreshLocal(){
        var s=global::LealInfoPDV.Generation474.WindowsBrandLogin474.Current??throw new UnauthorizedAccessException();
        s.Revalidate();if(Current?.LicenseId!=s.Verified.Activation||!s.Active)throw new UnauthorizedAccessException();
    }
    internal static void AcceptServer(string signed,string serial,string? verificationKey=null)=>throw new UnauthorizedAccessException("Licença legada bloqueada.");
    internal static bool EnsureActivated()=>false;
}
'''
lic=once(lic,'internal static bool HasLia => Current is { Active: true, Plan: "plus" or "pro" };','internal static bool HasLia => false;')
lic=once(lic,'internal static bool HasNetwork => Current is { Active: true, Plan: "standard" or "plus" or "pro" };','internal static bool HasNetwork => false;')
write('Licensing/InstallationLicense.cs',lic)
auth=read('Auth.cs')
anchor='    public static void Logout()=>Current=null;'
auth=once(auth,anchor,'''    internal static void Bind474(global::LealInfoPDV.Generation474.WindowsBrandLogin474 login){
        if(!login.Active||login.Scope is not {} scope||!login.OwnsDatabase(scope))throw new UnauthorizedAccessException();
        string user=login.Verified.User;
        long id;
        using(var cn=Database.Open())using(var cmd=cn.CreateCommand()){
            cmd.CommandText="SELECT id FROM users WHERE username=$u AND active=1 AND role='ADMINISTRADOR'";
            cmd.Parameters.AddWithValue("$u",user);id=Convert.ToInt64(cmd.ExecuteScalar()??0);
        }
        if(id==0)id=CreateUser("Proprietário 474",user,Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),"ADMINISTRADOR","","");
        Current=new UserSession(id,"Proprietário 474",user,"ADMINISTRADOR","","",false);
    }
'''+anchor)
# No local-password fallback in this temporary proof variant.
a=auth.index('    public static UserSession? Login(string username,string password)')
b=auth.index('    internal static void Bind474',a)
auth=auth[:a]+'    public static UserSession? Login(string username,string password)=>null;\\n\\n'+auth[b:]
write('Auth.cs',auth)
s=read('MainForm.cs')
s=once(s,'        FormClosing += MainForm_FormClosing;','        // No automatic remote backup in the brand-only proof.')
a=s.index('            if (Licensing.InstallationLicense.HasLia) StartNavigationListener();')
b=s.index('        };',a)
if a<0 or b<0:raise SystemExit('start boundary')
s=s[:a]+'''            // The full main screen is visible; only brand and company registration
            // can be operated while every other route is withheld.
            foreach(Control control in Controls)control.Enabled=false;
            var brandProof=new Button{Text="MARCA 474 — CRIAR / CONFERIR",Dock=DockStyle.Top,Height=45,BackColor=Color.Firebrick,ForeColor=Color.White};
            brandProof.Click+=(_,_)=>ShowCompanyRegistration(false);
            Controls.Add(brandProof);brandProof.BringToFront();
            if(GetSetting("company_registered","0")!="1")ShowCompanyRegistration(true);
'''+s[b:]
# Prevent external CEP lookup in fictional-company proof, even if a fake CEP is entered.
write('MainForm.cs',s)
cep=read('CompanyCepLookup.cs')
cep=once(cep,'lookup ??= DeliveryAddress.LookupAsync;','lookup = (_,_)=>Task.FromException<DeliveryAddress.CepAddress>(new InvalidOperationException("CEP externo fechado nesta prova."));')
write('CompanyCepLookup.cs',cep)
print('QA474_WINDOWS_AUTH_COMPOSITION_ONLY; no commercial endpoints initialized')
