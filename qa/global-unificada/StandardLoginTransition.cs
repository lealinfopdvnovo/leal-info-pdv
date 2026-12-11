namespace LealInfoPDV.Licensing;

internal static class StandardLoginTransition
{
    internal static DialogResult Show(Func<Action, Func<bool>, Form> createOpening, Func<Form> createLogin)
    {
        using var context = new ApplicationContext();
        Form? opening = null;
        Form? login = null;
        var result = DialogResult.Cancel;

        void PrepareLogin()
        {
            var splash = opening!;
            // Keep the finished splash frame in front while the login loads and paints.
            splash.TopMost = true;
            login = createLogin();
            login.StartPosition = FormStartPosition.Manual;
            login.Location = splash.Location;
            login.Enabled = false;
            login.FormClosed += (_, _) =>
            {
                result = login.DialogResult;
                context.ExitThread();
            };
            login.Show();
            splash.Owner = login;
            splash.TopMost = false;
            splash.BringToFront();
        }

        bool LoginReady()
        {
            if (login is not { Visible: true, Opacity: 1 }) return false;
            login.Update();
            return true;
        }

        using var splash = createOpening(PrepareLogin, LoginReady);
        opening = splash;
        splash.FormClosing += (_, e) =>
        {
            if (login != null && !LoginReady()) e.Cancel = true;
        };
        splash.FormClosed += (_, _) =>
        {
            if (login == null)
            {
                context.ExitThread();
                return;
            }
            login.Enabled = true;
            login.Activate();
        };

        try
        {
            splash.Show();
            Application.Run(context);
            return result;
        }
        finally
        {
            login?.Dispose();
        }
    }
}
