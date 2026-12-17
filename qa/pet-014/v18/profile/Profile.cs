using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Windows.Forms;
using LealInfoPDV;

namespace LealInfoPDV.PetCustomization;

// Presentation only; no keyboard hooks, no authentication changes, no persisted data.
public sealed class Profile : IPetExtension
{
    private Bridge? bridge;
    internal static bool Allowed()
    {
        try
        {
            var core = typeof(IPetExtension).Assembly;
            var licence = core.GetType("LealInfoPDV.Licensing.InstallationLicense", false)?.GetProperty("Current", BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public)?.GetValue(null);
            if (licence is null) return false;
            object? Read(string name) => licence.GetType().GetProperty(name, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)?.GetValue(licence);
            return Read("Active") is true && Read("ClientCode") is "014" && Read("Plan") is string plan && (plan == "plus" || plan == "pro");
        }
        catch { return false; }
    }
    public void Customize(Form form)
    {
        if (form.GetType().Assembly != typeof(IPetExtension).Assembly) return;
        if (form.GetType().FullName == "LealInfoPDV.MainForm") { if (Allowed()) Background.Ensure(); return; }
        if (form.GetType().FullName == "LealInfoPDV.LoginForm") { if (Allowed()) { LoginEscape.Attach(form); Background.Ensure(); } return; }
        if (form.GetType().FullName is not ("LealInfoPDV.Licensing.HotmartBrandSplashForm" or "LealInfoPDV.Licensing.BrandSplashForm")) return;
        if (!Allowed() || bridge is { Finished: false }) return;
        try
        {
            bridge = new Bridge(form, () => Application.OpenForms.Cast<Form>().FirstOrDefault(f =>
                f.GetType().Assembly == typeof(IPetExtension).Assembly && f.GetType().FullName == "LealInfoPDV.LoginForm"));
        }
        catch { bridge?.Dispose(); bridge = null; }
    }
}

internal sealed class Bridge : IDisposable
{
    private readonly Form splash;
    private readonly Func<Form?> findLogin;
    private readonly Curtain curtain = new();
    private readonly System.Windows.Forms.Timer timer = new() { Interval = 20 };
    private readonly Stopwatch elapsed = Stopwatch.StartNew();
    private int opaqueTicks;
    private Bitmap? frame;
    internal bool HasFrame => frame != null;
    internal bool Finished { get; private set; }
    internal IntPtr Handle => curtain.IsHandleCreated ? curtain.Handle : IntPtr.Zero;

    internal Bridge(Form splash, Func<Form?> findLogin)
    {
        this.splash = splash;
        this.findLogin = findLogin;
        try
        {
            if (!splash.Visible || splash.IsDisposed || !splash.IsHandleCreated || splash.TopMost)
                throw new InvalidOperationException("Unsupported splash state");
            curtain.Bounds = new Rectangle(-32000, -32000, 1, 1);
            curtain.Show();
            EnableWindow(curtain.Handle, false);
            if(IsWindowEnabled(curtain.Handle)) throw new InvalidOperationException("Visual bridge must not accept input");
            var b = splash.Bounds;
            if (!SetWindowPos(curtain.Handle, splash.Handle, b.X, b.Y, b.Width, b.Height, 0x0010))
                throw new InvalidOperationException("Could not position the visual bridge");
            curtain.Update();
            timer.Tick += Tick;
            Application.ThreadExit += ThreadExit;
            timer.Start();
        }
        catch { Dispose(); throw; }
    }
    private void ThreadExit(object? sender, EventArgs e) => Dispose();
    private void Tick(object? sender, EventArgs e)
    {
        try
        {
            if (elapsed.ElapsedMilliseconds >= 10000) { Dispose(); return; }
            // Capture only this verified splash form at its fully opaque frame.
            // Never capture the desktop, login, keyboard, or any other window.
            if (frame is null)
            {
                if (splash.IsDisposed || !splash.Visible) { Dispose(); return; }
                if (splash.Opacity >= 0.999)
                {
                    var size = splash.ClientSize;
                    if (size.Width < 2 || size.Height < 2 || (long)size.Width * size.Height > 16777216)
                    { Dispose(); return; }
                    var snapshot = new Bitmap(size.Width, size.Height);
                    try
                    {
                        splash.DrawToBitmap(snapshot, new Rectangle(Point.Empty, size));
                        bool visibleContent = false;
                        for (int y = 1; y < 32 && !visibleContent; y++)
                            for (int x = 1; x < 32 && !visibleContent; x++)
                            {
                                var px = snapshot.GetPixel(x * size.Width / 32, y * size.Height / 32);
                                visibleContent = px.R > 16 || px.G > 16 || px.B > 16;
                            }
                        if (!visibleContent) throw new InvalidOperationException("Blank splash frame");
                        curtain.BackgroundImageLayout = ImageLayout.Stretch;
                        curtain.BackgroundImage = snapshot;
                        frame = snapshot;
                        curtain.Refresh();
                    }
                    catch { if (frame != snapshot) snapshot.Dispose(); throw; }
                }
            }
            var login = findLogin();
            if (login is null || login.IsDisposed || !login.Visible || !login.IsHandleCreated) return;
            var b = login.Bounds;
            if (!SetWindowPos(curtain.Handle, login.Handle, b.X, b.Y, b.Width, b.Height, 0x0010))
            { Dispose(); return; }
            if (login.Opacity >= 0.999)
            {
                if (++opaqueTicks >= 2) Dispose();
            }
            else opaqueTicks = 0;
        }
        catch { Dispose(); }
    }
    public void Dispose()
    {
        if (Finished) return;
        Finished = true;
        Application.ThreadExit -= ThreadExit;
        timer.Stop();
        timer.Tick -= Tick;
        timer.Dispose();
        curtain.BackgroundImage = null;
        curtain.Dispose();
        frame?.Dispose();
        frame = null;
    }
    [DllImport("user32.dll")] private static extern bool EnableWindow(IntPtr hwnd, bool enable);
    [DllImport("user32.dll")] private static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll", SetLastError=true)]
    private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint flags);
    private sealed class Curtain : Form
    {
        internal Curtain()
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            BackColor = Color.Black;
            ShowInTaskbar = false;
            TopMost = false;
            Enabled = false;
        }
        protected override bool ShowWithoutActivation => true;
        protected override CreateParams CreateParams
        {
            get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x00000080 | 0x00000020; return p; }
        }
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x0084) { m.Result = new IntPtr(-1); return; }
            base.WndProc(ref m);
        }
    }
}
