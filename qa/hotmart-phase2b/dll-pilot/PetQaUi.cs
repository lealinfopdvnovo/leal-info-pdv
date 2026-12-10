using System;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Resources;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using LealInfoPDV.Licensing;

namespace LealInfo.PetQa;

internal sealed class PetQaUi : IDisposable
{
    private const int PetApi = LealInfoPDV.PetRuntime.ApiVersion;
    private const string CoreVersion = "10.469";
    private const string Origin = "https://leal-pdv-pet-qa-007.lealinfopdvnovo.workers.dev";
    private readonly string root = Path.Combine(LealInfoPDV.Database.AppFolder,"pet-dll-qa");
    private readonly Form owner;
    private Task? pendingCheck;
    internal static PetQaUi? Current { get; private set; }
    internal string InstalledVersion => installedVersion;
    internal string? AvailableVersion => staged ? null : offeredVersion;
    internal string CenterStatus { get; private set; } = "Aguardando consulta ao Worker de QA.";
    private Form? notice;
    private string? offeredVersion;
    private string? deferredVersion;
    private readonly HttpClient client = new(new HttpClientHandler { AllowAutoRedirect = false })
        { Timeout = TimeSpan.FromMinutes(4) };
    private readonly NotifyIcon flag = new() { Icon = SystemIcons.Information, Text = "PET de QA" };
    private readonly ToolStripMenuItem install = new("Instalar PET de teste");
    private readonly ContextMenuStrip menu = new();
    private string installedVersion = "0.0";
    private string? reportPending;
    private string? offeredEnvelope;
    private bool staged;
    private bool disposed;

