namespace LealInfoPDV.Network;
public sealed class NetworkSettingsForm : Form
{
    public NetworkSettingsForm()
    {
        Text = "Rede e licença — LEAL INFO PDV — HOMOLOGAÇÃO"; StartPosition = FormStartPosition.CenterParent;
        ClientSize = new Size(700, 550); MinimumSize = new Size(650, 500);
        Font = new Font("Segoe UI", 10); BackColor = Color.FromArgb(224, 239, 248);
        var panel = new FlowLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(20), FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true };
        Controls.Add(panel);
        Label Label(string text, int height = 54) => new() { Text = text, Width = 640, Height = height, ForeColor = Color.FromArgb(4,70,112) };
        Button Button(string text, Action action)
        {
            var button = new Button { Text = text, Width = 620, Height = 44, BackColor = Color.FromArgb(4,70,112), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
            button.Click += (_,_) => { try { action(); } catch(Exception ex) { MessageBox.Show(this, ex.Message, "Rede e licença", MessageBoxButtons.OK, MessageBoxIcon.Warning); } }; return button;
        }
        panel.Controls.Add(Label("Prévia isolada do PDV 10.470 • Dados de exemplo.", 36));
        var licence = new DemoLicense("006", "plus", true, 1, null);
        panel.Controls.Add(Label("Cliente 006 • PLUS • ATIVA", 38));
        if (licence is { Active: true, ClientCode: "006", Plan: "plus" } mobileLicense &&
            mobileLicense.Revision > 0 &&
            !(mobileLicense.ExpiresUtc <= DateTimeOffset.UtcNow))
        {
            panel.Controls.Add(Button("SINCRONIZAR COM APK", () =>
            {
                MessageBox.Show(this,
                    "Cliente 006 • Plus\n\n" +
                    "Use no aplicativo o mesmo e-mail da ativação deste PDV. " +
                    "O vínculo e a consulta de produtos e estoque serão disponibilizados na próxima etapa da homologação.",
                    "Sincronizar com APK", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }));
        }

    }

    private sealed record DemoLicense(string ClientCode, string Plan, bool Active, long Revision, DateTimeOffset? ExpiresUtc);
}
