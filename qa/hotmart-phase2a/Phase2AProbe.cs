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
                await RestoreAndQueueAsync();
            else if (action == "upgraded")
                await CompanySync.RememberCompanyAsync("Empresa Plus QA", "");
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
    private static async Task RestoreAndQueueAsync()
    {
        Database.Initialize();
        Auth.CreateUser("QA", "phase2a-qa", "phase2a-synthetic-only", "ADMINISTRADOR", "qa@example.invalid", "");
        var backup = Path.Combine(Path.GetTempPath(), "phase2a-" + Guid.NewGuid().ToString("N") + ".db");
        try
        {
            using (var source = new Microsoft.Data.Sqlite.SqliteConnection(Database.ConnectionString))
            using (var copy = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={backup};Pooling=False"))
            {
                source.Open();
                copy.Open();
                source.BackupDatabase(copy);
                using var seed = copy.CreateCommand();
                seed.CommandText = """
                    UPDATE settings SET value='Razão Social QA' WHERE key='company_name';
                    UPDATE settings SET value='' WHERE key='company_trade_name';
                    UPDATE settings SET value='1' WHERE key='company_registered';
                    """;
                seed.ExecuteNonQuery();
            }
            using (var clean = Database.Open())
            using (var command = clean.CreateCommand())
            {
                command.CommandText = "DELETE FROM user_permissions; DELETE FROM users;";
                command.ExecuteNonQuery();
            }
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            await FirstAccessSetup.RestoreLocalBackupAsync(backup);
            using var db = Database.Open();
            using var query = db.CreateCommand();
            query.CommandText = "SELECT key,value FROM settings WHERE key IN ('company_name','company_trade_name')";
            using var rows = query.ExecuteReader();
            var legalName = "";
            var tradeName = "";
            while (rows.Read())
            {
                if (rows.GetString(0) == "company_name") legalName = rows.GetString(1);
                else tradeName = rows.GetString(1);
            }
            if (legalName != "Razão Social QA" || tradeName.Length != 0)
                throw new InvalidDataException("Synthetic restored company fields differ.");
            await CompanySync.RememberCompanyAsync(tradeName, legalName);
        }
        finally { if (File.Exists(backup)) File.Delete(backup); }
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
