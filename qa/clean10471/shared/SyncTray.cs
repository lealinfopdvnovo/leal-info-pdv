using System.Reflection;
using System.Windows.Forms;

namespace LealInfoPDV.Pets.Shared;

// The PDV process retains its database and authenticated mobile session.
// Only the desktop window is hidden; Exit, logout, maintenance and Windows shutdown
// retain the core's normal close/backup path.
internal sealed class SyncTray : IDisposable
{
    readonly Form owner;
    readonly Func<bool> hasAuthorizedPairing;
    readonly NotifyIcon icon;
    readonly ContextMenuStrip menu = new();
    bool terminating, disposed, notified;
    FormWindowState previousState;

    internal SyncTray(Form owner, Func<bool> hasAuthorizedPairing)
    {
        this.owner = owner;
        this.hasAuthorizedPairing = hasAuthorizedPairing;
        menu.Items.Add("Abrir PDV", null, (_, _) => Restore());
        menu.Items.Add("Sincronizar com APK", null, (_, _) => { Restore(); MobileSession.Open(owner); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Encerrar PDV e sincronização", null, (_, _) => {
            if (MessageBox.Show("Encerrar também as consultas do celular? O vínculo será preservado.",
                "Encerrar sincronização", MessageBoxButtons.YesNo, MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button2) == DialogResult.Yes) Exit();
        });
        icon = new NotifyIcon {
            Icon = System.Drawing.SystemIcons.Application,
            Text = "LEAL INFO • Sincronização APK",
            ContextMenuStrip = menu, Visible = true
        };
        icon.DoubleClick += (_, _) => Restore();
        owner.FormClosing += OnClosing;
        owner.Disposed += OnDisposed;
    }

    void OnClosing(object? sender, FormClosingEventArgs e)
    {
        // Remember maintenance/shutdown even if the core first cancels for its
        // asynchronous backup, then issues Close() with UserClosing.
        if (e.CloseReason != CloseReason.UserClosing) terminating = true;
        if (owner.GetType().GetField("licenseTimer", BindingFlags.Instance | BindingFlags.NonPublic)
            ?.GetValue(owner) is System.Windows.Forms.Timer { Enabled: false }) terminating = true;
        bool logout = owner.GetType().GetProperty("LogoutRequested")?.GetValue(owner) is true;
        if (terminating || logout || e.Cancel || !hasAuthorizedPairing()) return;
        e.Cancel = true;
        previousState = owner.WindowState;
        foreach (var child in owner.OwnedForms) child.Hide();
        owner.Hide();
        owner.ShowInTaskbar = false;
        if (!notified) {
            notified = true;
            icon.ShowBalloonTip(5000, "Sincronização continua ativa",
                "O celular pode consultar com esta janela fechada. Para voltar, clique no ícone perto do relógio.",
                ToolTipIcon.Info);
        }
    }

    internal void Restore()
    {
        if (disposed || terminating || owner.IsDisposed) return;
        if (owner.Visible) { owner.Activate(); return; }
        // Each subsequent normal close must still run the core's exit backup.
        if (!owner.Visible)
            owner.GetType().GetField("automaticBackupCompleted", BindingFlags.Instance | BindingFlags.NonPublic)
                ?.SetValue(owner, false);
        owner.ShowInTaskbar = true;
        owner.Show();
        owner.WindowState = previousState == FormWindowState.Minimized ? FormWindowState.Normal : previousState;
        owner.Activate();
    }

    internal void Exit()
    {
        terminating = true;
        owner.Close();
    }

    void OnDisposed(object? sender, EventArgs e) => Dispose();
    public void Dispose()
    {
        if (disposed) return;
        disposed = true;
        owner.FormClosing -= OnClosing;
        owner.Disposed -= OnDisposed;
        icon.Visible = false;
        icon.Dispose();
        menu.Dispose();
    }
}

