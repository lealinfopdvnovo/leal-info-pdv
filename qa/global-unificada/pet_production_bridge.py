"""Reuse the homologated native notice and PET transaction with the production trust boundary."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET


def configure(root, pilot, replace_once):
    inputs = Path(__file__).with_name("pet-prod-public")
    public_key = inputs / "pet-prod-public.pem"
    fingerprint = inputs / "pet-prod-spki-sha256.txt"
    lines = public_key.read_text(encoding="ascii").strip().splitlines()
    if len(lines) < 3 or lines[0] != "-----BEGIN PUBLIC KEY-----" or lines[-1] != "-----END PUBLIC KEY-----":
        raise ValueError("Invalid PET public key envelope")
    digest = sha256(b64decode("".join(lines[1:-1]), validate=True)).hexdigest()
    if digest != "e73e45d9184d31d39dc167f58a48a13c1a65190ebcb4e78b9db4f203f6dfcd2d" or digest != fingerprint.read_text(encoding="ascii").strip():
        raise ValueError("PET production key does not match approved run 48589704079")

    host = root / "UpdateNotifierHost.cs"
    source = host.read_text(encoding="utf-8-sig")
    source = replace_once(source, "PetUpdatesEnabled=0", "PetUpdatesEnabled=1")
    # Retain the original registration and per-installation startup key.
    host.write_text(source, encoding="utf-8")

    native = (pilot / "Notifier.cpp").read_text(encoding="utf-8-sig")
    native = replace_once(native, "struct Update {S version,sha;bool found=false;};",
                          "struct Update {S version,sha;bool found=false;bool pet=false;};")
    native = native.replace("ReadQaOffer", "ReadPetOffer").replace("InstallQaPet", "InstallPet")
    native = replace_once(native, "return {version,sha,true};", "return {version,sha,true,true};")
    native = native.replace('route==L"PET_QA"?L"Instalar"', 'noticeUpdate.pet?L"Instalar"')
    native = replace_once(native, 'if(route==L"PET_QA")InstallPet();', 'if(noticeUpdate.pet)InstallPet();')
    native = replace_once(native, 'if(route==L"PET_QA"){result->update=ReadPetOffer();}else if(route==L"CLIENT")',
        '''if(ReadIni(config,L"PetUpdatesEnabled")==L"1")result->update=ReadPetOffer();
        if(result->update.found){}
        else if(route==L"CLIENT")''')
    native = replace_once(native, 'if((route!=L"PET_QA"||key.rfind(L"LealInfoPDV.Notificador.PET.DLL.QA.",0)!=0)||!Same(Module(),agent)',
        'if(!Same(Module(),agent)')
    native = replace_once(native, 'return identity+L":"+u.version+L":"+u.sha;',
        'return identity+(u.pet?L":PET:":L":")+u.version+L":"+u.sha;')
    native = replace_once(native, '        const auto offer=ReadPetOffer();',
        '        if(!qaMode && ReadIni(config,L"PetUpdatesEnabled")!=L"1")return;\n        const auto offer=ReadPetOffer();')
    native = replace_once(native, 'route=L"PET_QA";identity=L"007";', 'identity=L"007";')
    native = replace_once(native, 'if(manual)return true;S token=Token(u);',
        '''if(manual)return true;S token=Token(u);
    if(u.pet){
        if(ReadIni(prefs,L"LastNotified")!=token)return true;
        try{
            const auto last=std::stoull(ReadIni(prefs,L"LastPetNotice",L"0"));
            const auto now=NowSeconds();
            return last>now || now-last>=1800;
        }catch(...){return true;}
    }''')
    native = replace_once(native, 'if(later){WritePrivateProfileStringW',
        'if(later){if(noticeUpdate.pet)WritePrivateProfileStringW(L"Notifier",L"LastPetNotice",std::to_wstring(NowSeconds()).c_str(),prefs.c_str());WritePrivateProfileStringW')
    native = replace_once(native, 'tray.uFlags=NIF_TIP;S tip=',
        'if(u.pet)WritePrivateProfileStringW(L"Notifier",L"LastPetNotice",std::to_wstring(NowSeconds()).c_str(),prefs.c_str());tray.uFlags=NIF_TIP;S tip=')
    native = replace_once(native, 'Update available{L"10.999"',
        '''Update pet{L"1.8",S(64,L'a'),true,true};
    check(NoticeDue(pet,false));
    WritePrivateProfileStringW(L"Notifier",L"LastNotified",Token(pet).c_str(),prefs.c_str());
    WritePrivateProfileStringW(L"Notifier",L"LastPetNotice",std::to_wstring(NowSeconds()).c_str(),prefs.c_str());
    check(!NoticeDue(pet,false));
    WritePrivateProfileStringW(L"Notifier",L"LastPetNotice",std::to_wstring(NowSeconds()-1200).c_str(),prefs.c_str());
    check(!NoticeDue(pet,false));
    WritePrivateProfileStringW(L"Notifier",L"LastPetNotice",std::to_wstring(NowSeconds()-1800).c_str(),prefs.c_str());
    check(NoticeDue(pet,false));
    Update available{L"10.999"''')
    bridge_native = Path("global-notifier")
    bridge_native.mkdir(exist_ok=True)
    (bridge_native / "Notifier.cpp").write_text(native, encoding="utf-8")

    project = root / "LealInfoPDV.csproj"
    tree = ET.parse(project)
    resources = ET.SubElement(tree.getroot(), "ItemGroup")
    for path in (public_key, fingerprint):
        shutil.copyfile(path, root / path.name)
        ET.SubElement(resources, "EmbeddedResource", Include=path.name, LogicalName=path.name)
    tree.write(project, encoding="utf-8", xml_declaration=True)
    print("Approved PET production SPKI SHA-256:", digest)

    sync = root / "CompanySync.cs"
    source = sync.read_text(encoding="utf-8-sig")
    adapter = """    internal static async Task<(string Email, string Serial)?> GetPetEnrollmentAsync()
    {
        await Gate.WaitAsync();
        try
        {
            var pending = Read();
            return MatchesActiveLicense(pending) && pending is not null
                ? (pending.Email, pending.Serial) : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            return null;
        }
        finally { Gate.Release(); }
    }

