using System.Diagnostics;
using Microsoft.Win32;
try {
    if(args.Length!=1)return 10;
    var root=Path.GetFullPath(args[0]).TrimEnd('\\');
    var expected=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"LEAL INFO PDV UNIVERSAL QA 10.474");
    if(!root.Equals(expected,StringComparison.OrdinalIgnoreCase)||Directory.Exists(root)||File.Exists(root))return 11;
    bool Relevant(string name)=>name.Contains("LEAL INFO PDV",StringComparison.OrdinalIgnoreCase)||
        name.StartsWith("LealInfoPDV",StringComparison.OrdinalIgnoreCase)||name.StartsWith("LealInfoSync",StringComparison.OrdinalIgnoreCase);
    foreach(var path in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData)}.Distinct())
    {
        if(string.IsNullOrWhiteSpace(path)||!Directory.Exists(path))continue;
        if(Directory.EnumerateFileSystemEntries(path).Any(p=>Relevant(Path.GetFileName(p))))return 12;
    }
    foreach(var process in Process.GetProcesses())using(process){if(Relevant(process.ProcessName))return 13;}
    foreach(var hive in new[]{Registry.CurrentUser,Registry.LocalMachine})
    foreach(var sub in new[]{@"Software\Microsoft\Windows\CurrentVersion\Run",@"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run"})
    {
        using var key=hive.OpenSubKey(sub);
        if(key!=null&&key.GetValueNames().Any(n=>Relevant(n)||key.GetValue(n) is string v&&Relevant(v)))return 14;
    }
    return 0;
}catch{return 20;}
