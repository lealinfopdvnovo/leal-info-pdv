using System.ComponentModel;
using System.Diagnostics;
using LealInfoPDV;

internal static class LojaIfoodShortcut
{
    private const string PortalDoParceiro = "https://portal.ifood.com.br/login";

    internal static void Add(MainForm owner)
    {
        IPetToolbarHost toolbar = owner;
        toolbar.AddPetToolbarButton("loja.ifood",
            new PetToolbarAppearance("iFood", () => SystemIcons.Application.ToBitmap(),
                Top: Color.FromArgb(227, 34, 42), Bottom: Color.FromArgb(138, 14, 24)),
            () =>
            {
                try
                {
                    Process.Start(new ProcessStartInfo(PortalDoParceiro) { UseShellExecute = true });
                }
                catch (Exception error) when (error is Win32Exception or InvalidOperationException)
                {
                    MessageBox.Show(owner, "Não foi possível abrir o Portal do Parceiro iFood.",
                        "iFood", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
            });
    }
}
