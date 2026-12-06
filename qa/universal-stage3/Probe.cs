using System.Reflection;
using System.Drawing.Imaging;
using System.Text.Json;
using LealInfoPDV;

internal static class Probe
{
 static readonly List<string> Checks=new();
 static void Check(bool b,string text){if(!b)throw new Exception(text);Checks.Add(text);Console.WriteLine("PASS "+text);}
 static IEnumerable<Control> All(Control root){yield return root;foreach(Control c in root.Controls)foreach(var v in All(c))yield return v;}
 [STAThread] static int Main(string[] args){try{Run(args);return 0;}catch(Exception ex){Console.Error.WriteLine(ex);return 1;}}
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
  File.WriteAllText(Path.Combine(args[0],"universal-ui.json"),JsonSerializer.Serialize(new{Passed=true,Checks,BackupRestoreExecuted=false,RealActivationRepeated=false,CommercialReady=false},new JsonSerializerOptions{WriteIndented=true}));
 }
}
