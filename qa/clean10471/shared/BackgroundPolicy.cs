using System.Reflection;
using System.Security.Cryptography;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

internal static class BackgroundPolicy
{
    const BindingFlags Flags=BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
    // A background process may resume an existing authorization, never create one
    // and never manufacture a desktop Auth.Current session.
    internal static bool Allowed(string activation)
    {
        if(SyncProcessLease.DesktopRunning())return false;
        var saved=PairingStore.Load(activation);
        if(saved==null)return false;
        CryptographicOperations.ZeroMemory(saved.Key);
        return true;
    }
    internal static void RefreshLicense()
    {
        var type=typeof(IPetToolbarHost).Assembly.GetType("LealInfoPDV.Licensing.InstallationLicense",true)!;
        type.GetMethod("LoadLocal",Flags)!.Invoke(null,null);
        var store=type.GetProperty("Store",Flags)!.GetValue(null)??throw new InvalidDataException();
        store.GetType().GetMethod("CheckAccessReadOnly",BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic)!
            .Invoke(store,null);
    }
}