    internal PetQaUi(Form owner)
    {
        this.owner = owner;
        Current = this;
        menu.Items.Add(install);
        flag.ContextMenuStrip = menu;
        install.Click += async (_, _) => await InstallAsync();
        flag.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) ShowNotice(); };
    }

    internal Task CheckAsync(bool showNotice = true) => pendingCheck is { IsCompleted: false }
        ? pendingCheck : pendingCheck = CheckCoreAsync(showNotice);

    private async Task CheckCoreAsync(bool showNotice)
    {
        if (disposed || staged || !TryActivation(out var activationId)) return;
        try
        {
            var loaded = LealInfoPDV.PetRuntime.CurrentVersion;
            if (loaded != null && installedVersion != loaded)
            {
                LealInfoPDV.PetTransactionalUpdate.AssertNoPendingTransaction();
                installedVersion = loaded;
                if (loaded != "1.0") reportPending = loaded;
            }

            var bearer = await LealInfoPDV.CompanySync.GetPetQaBearerAsync();
            if (bearer is null) { CenterStatus = "Aguardando sessão da licença."; return; }
            if (reportPending is not null)
            {
                using var report = await PostAsync("report",bearer,new { version = reportPending, outcome = "instalado" });
                if (report.IsSuccessStatusCode) reportPending = null;
            }
            using var request = new HttpRequestMessage(HttpMethod.Get,Origin+"/clients/"+ClientCode+"/pet/version.json?installed="+
                Uri.EscapeDataString(installedVersion)+"&core="+CoreVersion+"&api="+PetApi);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer",bearer);
            using var response = await client.SendAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                CenterStatus = $"Consulta PET indisponível (HTTP {(int)response.StatusCode}).";
                return;
            }
            string envelope = await response.Content.ReadAsStringAsync();
            if (disposed || staged) return;
            if (envelope == "null")
            {
                offeredEnvelope = null;
                offeredVersion = null;
                CenterStatus = "Sem atualização disponível";
                flag.Visible = false;
                notice?.Close();
                return;
            }
            using var feed = JsonDocument.Parse(envelope);
            var descriptor = feed.RootElement;
            if (descriptor.GetProperty("SchemaVersion").GetInt32() != 2 ||
                descriptor.GetProperty("Component").GetString() != "PET" ||
                descriptor.GetProperty("TargetClientCode").GetString() != ClientCode)
                throw new InvalidDataException("Feed PET incompatível.");
            envelope = descriptor.GetProperty("SignedManifest").GetRawText();
            var offered = Verify(envelope,activationId);
            if (!PetVerifier.Compatible(offered,CoreVersion,PetApi)) return;
            offeredEnvelope = envelope;
            offeredVersion = offered.Version;
            flag.Visible = true;
            CenterStatus = "Disponível: " + offeredVersion;
            if (showNotice && deferredVersion != offeredVersion) ShowNotice();
        }
        catch (Exception e) when (e is IOException or HttpRequestException or OperationCanceledException or
                                  JsonException or InvalidOperationException or ArgumentException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            CenterStatus = "Não foi possível verificar o PET de QA.";
        }
    }

    private void ShowNotice()
    {
        if (disposed || staged || !install.Enabled || offeredEnvelope is null || owner.IsDisposed) return;
        if (notice is { IsDisposed: false }) return;

        var form = new Form
        {
            Text = "Atualização PET disponível",
            FormBorderStyle = FormBorderStyle.FixedDialog,
            ControlBox = false, ShowInTaskbar = false, StartPosition = FormStartPosition.CenterParent,
            ClientSize = new Size(405, 125), AutoScaleMode = AutoScaleMode.Dpi
        };
        var description = new Label
        {
            Text = "Há um PET de teste disponível para esta licença.",
            Dock = DockStyle.Fill, Padding = new Padding(12), TextAlign = ContentAlignment.MiddleLeft
        };
        var actions = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 46, Padding = new Padding(8) };
        var installButton = new Button { Text = "Instalar PET", AutoSize = true };
        var deferButton = new Button { Text = "Agora não", AutoSize = true };
        installButton.Click += async (_, _) => await InstallAsync();
        deferButton.Click += (_, _) =>
        {
            deferredVersion = offeredVersion;
            form.Close();
        };
        actions.Controls.Add(installButton);
        actions.Controls.Add(deferButton);
        form.Controls.Add(description);
        form.Controls.Add(actions);
        form.FormClosed += (_, _) => { if (ReferenceEquals(notice, form)) notice = null; };
        notice = form;
        form.Show(owner);
    }

    internal Task InstallFromCenterAsync() => InstallAsync();

    private async Task InstallAsync()
    {
        if (staged || !install.Enabled || offeredEnvelope is null || !TryActivation(out var activationId)) return;
        install.Enabled = false;
        CenterStatus = "Baixando e verificando o PET…";
        notice?.Close();
        string temporary = Path.Combine(root,"staging-" + Guid.NewGuid().ToString("N"));
        try
        {
            var bearer = await LealInfoPDV.CompanySync.GetPetQaBearerAsync();
            if (bearer is null) { CenterStatus = "Aguardando sessão da licença."; return; }
            string envelope = offeredEnvelope;
            var manifest = Verify(envelope,activationId);
            using var response = await PostAsync("download",bearer,new { version = manifest.Version,
                installedVersion, core = CoreVersion, api = PetApi });
            response.EnsureSuccessStatusCode();
            Directory.CreateDirectory(temporary);
            string archive = Path.Combine(temporary,"package.zip");
            await using (var source = await response.Content.ReadAsStreamAsync())
            await using (var output = File.Create(archive))
            {
                var buffer = new byte[65536];
                long total = 0;
                int count;
                while ((count = await source.ReadAsync(buffer)) != 0)
                {
                    total += count;
                    if (total > manifest.Size) throw new InvalidDataException("integrity_failed");
                    await output.WriteAsync(buffer.AsMemory(0,count));
                }
            }
            await using (var zip = File.OpenRead(archive))
                await PetVerifier.VerifyPackageAsync(zip,manifest);
            await LealInfoPDV.PetTransactionalUpdate.BeginAsync(archive,manifest.Sha256,manifest.Version,"PET",ClientCode);
            staged = true;
            install.Visible = false;
        }
        catch (Exception e) when (e is IOException or HttpRequestException or OperationCanceledException or
                                  JsonException or InvalidOperationException or ArgumentException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            CenterStatus = "Falha na preparação. A versão anterior foi preservada.";
            flag.ShowBalloonTip(3500,"PET de QA","Falha na preparação. A versão anterior foi preservada.",ToolTipIcon.Warning);
        }
        finally
        {
            try { if (Directory.Exists(temporary)) Directory.Delete(temporary,recursive:true); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            install.Enabled = true;
        }
    }

    private static string ClientCode => InstallationLicense.Current?.ClientCode ?? "";

    private static bool TryActivation(out string id)
    {
        id = "";
        if (InstallationLicense.Current is not { Active:true,
                ActivationBinding:"email-serial-v1", DistributionProfile:"universal-v1" } terms ||
            !System.Text.RegularExpressions.Regex.IsMatch(terms.ClientCode ?? "",@"\A\d{3,9}\z") ||
            terms.ServerSerial is not { Length:71 } serial || !serial.StartsWith("EMAIL1-",StringComparison.Ordinal)) return false;
        id = serial[7..];
        return true;
    }

    private static PetManifest Verify(string envelope, string activationId)
    {
        using var stream = typeof(PetQaUi).Assembly.GetManifestResourceStream("PetQa.PublicKey")
            ?? throw new MissingManifestResourceException();
        using var reader = new StreamReader(stream);
        return PetVerifier.Verify(envelope,reader.ReadToEnd(),ClientCode,activationId);
    }

    private async Task<HttpResponseMessage> PostAsync(string action, string bearer, object body)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post,Origin+"/qa/pet/"+ClientCode+"/"+action) { Content = JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer",bearer);
        return await client.SendAsync(request,HttpCompletionOption.ResponseHeadersRead);
    }

    public void Dispose()
    {
        disposed = true;
        if (ReferenceEquals(Current,this)) Current = null;
        notice?.Close();
        flag.Dispose();
        menu.Dispose();
        client.Dispose();
    }
}
