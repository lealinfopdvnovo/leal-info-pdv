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
    private string? offeredVersion;
    private readonly HttpClient client = new(new HttpClientHandler { AllowAutoRedirect = false })
        { Timeout = TimeSpan.FromMinutes(4) };
    private readonly System.Windows.Forms.Timer requests = new() { Interval = 2500 };
    private string? notifierFolder;
    private bool installing;
    private string installedVersion = "0.0";
    private string? reportPending;
    private string? offeredEnvelope;
    private bool staged;
    private bool disposed;

    internal PetQaUi(Form owner)
    {
        this.owner = owner;
        Current = this;
        try
        {
            notifierFolder = LealInfoPDV.UpdateNotifierHost.Prepare(
                Path.Combine(AppContext.BaseDirectory, "LealInfoPDV.exe"), ClientCode).Folder;
            _ = LealInfoPDV.UpdateNotifierHost.EnsureStartedAsync();
            requests.Tick += async (_, _) => await HandleRequestAsync();
            requests.Start();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidOperationException)
        {
            System.Diagnostics.Trace.WriteLine("Notificador PET QA: " + e.GetType().Name);
        }
    }

    private void WriteOffer(PetManifest? offer)
    {
        if (notifierFolder is null) return;
        string path = Path.Combine(notifierFolder, "offer.ini");
        if (offer is null) { File.Delete(path); return; }
        string temporary = path + ".tmp";
        try
        {
            long expiry = DateTimeOffset.UtcNow.AddMinutes(2).ToUnixTimeSeconds();
            File.WriteAllText(temporary, $"[Notifier]\r\nIdentity={ClientCode}\r\nVersion={offer.Version}\r\nSha256={offer.Sha256}\r\nExpires={expiry}\r\n", System.Text.Encoding.Unicode);
            File.Move(temporary, path, true);
        }
        finally { File.Delete(temporary); }
    }

    private async Task HandleRequestAsync()
    {
        if (disposed || staged || installing || notifierFolder is null) return;
        string path = Path.Combine(notifierFolder, "install.ini");
        if (!File.Exists(path)) return;
        requests.Stop();
        try
        {
            string? request = new FileInfo(path).Length <= 4096
                ? File.ReadLines(path).FirstOrDefault(line => line.StartsWith("Requested=", StringComparison.Ordinal))
                : null;
            File.Delete(path);
            await CheckAsync();
            if (!disposed && request is not null && offeredEnvelope is not null && TryActivation(out var id))
            {
                var offer = Verify(offeredEnvelope, id);
                if (request == $"Requested={offer.Version}:{offer.Sha256}") await InstallAsync();
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            System.Diagnostics.Trace.WriteLine("Instalação PET QA: " + e.GetType().Name);
        }
        finally { if (!disposed) requests.Start(); }
    }

    internal Task CheckAsync() => pendingCheck is { IsCompleted: false }
        ? pendingCheck : pendingCheck = CheckCoreAsync();

    private async Task CheckCoreAsync()
    {
        if (disposed || staged || !TryActivation(out var activationId)) return;
        offeredEnvelope = null;
        offeredVersion = null;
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
                WriteOffer(null);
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
            WriteOffer(offered);
            CenterStatus = "Disponível: " + offeredVersion;

        }
        catch (Exception e) when (e is IOException or HttpRequestException or OperationCanceledException or
                                  JsonException or InvalidOperationException or ArgumentException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            CenterStatus = "Não foi possível verificar o PET de QA.";
        }
    }

    internal Task InstallFromCenterAsync() => InstallAsync();

    private async Task InstallAsync()
    {
        if (staged || installing || offeredEnvelope is null || !TryActivation(out var activationId)) return;
        installing = true;
        CenterStatus = "Baixando e verificando o PET…";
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
            WriteOffer(null);
        }
        catch (Exception e) when (e is IOException or HttpRequestException or OperationCanceledException or
                                  TimeoutException or System.ComponentModel.Win32Exception or
                                  JsonException or InvalidOperationException or ArgumentException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            CenterStatus = "Falha na preparação do PET.\n\n" + e.Message;
            if (!disposed && !owner.IsDisposed)
                MessageBox.Show(owner, CenterStatus, "Atualização PET", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        finally
        {
            try { if (Directory.Exists(temporary)) Directory.Delete(temporary,recursive:true); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            installing = false;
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
        requests.Dispose();
        client.Dispose();
    }
}
