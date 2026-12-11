using System.Runtime.InteropServices;
using LealInfoPDV.Licensing;

internal static class Program
{
    [DllImport("user32.dll")]
    private static extern IntPtr GetWindow(IntPtr handle, uint command);

    private const uint GetOwner = 4;

    [STAThread]
    private static void Main()
    {
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
        TestTransition(DialogResult.OK, closeBeforeFade: false);
        TestTransition(DialogResult.Cancel, closeBeforeFade: true);
        Console.WriteLine("PASS Standard: splash/login cover the handoff and preserve the dialog result");
    }

    private static void TestTransition(DialogResult loginResult, bool closeBeforeFade)
    {
        Form? owner = null;
        bool loginShown = false;
        var result = StandardLoginTransition.Show(coverDesktop =>
        {
            var splash = new Form { Opacity = 1 };
            splash.Shown += (_, _) =>
            {
                var ownerHandle = GetWindow(splash.Handle, GetOwner);
                owner = Control.FromHandle(ownerHandle) as Form ?? throw new InvalidOperationException("Splash has no owner");
                Require(owner.Visible && owner.Opacity == 0, "Backdrop changed the entrance fade");
                if (!closeBeforeFade)
                {
                    coverDesktop();
                    Require(owner.Visible && owner.Opacity == 1, "Backdrop must cover the exit fade");
                    splash.Opacity = 0;
                }
                splash.DialogResult = DialogResult.OK;
            };
            return splash;
        }, () =>
        {
            Require(owner is { Visible: true, Opacity: 1, WindowState: FormWindowState.Maximized },
                "Backdrop must remain opaque while login is being created");
            var login = new Form { Opacity = 0 };
            login.Shown += (_, _) =>
            {
                Require(owner is { Visible: true, Opacity: 1 } && GetWindow(login.Handle, GetOwner) == owner.Handle,
                    "Backdrop must stay behind the transparent login");
                loginShown = true;
                login.DialogResult = loginResult;
            };
            return login;
        });

        Require(loginShown && result == loginResult && owner is { IsDisposed: true },
            "Dialog result or cleanup changed");
    }

    private static void Require(bool condition, string reason)
    {
        if (!condition) throw new InvalidOperationException(reason);
    }
}
