using System.Drawing;
using System.Reflection;
using System.Windows.Forms;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Sync006;

public sealed class Sync006Extension : IPetExtension
{
    public void Customize(Form form)
    {
        if (form is not IPetToolbarHost toolbar) return;

        if (!toolbar.AddPetToolbarButton("pet.006.sync.apk",
            new("SINCRONIZAR COM APK", () => SystemIcons.Information.ToBitmap(), Before: "LOGOUT"),
            () => MessageBox.Show(form,
                "A integração com o aplicativo está em homologação. O vínculo por e-mail e a consulta de produtos serão liberados em outra etapa.\n\nPET 006 v1.2",
                "Sincronizar com APK", MessageBoxButtons.OK, MessageBoxIcon.Information)))
        {
            throw new InvalidOperationException("Atalho Sincronizar com APK indisponível.");
        }
        StartFastChecks(form);
    }

    // Exclusivo da homologação 006. Reutiliza a sessão e as verificações do núcleo.
    private static void StartFastChecks(Form form)
    {
        const BindingFlags instance = BindingFlags.NonPublic | BindingFlags.Instance;
        var ui = typeof(IPetToolbarHost).Assembly.GetType("LealInfo.PetQa.PetProductionUi");
        var current = ui?.GetProperty("Current", BindingFlags.NonPublic | BindingFlags.Static);
        var available = ui?.GetProperty("AvailableVersion", instance);
        var check = ui?.GetMethod("CheckAsync", instance, null, Type.EmptyTypes, null);
        if (current == null || available == null || check == null || check.ReturnType != typeof(Task)) return;
        var timer = new System.Windows.Forms.Timer { Interval = 10000 };
        bool busy = false;
        timer.Tick += async (_, _) =>
        {
            if (busy || form.IsDisposed || form.Disposing) return;
            busy = true;
            try
            {
                var active = current.GetValue(null);
                if (active != null && available.GetValue(active) == null &&
                    check.Invoke(active, null) is Task pending)
                    await pending;
            }
            catch (Exception ex)
            {
                System.Diagnostics.Trace.WriteLine("Consulta PET 006: " + ex.GetType().Name);
                timer.Stop();
            }
            finally { busy = false; }
        };
        form.Disposed += (_, _) => timer.Dispose();
        timer.Start();
    }
}
