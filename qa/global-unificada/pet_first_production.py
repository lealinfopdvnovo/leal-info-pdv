"""Reuse the first-PET journal and protected apply path with an authenticated signed ZIP."""
from pathlib import Path


def configure(root, fixes, replace_once):
    source = (fixes / "qa/pet-provisioning/PetFirstProvisioning.cs").read_text(encoding="utf-8-sig")

    def change(old, new):
        nonlocal source
        source = replace_once(source, old, new)

    change("using System.Net;", """using System.IO.Compression;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LealInfo.PetQa;""")
    change('    const string FeedRoot="https://raw.githubusercontent.com/lealinfopdvnovo/leal-info-pdv-updates/main/";\n    const int PackageLimit=32*1024*1024;',
           '    const int PackageLimit=100*1024*1024;')
    change("long ParentStarted,string ParentSid);","long ParentStarted,string ParentSid,string Envelope);")
    begin = source.index("    internal static async Task<Staged> DownloadAsync")
    end = source.index("    internal static void ValidateMetadata", begin)
    source = source[:begin] + r'''    static string ReadPublic(string name)
    {
        using var stream = typeof(PetFirstProvisioning).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidDataException("Chave pública PET indisponível.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    static async Task<PetManifest> StageSignedAsync(Request request, string package, string staging)
    {
        if (!PetProductionSession.TryIdentity(out var code, out var activationId) || code != request.Identity)
            throw new InvalidDataException("Identidade do primeiro PET incompatível.");
        var manifest = PetVerifier.Verify(request.Envelope, ReadPublic("pet-prod-public.pem"), code, activationId);
        if (!PetVerifier.Compatible(manifest, UpdateManager.CurrentVersion, PetRuntime.ApiVersion))
            throw new InvalidDataException("Primeiro PET incompatível com a GLOBAL.");

        NoLink(package);
        // Verify and extract through the same open handle, denying concurrent writes.
        using var zipFile = new FileStream(package, FileMode.Open, FileAccess.Read, FileShare.Read);
        await PetVerifier.VerifyPackageAsync(zipFile, manifest);
        using var zip = new ZipArchive(zipFile, ZipArchiveMode.Read);
        var dll = zip.GetEntry("Extensions/PET/Pet.dll");
        var metadata = zip.GetEntry("Extensions/PET/manifest.json");
        if (zip.Entries.Count != 2 || dll is null || metadata is null ||
            dll.Length < 1 || dll.Length > PackageLimit || metadata.Length < 1 || metadata.Length > 8192)
            throw new InvalidDataException("Estrutura do primeiro PET incompatível.");

        using var metaInput = metadata.Open();
        using var json = JsonDocument.Parse(metaInput);
        var m = json.RootElement;
        if (m.GetProperty("Identity").GetString() != code ||
            m.GetProperty("TargetClientCode").GetString() != code ||
            m.GetProperty("Version").GetString() != manifest.Version ||
            m.GetProperty("ApiVersion").GetInt32() != PetRuntime.ApiVersion ||
            m.GetProperty("Assembly").GetString() != "Pet.dll")
            throw new InvalidDataException("O manifesto interno pertence a outro PET.");
        IndependentUpdater.ValidateCompatibility(UpdateManager.CurrentVersion,
            m.GetProperty("MinGlobalVersion").GetString(), m.GetProperty("MaxGlobalVersionExclusive").GetString());
        string stagedDll = Path.Combine(staging, "Pet.dll");
        dll.ExtractToFile(stagedDll);
        if (!string.Equals(Hash(stagedDll), m.GetProperty("Sha256").GetString(), StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("A integridade da DLL PET não confere.");
        ValidateMetadata(stagedDll, code, manifest.Version);
        metadata.ExtractToFile(Path.Combine(staging, "manifest.json"));
        return manifest;
    }

    static async Task<PetProductionOffers.VerifiedOffer?> DownloadFirstAsync(string folder)
    {
        var session = await PetProductionSession.GetAsync().ConfigureAwait(false);
        if (session is null) return null;
        var offer = await PetProductionOffers.QueryAsync(session, "0.0",
            ReadPublic("pet-prod-public.pem"), ReadPublic("pet-prod-spki-sha256.txt").Trim(),
            CancellationToken.None).ConfigureAwait(false);
        if (offer is null || !PetProductionSession.IsCurrent(session)) return null;
        using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromMinutes(2) };
        var uri = new Uri(PetProductionRoute.ForClient(session.ClientCode), "download");
        using var request = new HttpRequestMessage(HttpMethod.Post, uri) {
            Content = JsonContent.Create(new { version = offer.Manifest.Version,
                installedVersion = "0.0", core = UpdateManager.CurrentVersion, api = PetRuntime.ApiVersion })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.Bearer);
        using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead).ConfigureAwait(false);
        byte[] bytes = await ReadBounded(response, PackageLimit, CancellationToken.None).ConfigureAwait(false);
        using var package = new MemoryStream(bytes, writable: false);
        await PetVerifier.VerifyPackageAsync(package, offer.Manifest).ConfigureAwait(false);
        if (!PetProductionSession.IsCurrent(session)) return null;
        await File.WriteAllBytesAsync(Path.Combine(folder, "package.zip"), bytes).ConfigureAwait(false);
        return offer;
    }
''' + source[end:]
    change("Request request,HttpClient http,string global,Action<string>? checkpoint=null)",
           "Request request,string package,Action<string>? checkpoint=null)")
    change('            var staged=await DownloadAsync(http,request.Identity,global,staging);\n            string source=Path.Combine(staged.Folder,"Extensions","PET");\n            state=new State("Pending",request.Identity,staged.Release.Version,request.Nonce,Hash(Path.Combine(source,"Pet.dll")),Hash(Path.Combine(source,"manifest.json")),request.ParentPid,request.ParentStarted);',
        '''            NoLink(staging);
            var manifest=await StageSignedAsync(request,package,staging);
            string source=staging;
            state=new State("Pending",request.Identity,manifest.Version,request.Nonce,Hash(Path.Combine(source,"Pet.dll")),Hash(Path.Combine(source,"manifest.json")),request.ParentPid,request.ParentStarted);''')
    change('            using var http=new HttpClient{Timeout=TimeSpan.FromSeconds(30)};\n            ApplyAsync(app,request,http,UpdateManager.CurrentVersion).GetAwaiter().GetResult();',
           '            ApplyAsync(app,request,Path.Combine(Path.GetDirectoryName(path)!,"package.zip")).GetAwaiter().GetResult();')
    change("new FileInfo(path).Length>65536","new FileInfo(path).Length>131072")
    change('        var signed=InstallationLicense.ProvisioningProof??InstallationLicense.Store?.SignedText??throw new InvalidDataException("Licença validada ausente.");',
           '        var signed=InstallationLicense.Store?.SignedText;\n        if(string.IsNullOrEmpty(signed)||!PetProductionSession.TryIdentity(out _,out _)||Network.NetworkConfiguration.Current.Mode=="terminal"){if(old is not null&&old.Phase is not ("Committed" or "Recovered"))throw new InvalidDataException("Primeiro PET pendente de recuperação.");return;}')
    change('        ticket=new Request(signed,terms.ServerSerial,terms.ClientCode,Guid.NewGuid().ToString("N"),parent.Id,parent.StartTime.ToUniversalTime().Ticks,WindowsIdentity.GetCurrent().User!.Value);\n        requestFolder=Path.Combine(Path.GetTempPath(),"LealFirstPet-"+ticket.Nonce);Directory.CreateDirectory(requestFolder);',
           r'''        string nonce=Guid.NewGuid().ToString("N");
        requestFolder=Path.Combine(Path.GetTempPath(),"LealFirstPet-"+nonce);Directory.CreateDirectory(requestFolder);
        bool recoveryRequired=old is not null && old.Phase is not ("Committed" or "Recovered");
        PetProductionOffers.VerifiedOffer? offer;
        try { var folder=requestFolder; offer=Task.Run(()=>DownloadFirstAsync(folder)).GetAwaiter().GetResult(); }
        catch(Exception ex) when(ex is HttpRequestException or TaskCanceledException)
        {
            System.Diagnostics.Trace.WriteLine("Primeiro PET indisponível: " + ex.GetType().Name);
            CleanRequest();
            if(recoveryRequired)throw new InvalidDataException("Há uma primeira instalação PET pendente de recuperação.",ex);
            return;
        }
        catch { CleanRequest(); throw; }
        if(offer is null){
            CleanRequest();
            if(recoveryRequired)throw new InvalidDataException("Há uma primeira instalação PET pendente de recuperação.");
            return;
        }
        ticket=new Request(signed,terms.ServerSerial,terms.ClientCode,nonce,parent.Id,parent.StartTime.ToUniversalTime().Ticks,WindowsIdentity.GetCurrent().User!.Value,offer.Envelope);''')
    change("    internal static void ReportReady()", '''    static void CleanRequest()
    {
        if(requestFolder is null)return;
        try{Directory.Delete(requestFolder,true);}catch(IOException){}catch(UnauthorizedAccessException){}
        requestFolder=null;
    }
    internal static void ReportReady()''')
    (root / "PetFirstProvisioning.cs").write_text(source, encoding="utf-8")

    program = root / "Program.cs"
    content = program.read_text(encoding="utf-8-sig")
    for marker, replacement in (
        ("    static void Main()\n    {", "    static void Main()\n    {\n        if(PetFirstProvisioning.HandleCommand(Environment.GetCommandLineArgs()))return;"),
        ('            PetRuntime.Initialize(Licensing.InstallationLicense.Current?.ClientCode ?? "");',
         '            if(!argv.Contains("--update-transaction") && !argv.Contains("--manutencao")) PetFirstProvisioning.EnsurePresent();\n'
         '            PetRuntime.Initialize(Licensing.InstallationLicense.Current?.ClientCode ?? "");'),
        ("            PetRuntime.ReportReady();", "            PetRuntime.ReportReady();\n            PetFirstProvisioning.ReportReady();"),
    ):
        content = replace_once(content, marker, replacement)
    program.write_text(content, encoding="utf-8")
