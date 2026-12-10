using System.Reflection;
using System.Drawing.Imaging;
using System.Text.Json;
using LealInfoPDV;
using Microsoft.Data.Sqlite;
using System.Security.Cryptography;

internal static class Probe
{
 static readonly List<string> Checks=new();
 static void Check(bool b,string text){if(!b)throw new Exception(text);Checks.Add(text);Console.WriteLine("PASS "+text);}
 static IEnumerable<Control> All(Control root){yield return root;foreach(Control c in root.Controls)foreach(var v in All(c))yield return v;}
 [STAThread] static int Main(string[] args){try{if(args[0]=="--universal")UniversalTests.Run(args[1],args[2]).GetAwaiter().GetResult();else Run(args);return 0;}catch(Exception ex){Console.Error.WriteLine(ex);return 1;}}
 static void Run(string[] args){
  if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")throw new Exception("Windows runner only");
  Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
  var asm=typeof(IPetExtension).Assembly;
  var customerResources=asm.GetManifestResourceNames().Where(s=>s.Contains("Loja",StringComparison.OrdinalIgnoreCase)||s.Contains("Casa",StringComparison.OrdinalIgnoreCase)||s.Contains("Gemini",StringComparison.OrdinalIgnoreCase)||s.Contains("PreservedPresentation",StringComparison.OrdinalIgnoreCase)||s.StartsWith("PET.")).ToArray();
  Check(customerResources.Length==0,"universal assembly has no embedded customer presentation or Casa bundle");
  Directory.CreateDirectory(args[0]);
  using(var f=new LealInfoPDV.Licensing.ActivationForm()){
   f.Show();Application.DoEvents();
   var controls=All(f).ToArray();
   Check(controls.Count(c=>c is TextBox)==2&&controls.Any(c=>c.Name=="activationEmail")&&controls.Any(c=>c.Name=="activationSerial"),"activation form displays only email and serial inputs");
   using var image=new Bitmap(f.Width,f.Height);f.DrawToBitmap(image,f.ClientRectangle);image.Save(Path.Combine(args[0],"ativacao-email-serial.png"),ImageFormat.Png);f.Close();
  }
  using(var f=new FirstAccessSetup()){
   f.Show();Application.DoEvents();var controls=All(f).ToArray();
   Check(controls.OfType<Button>().Any(b=>b.Text=="NOVO CADASTRO")&&controls.OfType<Button>().Any(b=>b.Text=="RECUPERAR BACKUP"),"existing first-access form retains new registration and backup recovery");
   using var image=new Bitmap(f.Width,f.Height);f.DrawToBitmap(image,f.ClientRectangle);image.Save(Path.Combine(args[0],"primeiro-acesso.png"),ImageFormat.Png);
   controls.OfType<Button>().Single(b=>b.Text=="NOVO CADASTRO").PerformClick();Application.DoEvents();
   Check(f.DialogResult==DialogResult.OK,"new-registration button exits the first-access wizard successfully");
  }
  QaIsolation.Initialize();
  Check(!File.Exists(Database.DbPath),"installed universal starts without a customer database");
  Database.Initialize();
  Check(Auth.UserCount()==0,"fresh database has no preconfigured customer or administrator");
  Auth.CreateUser("ADMIN BACKUP QA","backup-admin","backup-test-only","ADMINISTRADOR","backup@example.com","");
  var backup=Path.Combine(Path.GetTempPath(),"universal-restore-"+Guid.NewGuid().ToString("N")+".db");
  using(var current=new SqliteConnection(Database.ConnectionString))using(var copy=new SqliteConnection($"Data Source={backup};Pooling=False")){
   current.Open();copy.Open();current.BackupDatabase(copy);
   using var sql=copy.CreateCommand();sql.CommandText="INSERT INTO products(id,name,price) VALUES(987654,'PRODUTO QA RESTAURADO',25.50);";sql.ExecuteNonQuery();
   sql.CommandText="UPDATE settings SET value='1' WHERE key='company_registered'; UPDATE settings SET value='EMPRESA BACKUP QA' WHERE key='company_name'; UPDATE settings SET value='NOME FANTASIA QA' WHERE key='company_trade_name'; UPDATE settings SET value='00000000000000' WHERE key='company_document'; UPDATE settings SET value='RUA QA 123' WHERE key='company_address'; INSERT OR REPLACE INTO settings(key,value) VALUES('client_update_id','999999');";sql.ExecuteNonQuery();
  }
  using(var clean=new SqliteConnection(Database.ConnectionString)) {clean.Open();using var cmd=clean.CreateCommand();cmd.CommandText="DELETE FROM user_permissions; DELETE FROM users; INSERT OR REPLACE INTO settings(key,value) VALUES('client_update_id','001');";cmd.ExecuteNonQuery();}
  var before=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(backup)));
  SqliteConnection.ClearAllPools();
  Task.Run(()=>FirstAccessSetup.RestoreLocalBackupAsync(backup)).GetAwaiter().GetResult();
  using(var check=new SqliteConnection(Database.ConnectionString)){
   check.Open();using var sql=check.CreateCommand();sql.CommandText="SELECT name FROM products WHERE id=987654";
   Check(Convert.ToString(sql.ExecuteScalar())=="PRODUTO QA RESTAURADO","existing first-access recovery restores an actual SQLite backup through installed core");
  }
  var recoveryMethod=typeof(FirstAccessSetup).GetMethod("CanRecoverIncompleteCompany",BindingFlags.Static|BindingFlags.NonPublic);
  // R3 business-recovery regression applies to the normal installer; the older
  // fully isolated QA SKU keeps its existing restore contract.
  if(recoveryMethod!=null){
  bool CanRecover()=>(bool)recoveryMethod.Invoke(null,null)!;
  var get=typeof(MainForm).GetMethod("GetSetting",BindingFlags.Static|BindingFlags.NonPublic)!;
  string Setting(string key)=>(string)get.Invoke(null,new object[]{key,""})!;
  Check(Setting("company_registered")=="1"&&Setting("company_name")=="EMPRESA BACKUP QA"&&Setting("company_trade_name")=="NOME FANTASIA QA"&&Setting("company_document")=="00000000000000"&&Setting("company_address")=="RUA QA 123","actual company registration reader sees restored company; no new registration required");
  Check(Setting("client_update_id")=="001","backup cannot replace licensed update identity");
  Check(!CanRecover(),"registered company does not reenter first-access recovery");
  Check(Auth.Login("backup-admin","backup-test-only")!=null,"administrator from backup retains original login");Auth.Logout();
  using(var broken=new SqliteConnection(Database.ConnectionString)){broken.Open();using var cmd=broken.CreateCommand();cmd.CommandText="UPDATE settings SET value=CASE WHEN key='company_registered' THEN '0' ELSE '' END WHERE key IN ('company_registered','company_name','company_trade_name','company_document','company_phone','company_address','company_city_state');";cmd.ExecuteNonQuery();}
  Check(CanRecover(),"previously restored users with empty company can retry backup without deleting data");
  SqliteConnection.ClearAllPools();Task.Run(()=>FirstAccessSetup.RestoreLocalBackupAsync(backup)).GetAwaiter().GetResult();
  Check(Setting("company_registered")=="1"&&Setting("company_name")=="EMPRESA BACKUP QA"&&!CanRecover(),"second recovery repairs incomplete company registration");
  }
  Check(Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(backup)))==before,"selected backup remains byte-for-byte intact");
  Auth.CreateUser("ADMINISTRADOR QA","qa-universal","temporary-qa-only","ADMINISTRADOR","qa@example.com","");
  Check(Auth.Login("qa-universal","temporary-qa-only")!=null,"new administrator can log in after backup recovery");
  Auth.Logout();
  Check(Auth.Login("qa-universal","temporary-qa-only")!=null,"second login succeeds after logout at authentication layer");
  File.Delete(backup);
  File.WriteAllText(Path.Combine(args[0],"universal-ui.json"),JsonSerializer.Serialize(new{Passed=true,Checks,BackupRestoreExecuted=true,RealActivationRepeated=false,FullLoginAnimationTested=false,CommercialReady=false},new JsonSerializerOptions{WriteIndented=true}));
 }
}
