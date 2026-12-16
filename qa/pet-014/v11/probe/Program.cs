using System.Reflection;
using System.Runtime.Loader;
class Program
{
 [STAThread] static int Main(string[] args)
 {
  try{
   var dll=Path.GetFullPath(args[0]);var root=Path.GetDirectoryName(dll)!;
   AssemblyLoadContext.Default.Resolving+=(_,n)=>{var p=Path.Combine(root,n.Name+".dll");return File.Exists(p)?AssemblyLoadContext.Default.LoadFromAssemblyPath(p):null;};
   var asm=AssemblyLoadContext.Default.LoadFromAssemblyPath(dll);
   if(args[3]=="extract"){using var resource=asm.GetManifestResourceStream("PetTransactionalUpdateWorker")??throw new Exception("Worker not found");using var output=File.Create(args[1]);resource.CopyTo(output);return 0;}
   var runtime=asm.GetType("LealInfoPDV.PetRuntime",true)!;
   var load=runtime.GetMethod("Load",BindingFlags.NonPublic|BindingFlags.Static)!;
   var v=runtime.GetProperty("CurrentVersion",BindingFlags.NonPublic|BindingFlags.Static)!;
   var reject=args[3]=="reject";
   try {load.Invoke(null,new object[]{Path.GetFullPath(args[1]),args[2]});}
   catch(TargetInvocationException e) when(reject && e.InnerException is InvalidDataException){Console.WriteLine("PASS cross-client PET refused: "+args[2]);return 0;}
   if(reject)throw new Exception("Cross-client PET accepted");
   var actual=(string?)v.GetValue(null);
   if(args[3]=="empty" ? actual!=null : actual!=args[4])throw new Exception("Unexpected installed PET version");
   Console.WriteLine("PASS PET loader: "+args[2]+" / "+(actual??"no PET"));return 0;
  }catch(Exception e){Console.Error.WriteLine(e);return 1;}
 }
}