using System.Drawing;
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
                "A integração com o aplicativo está em homologação. O vínculo por e-mail e a consulta de produtos serão liberados em outra etapa.\n\nPET 006 v1.1",
                "Sincronizar com APK", MessageBoxButtons.OK, MessageBoxIcon.Information)))
        {
            throw new InvalidOperationException("Atalho Sincronizar com APK indisponível.");
        }
    }
}
