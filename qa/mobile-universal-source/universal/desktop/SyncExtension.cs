using LealInfoPDV;
namespace LealInfoPDV.Mobile;
public sealed class SyncExtension : IPetExtension
{
    public void Customize(Form form)
    {
        if(form is not IPetToolbarHost toolbar)return;
        // A tested pilot PET remains the owner of its own synchronization.
        if(AppDomain.CurrentDomain.GetAssemblies().Any(a=>a.GetType("LealInfoPDV.Pets.Sync006.Sync006Extension")!=null))return;
        if(!toolbar.AddPetToolbarButton("mobile.sync.apk",new("SINCRONIZAR COM APK",()=>SystemIcons.Information.ToBitmap(),Before:"LOGOUT"),()=>MobileSession.Open(form)))return;
        SyncAutostart.Attach(form);
        _=new SyncTray(form,MobileSession.HasAuthorizedPairing);
        MobileSession.ResumeWhenReady(form);
    }
}
