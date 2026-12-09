using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Net;
using System.Net.Http;
using LealInfo.Components;
using LealInfoPDV.Licensing;

namespace LealInfoPDV;

internal static class Phase2AProbe
{
    internal static async Task RunAsync(string action, string fixturePath)
    {
        if (CompanySync.QaOrigin == null ||
            Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true")
            throw new InvalidOperationException("Execution requires the isolated Windows runner.");
        var args = JsonDocument.Parse(await File.ReadAllTextAsync(fixturePath));
        var clients = args.RootElement.GetProperty("clients");
        var index = action == "activation-second" || action == "feeds-second" ? 1 : 0;
        var customer = clients[index];
        var email = customer.GetProperty("email").GetString()!;
        var serial = customer.GetProperty("serial").GetString()!;
        Network.NetworkConfiguration.Load();
        InstallationLicense.LoadLocal();
        if (action is "activation" or "activation-second")
        {
            var signed = await EmailSerialActivation.LookupAsync(email, serial);
            InstallationLicense.Store!.ActivateEmail(signed, email, serial);
            InstallationLicense.RefreshLocal();
            await CompanySync.RememberActivationAsync(email, serial);
        }
        else
        {
            InstallationLicense.RefreshLocal();
            if (action == "offline")
                await CompanySync.RememberCompanyAsync("", "Razão Social QA");
            else if (action is "feeds" or "feeds-second")
                await VerifyFeedsAsync(customer.GetProperty("code").GetString()!,
                    clients[1 - index].GetProperty("code").GetString()!);
            else if (action != "restart")
                throw new InvalidDataException("Unknown QA operation.");
        }
        // Fire-and-forget hooks in the UI can still hold the semaphore.
        for (int attempt = 0; attempt < 10; attempt++)
        {
            await CompanySync.RetryAsync();
            await Task.Delay(100);
        }
    }
    private static async Task VerifyFeedsAsync(string active, string other)
    {
        using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false });
        async Task<Release?> Read(string path, ComponentKind kind)
        {
            using var response = await http.GetAsync(new Uri(CompanySync.QaOrigin!, path));
            if (response.StatusCode == HttpStatusCode.NotFound) return null;
            response.EnsureSuccessStatusCode();
            using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var item = body.RootElement;
            string? Value(string key) => item.TryGetProperty(key, out var value) ? value.GetString() : null;
            if (item.GetProperty("Component").GetString() != kind.ToString())
                throw new InvalidDataException("Incorrect component");
            return new Release(kind, Value("Version")!, Value("TargetClientCode"), Value("Sha256")!,
                Value("PackageUrl")!, Value("MinGlobalVersion"), Value("MaxGlobalVersionExclusive"),
                item.GetProperty("PetApiVersion").GetInt32());
        }
        // Reuse the core planner with the signed identity currently active. Both
        // synthetic installations are exercised by separate probe processes.
        var global = await Read("/feeds/version.json", ComponentKind.GLOBAL);
        var pet = await Read($"/feeds/clients/{active}/pet/version.json", ComponentKind.PET);
        var wrong = await Read($"/feeds/clients/{other}/pet/version.json", ComponentKind.PET);
        var installed = new Installed("10.469", "0.0", active);
        var selection = IndependentUpdater.Plan(installed, global, pet);
        var misdirected = IndependentUpdater.Plan(installed, global, wrong);
        if (!selection.Available.Any(x => x.Component == ComponentKind.GLOBAL) ||
            selection.Available.Any(x => x.Component == ComponentKind.PET) != (pet != null) ||
            misdirected.Available.Any(x => x.Component == ComponentKind.PET))
            throw new InvalidDataException("Unexpected GLOBAL/PET offer.");
    }

}