"""
    sync.write_text(replace_once(source, "    private static Pending? Read()",
                                 adapter + "    private static Pending? Read()"), encoding="utf-8")

    ui = (pilot / "PetQaUi.cs").read_text(encoding="utf-8-sig")
    ui = ui.replace("PetQaUi", "PetProductionUi").replace("GetPetQaBearerAsync", "GetPetProductionBearerAsync")
    ui = ui.replace("pet-dll-qa", "pet-updates").replace("PET QA", "PET").replace("PET de QA", "PET")
    ui = ui.replace("Worker de QA", "canal PET")
    ui = replace_once(ui, '    private const string CoreVersion = "10.469";', '    private static string CoreVersion => LealInfoPDV.UpdateManager.CurrentVersion;')
    ui = replace_once(ui, '    private const string Origin = "https://leal-pdv-pet-qa-007.lealinfopdvnovo.workers.dev";', "")
    ui = replace_once(ui, "        if (disposed || staged || !TryActivation(out var activationId)) return;",
        "        if (disposed || staged || installing || !TryActivation(out _)) return;")
    begin = ui.index("            using var request = new HttpRequestMessage(HttpMethod.Get")
    end = ui.index("            offeredEnvelope = envelope;", begin)
    ui = ui[:begin] + """            var offer = await LealInfoPDV.PetProductionOffers.QueryAsync(
                session, installedVersion, ReadPublic("pet-prod-public.pem"),
                ReadPublic("pet-prod-spki-sha256.txt").Trim(), CancellationToken.None);
            if (disposed || staged || installing) return;
            if (offer is null)
            {
                WriteOffer(null);
                CenterStatus = "Sem atualização disponível";
                return;
            }
            string envelope = offer.Envelope;
            var offered = offer.Manifest;
