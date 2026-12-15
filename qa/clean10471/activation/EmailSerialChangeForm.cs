using System.Diagnostics;
using LealInfoPDV.Network;
using Microsoft.Win32;
namespace LealInfoPDV.Licensing;

internal sealed class EmailSerialChangeForm : Form
{
    private bool busy;
    internal EmailSerialChangeForm()
    {
        if (!Auth.IsAdmin) throw new InvalidOperationException("Somente o administrador pode alterar a ativação.");
        Text = "Ativar por e-mail + serial"; StartPosition = FormStartPosition.CenterParent;
        ClientSize = new Size(620, 370); MinimumSize = Size; BackColor = Color.FromArgb(18,20,25);
        ForeColor = Color.White; Font = new Font("Segoe UI", 11); MaximizeBox = false;
        var current = InstallationLicense.Current ?? throw new InvalidOperationException("Licença atual indisponível.");
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(22), ColumnCount = 1, RowCount = 7 };
        foreach (var h in new[]{48,28,40,28,40,50,90}) layout.RowStyles.Add(new RowStyle(SizeType.Absolute,h));
        Controls.Add(layout);
        layout.Controls.Add(new Label { Text = $"Cliente atual: {current.ClientCode} • {current.Plan.ToUpperInvariant()}\nInforme os dados da licença que deseja usar.", Dock = DockStyle.Fill },0,0);
        layout.Controls.Add(new Label {Text="E-MAIL DA LICENÇA",Dock=DockStyle.Fill},0,1);
        var email = new TextBox { Text = current.LicensedEmail ?? "", Dock = DockStyle.Fill };
        layout.Controls.Add(email,0,2);
        layout.Controls.Add(new Label {Text="SERIAL RECEBIDO POR E-MAIL",Dock=DockStyle.Fill},0,3);
        var serial = new TextBox { Dock = DockStyle.Fill, PlaceholderText="LEAL-..." };
        layout.Controls.Add(serial,0,4);
        var apply = new Button { Text = "VALIDAR E ATIVAR", Dock = DockStyle.Fill, BackColor = Color.Gold, ForeColor = Color.Black };
        layout.Controls.Add(apply,0,5); AcceptButton=apply;
        var status = new Label { Text="Se os dados forem inválidos, a ativação atual será mantida.\nO banco de dados não será apagado.",Dock=DockStyle.Fill,ForeColor=Color.Gold };
        layout.Controls.Add(status,0,6);
        FormClosing += (_,e)=>{if(busy)e.Cancel=true;};
        apply.Click += async (_,_)=>
        {
            if(busy)return;
            busy=true;apply.Enabled=email.Enabled=serial.Enabled=false;
            try
            {
                if(!Auth.IsAdmin)throw new InvalidOperationException("Acesso de administrador necessário.");
                status.Text="Consultando e validando a licença...";
                var normalized=EmailSerialActivation.NormalizeEmail(email.Text);
                var codeSerial=EmailSerialActivation.NormalizeSerial(serial.Text);
                var signed=await EmailSerialActivation.LookupAsync(normalized,codeSerial);
                var next=EmailSerialActivation.Validate(signed,normalized,EmailSerialActivation.Fingerprint(normalized,codeSerial));
                bool changed=next.ClientCode!=current.ClientCode || next.ServerSerial!=current.ServerSerial;
                if(changed && NetworkConfiguration.Current.Mode!="local")
                    throw new InvalidOperationException("A troca de empresa deve ser feita no PDV em modo local, sem terminais conectados.");
                string question=$"Licença validada: CLIENTE {next.ClientCode} • {next.Plan.ToUpperInvariant()}\nE-mail: {normalized}\n\n"+
                    (changed?$"Trocar o cliente {current.ClientCode} pelo {next.ClientCode}? O banco local será mantido. O APK deverá ser vinculado ao QR da nova empresa.\n\n":"Atualizar a licença desta instalação? O vínculo do APK será preservado.\n\n")+
                    "Uma cópia da ativação atual será guardada. O PDV será reiniciado. Confirme apenas após finalizar operações abertas.";
                if(MessageBox.Show(this,question,"Confirmar ativação",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)
                {status.Text="Cancelado. Ativação atual preservada.";return;}
                StopBackground(current.ClientCode);
                var backup=await CompanySync.CommitEmailActivationAsync(signed,normalized,codeSerial,current.ServerSerial);
                if(changed)
                {
                    try { using var run=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run",true);run?.DeleteValue("LealInfoPDV-10471-Sync-"+current.ClientCode,false); }
                    catch(Exception e) when(e is IOException or UnauthorizedAccessException or System.Security.SecurityException) { }
                }
                status.Text="Ativação salva. Reiniciando...";
                busy=false;
                Application.Restart();
            }
            catch(Exception ex){status.Text=ex.Message;}
            finally {busy=false;apply.Enabled=email.Enabled=serial.Enabled=true;}
        };
    }
    private static void StopBackground(string code)
    {
        var folder=Path.GetFullPath(Path.Combine(Database.AppFolder,"sync-host-"+code))+Path.DirectorySeparatorChar;
        foreach(var process in Process.GetProcessesByName("LealInfoSync"))
        using(process)
        {
            string? file;
            try{file=process.MainModule?.FileName;}catch(System.ComponentModel.Win32Exception){continue;}
            if(file==null || !Path.GetFullPath(file).StartsWith(folder,StringComparison.OrdinalIgnoreCase))continue;
            process.Kill();if(!process.WaitForExit(5000))throw new IOException("Feche a sincronização na bandeja e tente novamente.");
        }
    }
}
