using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Reflection;
class Start {
 const string DllHash="f62b3192a9bd0619be4f1a6a8e2fc4bef83fb5755a04729bb183fc7d989aabc8";
 const string ExeHash="a29356141adf0b4f958c17afab0803d2e30dead92574d9fd082eafe5b59d0e76";
 const string SetupHash="4b29d21f85b3315979a520ca9e71af6feea94c79a34a3290e06e0545b1df646a";
 static string log=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"LEAL_INFO_ABERTURA_R2.txt");
 static void Log(string s){File.AppendAllText(log,DateTimeOffset.Now.ToString("o")+" "+s+Environment.NewLine);}
 static string Hash(string p){if(!File.Exists(p))return "AUSENTE";using(var h=SHA256.Create())using(var f=File.OpenRead(p))return BitConverter.ToString(h.ComputeHash(f)).Replace("-","").ToLowerInvariant();}
 static bool Valid(string app){
  string d=Hash(Path.Combine(app,"LealInfoPDV.dll")), e=Hash(Path.Combine(app,"LealInfoPDV.exe"));
  Log("Nucleo SHA256="+d+"; executavel SHA256="+e);
  string marker=Path.Combine(app,"universal.profile");
  return d==DllHash&&e==ExeHash&&File.Exists(marker)&&File.ReadAllText(marker).Trim()=="universal-v1";
 }
 static void Shortcut(string where,string exe,string app){
  object shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  object link=shell.GetType().InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{where});
  link.GetType().InvokeMember("TargetPath",BindingFlags.SetProperty,null,link,new object[]{exe});
  link.GetType().InvokeMember("WorkingDirectory",BindingFlags.SetProperty,null,link,new object[]{app});
  link.GetType().InvokeMember("Save",BindingFlags.InvokeMethod,null,link,new object[0]);
 }
 [STAThread] static int Main(){
  try{
   string program=Environment.GetEnvironmentVariable("ProgramW6432");
   if(string.IsNullOrEmpty(program))program=Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
   string app=Path.Combine(program,"LEAL INFO PDV UNIVERSAL"), exe=Path.Combine(app,"LealInfoPDV.exe");
   Log("ABERTURA VERIFICADA R2; destino="+exe);
   if(!Valid(app)){
    string setup=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Leal_Info_PDV_Setup_Universal_R2.exe");
    if(Hash(setup)!=SetupHash)throw new Exception("A R2 validada nao esta instalada neste caminho. Extraia os DOIS arquivos do ZIP na mesma pasta e abra INICIAR_LEAL_INFO_PDV.exe. O instalador original precisa estar ao lado dele.");
    Log("Instalador R2 original conferido; iniciando instalacao protegida.");
    using(var p=Process.Start(new ProcessStartInfo(setup,"/SILENT /NORESTART /SP-"){UseShellExecute=true})){
     p.WaitForExit();Log("Resultado instalador="+p.ExitCode);
     if(p.ExitCode!=0)throw new Exception("A instalacao protegida nao foi concluida. Nenhuma pasta deve ser apagada. Envie o arquivo LEAL_INFO_ABERTURA_R2.txt da area de trabalho.");
    }
    if(!Valid(app))throw new Exception("Os arquivos instalados nao correspondem a R2 validada. Envie LEAL_INFO_ABERTURA_R2.txt da area de trabalho.");
   }
   if(Directory.Exists(Path.Combine(app,"Extensions","PET"))||File.Exists(Path.Combine(app,"Extensions","PET")))throw new Exception("Este destino contem um PET existente e foi preservado. Envie LEAL_INFO_ABERTURA_R2.txt para verificacao.");
   try{
    Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"LEAL INFO PDV UNIVERSAL.lnk"),exe,app);
    Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"LEAL INFO PDV UNIVERSAL.lnk"),exe,app);
    Log("Atalhos Universal da area de trabalho e menu Iniciar corrigidos.");
   }catch(Exception x){Log("Atalhos: "+x.GetType().Name);}
   using(var p=Process.Start(new ProcessStartInfo(exe){WorkingDirectory=app,UseShellExecute=false})){Log("INICIADO PID="+p.Id+"; caminho="+exe);}
   return 0;
  }catch(Exception x){try{Log("FALHA "+x.GetType().Name+": "+x.Message);}catch{}MessageBox.Show(x.Message,"LEAL INFO PDV - abertura verificada R2",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
}