""" + ui[end:]
    ui = replace_once(ui, "using System.Threading.Tasks;", "using System.Threading;\nusing System.Threading.Tasks;")
    ui = replace_once(ui, '                if (loaded != "1.0") reportPending = loaded;', "                reportPending = loaded;")
    ui = replace_once(ui, '            await LealInfoPDV.PetTransactionalUpdate.BeginAsync(archive,manifest.Sha256,manifest.Version,"PET",ClientCode);',
        '''            if (!TryActivation(out var currentActivation) || currentActivation != activationId)
                throw new InvalidOperationException("A sessão PET mudou durante o download.");
            Verify(envelope,currentActivation);
            await LealInfoPDV.PetTransactionalUpdate.BeginAsync(archive,manifest.Sha256,manifest.Version,"PET",ClientCode);''')
    ui = ui.replace("var bearer = await LealInfoPDV.CompanySync.GetPetProductionBearerAsync();",
                    "var session = await LealInfoPDV.PetProductionSession.GetAsync();")
    ui = ui.replace("if (bearer is null)", "if (session is null)")
    ui = ui.replace('PostAsync("report",bearer,', 'PostAsync("report",session,')
    ui = ui.replace('PostAsync("download",bearer,', 'PostAsync("download",session,')
    ui = replace_once(ui, "PostAsync(string action, string bearer, object body)",
        "PostAsync(string action, LealInfoPDV.PetProductionSession.Session session, object body)")
    ui = replace_once(ui, "new AuthenticationHeaderValue(\"Bearer\",bearer)", "new AuthenticationHeaderValue(\"Bearer\",session.Bearer)")
    ui = replace_once(ui, "        using var request = new HttpRequestMessage(HttpMethod.Post,",
        "        if (!LealInfoPDV.PetProductionSession.IsCurrent(session)) throw new InvalidOperationException(\"Sessão PET expirada.\");\n"
        "        using var request = new HttpRequestMessage(HttpMethod.Post,")
    ui = replace_once(ui, "    private string? reportPending;", """    private string? reportPending;
    private DateTimeOffset retryReportAfter;""")
    ui = replace_once(ui, "            if (reportPending is not null)", "            if (reportPending is not null && DateTimeOffset.UtcNow >= retryReportAfter)")
    ui = replace_once(ui, "                if (report.IsSuccessStatusCode) reportPending = null;",
        """                if (ReceiptIsFinal(report.StatusCode))
                {
                    var completed = reportPending;
                    reportPending = null;
                    try { Directory.CreateDirectory(root); File.WriteAllText(receiptPath, completed); }
                    catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                    { System.Diagnostics.Trace.WriteLine("Recibo PET: " + error.GetType().Name); }
                }""")
    ui = replace_once(ui, '                using var report = await PostAsync("report",session,',
        '                retryReportAfter = DateTimeOffset.UtcNow.AddMinutes(10);\n                using var report = await PostAsync("report",session,')
    ui = replace_once(ui, "    internal Task CheckAsync()", """    internal static bool ReceiptIsFinal(System.Net.HttpStatusCode status) =>
        (int)status is >= 200 and < 300 || status == System.Net.HttpStatusCode.Conflict;

    internal Task CheckAsync()""")
    ui = replace_once(ui, '            if (reportPending is not null && DateTimeOffset.UtcNow >= retryReportAfter)', """            var receiptPath = Path.Combine(root, "receipt-" + session.ActivationId + ".txt");
            if (reportPending is not null && File.Exists(receiptPath))
            {
                try { if (File.ReadAllText(receiptPath) == reportPending) reportPending = null; }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                { System.Diagnostics.Trace.WriteLine("Recibo PET: " + error.GetType().Name); }
            }
            if (reportPending is not null && DateTimeOffset.UtcNow >= retryReportAfter)""")
    ui = replace_once(ui, "AddMinutes(2)", "AddMinutes(4)")
    ui = replace_once(ui, "            await CheckAsync();", "            if (pendingCheck is { IsCompleted: false }) await pendingCheck;")
    identity_start = ui.index("    private static bool TryActivation(")
    identity_end = ui.index("    private static PetManifest Verify(", identity_start)
    ui = ui[:identity_start] + """    private static bool TryActivation(out string id) =>
        LealInfoPDV.PetProductionSession.TryIdentity(out _, out id);

""" + ui[identity_end:]
    start = ui.index("    private static PetManifest Verify(")
    end = ui.index("    private async Task<HttpResponseMessage> PostAsync", start)
    ui = ui[:start] + """    private static PetManifest Verify(string envelope, string activationId) =>
        PetVerifier.Verify(envelope, ReadPublic("pet-prod-public.pem"), ClientCode, activationId);

    private static string ReadPublic(string resource)
    {
        using var stream = typeof(PetProductionUi).Assembly.GetManifestResourceStream(resource)
            ?? throw new MissingManifestResourceException();
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

""" + ui[end:]
    ui = replace_once(ui, 'Origin+"/qa/pet/"+ClientCode+"/"+action',
        'new Uri(LealInfoPDV.PetProductionRoute.ForClient(session.ClientCode), action)')
    before_install, install, after_install = ui.partition("    private async Task InstallAsync()")
    if not install:
        raise ValueError("PET install handler missing")
    after_install = replace_once(after_install, "catch (Exception e) when (e is IOException or HttpRequestException",
        "catch (Exception e) when (e is InvalidDataException or IOException or HttpRequestException")
    ui = before_install + install + after_install
    (root / "PetProductionUi.cs").write_text(ui, encoding="utf-8")
    shutil.copyfile(Path(__file__).with_name("PetProductionSession.cs"), root / "PetProductionSession.cs")

    main = root / "MainForm.cs"
    source = main.read_text(encoding="utf-8-sig")
    marker = "        licenseTimer.Start();"
    source = replace_once(source, marker, marker + """
        Shown += (_, _) =>
        {
            if (!typeof(MainForm).Assembly.GetManifestResourceNames().Contains("pet-prod-public.pem") ||
                !PetProductionSession.TryIdentity(out _, out _) ||
                string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion)) return;
            var pet = new global::LealInfo.PetQa.PetProductionUi(this);
            var poll = new System.Windows.Forms.Timer { Interval = 300000 };
            poll.Tick += async (_, _) =>
            {
                poll.Stop();
                try { await pet.CheckAsync(); }
                finally { if (!IsDisposed) poll.Start(); }
            };
            FormClosed += (_, _) => { poll.Dispose(); pet.Dispose(); };
            poll.Start();
            _ = pet.CheckAsync();
        };
""")
    main.write_text(source, encoding="utf-8")
