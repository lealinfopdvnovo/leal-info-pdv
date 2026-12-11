using System.Drawing;
using System.Windows.Forms;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Qa007;

public sealed class Qa007Extension : IPetExtension
{
    public void Customize(Form form)
    {
        if (form is not IPetToolbarHost toolbar) return;
#if PET_QA_13
        if (!toolbar.UpdatePetToolbarButton("LOGOUT",new(Top:Color.FromArgb(185,22,38),
            Bottom:Color.FromArgb(85,5,18))))
            throw new InvalidOperationException("Atalho LOGOUT indisponível.");
#elif PET_QA_14
        if (!toolbar.UpdatePetToolbarButton("LOGOUT",new(Top:Color.FromArgb(185,22,38),
            Bottom:Color.FromArgb(85,5,18))) ||
            !toolbar.AddPetToolbarButton("qa.pet.teste",new("TESTE PET",CreateIcon,Before:"LOGOUT"),() =>
                MessageBox.Show(form,"Botão de teste do PET 007 — instalado pelo canal PET.",
                    "TESTE PET",MessageBoxButtons.OK,MessageBoxIcon.Information)))
            throw new InvalidOperationException("Atalho PET indisponível.");
#elif PET_QA_15
        if (!toolbar.UpdatePetToolbarButton("LOGOUT",new(Top:Color.FromArgb(34,160,70),
            Bottom:Color.FromArgb(10,80,30))) ||
            !toolbar.AddPetToolbarButton("qa.pet.teste",new("TESTE PET",CreateIcon,Before:"LOGOUT"),() =>
                MessageBox.Show(form,"Botão de teste do PET 007 — versão 1.5 instalada pela bandeirinha.",
                    "TESTE PET",MessageBoxButtons.OK,MessageBoxIcon.Information)))
            throw new InvalidOperationException("Atalho PET indisponível.");
#elif PET_QA_16
        if (!toolbar.UpdatePetToolbarButton("LOGOUT",new(Top:Color.FromArgb(30,110,210),
            Bottom:Color.FromArgb(10,45,110))) ||
            !toolbar.AddPetToolbarButton("qa.pet.teste",new("TESTE PET",CreateIcon,Before:"LOGOUT"),() =>
                MessageBox.Show(form,"Botão de teste do PET 007 — versão 1.6 instalada pela bandeirinha.",
                    "TESTE PET",MessageBoxButtons.OK,MessageBoxIcon.Information)))
            throw new InvalidOperationException("Atalho PET indisponível.");
#elif PET_QA_17
        if (!toolbar.AddPetToolbarButton("qa.pet.teste",new("TESTE PET",CreateIcon,Before:"LOGOUT"),() =>
                MessageBox.Show(form,"Botão de teste do PET 007 — versão 1.7 instalada pela bandeirinha.",
                    "TESTE PET",MessageBoxButtons.OK,MessageBoxIcon.Information)))
            throw new InvalidOperationException("Atalho PET indisponível.");
#elif PET_QA_18
        // Restore the standard toolbar with no temporary test action.
#endif
    }

    private static Image CreateIcon() => SystemIcons.Information.ToBitmap();
}
