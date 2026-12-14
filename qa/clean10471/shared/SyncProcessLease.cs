using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal static class SyncProcessLease
{
    internal static FileStream? Acquire(string name)
    {
        try {
            Directory.CreateDirectory(Database.AppFolder);
            return new FileStream(Path.Combine(Database.AppFolder,MobileConfiguration.Current.LockPrefix+name+".lock"),
                FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        } catch(IOException) { return null; }
    }
    internal static bool DesktopRunning()
    {
        using var probe=Acquire("desktop");
        return probe==null;
    }
}

