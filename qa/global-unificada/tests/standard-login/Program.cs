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
        TestTransition(DialogResult.OK);
        TestTransition(DialogResult.Cancel);
        Console.WriteLine("PASS Standard: login loads and paints under the splash before the handoff");
    }

    private static void TestTransition(DialogResult loginResult)
    {
        Form? opening = null;
        Form? login = null;
        bool loginLoaded = false;
        var result = StandardLoginTransition.Show((prepare, ready) =>
        {
            var splash = new Form { Opacity = 1 };
            opening = splash;
            splash.Shown += (_, _) =>
            {
                Require(!ready(), "Login ready before it was created");
                prepare();
                Require(loginLoaded && login is { Visible: true, Enabled: false },
                    "Login must load with the splash still up");
                Require(GetWindow(splash.Handle, GetOwner) == login!.Handle,
                    "Splash must be above its login owner");
                Require(login.StartPosition == FormStartPosition.Manual &&
                    Screen.FromControl(login).Bounds == Screen.FromControl(splash).Bounds,
                    "The login must open on the splash monitor");
                Require(!ready(), "A transparent login must block the fade");
                splash.Close();
                Require(splash.Visible, "The splash must remain while the login is transparent");
                login.Opacity = 1;
                Require(ready(), "An opaque and visible login can receive the handoff");
                splash.Close();
                Require(login.Visible && login.Enabled, "Login must receive input immediately");
                login.DialogResult = loginResult;
                login.Close();
            };
            return splash;
        }, () =>
        {
            Require(opening is { Visible: true, Opacity: 1 }, "Login is constructed under the splash");
            login = new Form { Opacity = 0 };
            login.Load += (_, _) => loginLoaded = true;
            return login;
        });

        Require(result == loginResult && login is { IsDisposed: true }, "Dialog result or cleanup changed");
    }

    private static void Require(bool condition, string reason)
    {
        if (!condition) throw new InvalidOperationException(reason);
    }
}
