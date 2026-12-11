namespace LealInfoPDV.Licensing;

internal static class StandardLoginTransition
{
    internal static DialogResult Show(Func<Action, Form> createOpening, Func<Form> createLogin)
    {
        using var backdrop = new Form
        {
            FormBorderStyle = FormBorderStyle.None,
            WindowState = FormWindowState.Maximized,
            ShowInTaskbar = false,
            BackColor = Color.Black,
            Opacity = 0
        };

        void CoverDesktop()
        {
            if (backdrop.Opacity == 1) return;
            backdrop.Opacity = 1;
            backdrop.Refresh();
        }

        backdrop.Shown += (_, _) =>
        {
            using (var opening = createOpening(CoverDesktop))
            {
                opening.FormClosing += (_, _) => CoverDesktop();
                opening.ShowDialog(backdrop);
            }

            using var login = createLogin();
            backdrop.DialogResult = login.ShowDialog(backdrop);
        };
        return backdrop.ShowDialog();
    }
}
