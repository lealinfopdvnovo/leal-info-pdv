using LealInfoPDV.Network;
using System.Net.Http;
namespace LealInfoPDV.Licensing;
internal sealed class ActivationForm : Form
{
    internal ActivationForm()
    {
        Text = "Ativação • LEAL INFO PDV"; StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(680, 620); MinimumSize = new Size(590, 500); AutoScroll = true;
        BackColor = Color.FromArgb(18, 20, 25); ForeColor = Color.White;
        Font = new Font("Segoe UI", 11); AutoScaleMode = AutoScaleMode.Dpi;
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(28), ColumnCount = 1, RowCount = 9 };
        foreach (var h in new[] { 60, 50, 28, 44, 28, 44, 58, 58, 75 }) layout.RowStyles.Add(new RowStyle(SizeType.Absolute, h));
        Controls.Add(layout);
        layout.Controls.Add(new Label { Text = "ATIVAÇÃO DA LICENÇA", Dock = DockStyle.Fill, ForeColor = Color.Gold, Font = new Font("Segoe UI", 20, FontStyle.Bold) }, 0, 0);
        layout.Controls.Add(new Label { Text = "Informe o e-mail e o serial recebidos do vendedor.", Dock = DockStyle.Fill }, 0, 1);
        layout.Controls.Add(new Label { Text = "E-MAIL", Dock = DockStyle.Fill }, 0, 2);
        var email = new TextBox { Name = "activationEmail", Dock = DockStyle.Fill, MaxLength = 254, PlaceholderText = "E-mail cadastrado na licença" };
        layout.Controls.Add(email, 0, 3);
        layout.Controls.Add(new Label { Text = "SERIAL DA LICENÇA", Dock = DockStyle.Fill }, 0, 4);
        var serial = new TextBox { Name = "activationSerial", Dock = DockStyle.Fill, MaxLength = 40, PlaceholderText = "Serial recebido por e-mail" };
        layout.Controls.Add(serial, 0, 5);
        var activate = new Button { Text = "ATIVAR SISTEMA", Dock = DockStyle.Fill, BackColor = Color.Gold, ForeColor = Color.Black };
        layout.Controls.Add(activate, 0, 6); AcceptButton = activate;
        var terminal = new Button { Text = "CONFIGURAR COMO TERMINAL", Dock = DockStyle.Fill };
        layout.Controls.Add(terminal, 0, 7);
        var status = new Label { Text = "Após ativar: NOVO CADASTRO ou RECUPERAR BACKUP.\nSeus dados existentes serão preservados.", Dock = DockStyle.Fill, ForeColor = Color.Gold };
        layout.Controls.Add(status, 0, 8);
        activate.Click += async (_, _) =>
        {
            activate.Enabled = terminal.Enabled = email.Enabled = serial.Enabled = false;
            status.Text = "Conferindo e-mail e serial…";
            try
            {
                var signed = await EmailSerialActivation.LookupAsync(email.Text, serial.Text);
                if (InstallationLicense.Store == null) InstallationLicense.LoadLocal();
                InstallationLicense.Store!.ActivateEmail(signed, email.Text, serial.Text);
                InstallationLicense.RefreshLocal();
                DialogResult = DialogResult.OK; Close();
            }
            catch (Exception ex) { if (!IsDisposed) status.Text = ex is HttpRequestException or TaskCanceledException ? "Não foi possível conectar. Confira a internet e tente novamente. Seus dados foram preservados." : ex.Message; }
            finally { if (!IsDisposed) activate.Enabled = terminal.Enabled = email.Enabled = serial.Enabled = true; }
        };
        terminal.Click += (_, _) =>
        {
            try
            {
                using (var settings = new NetworkSettingsForm()) settings.ShowDialog(this);
                NetworkConfiguration.Load();
                if (NetworkConfiguration.Current.Mode == "terminal") { Database.Initialize(); DialogResult = DialogResult.OK; Close(); }
            }
            catch (Exception ex) { status.Text = ex.Message; }
        };
    }
}
