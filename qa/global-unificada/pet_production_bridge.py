"""Reuse the homologated native notice and PET transaction with the production trust boundary."""
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET


def configure(root, pilot, replace_once):
    public_key = Path("pet-prod-inputs/pet-prod-public.pem")
    fingerprint = Path("pet-prod-inputs/pet-prod-spki-sha256.txt")
    if public_key.exists() != fingerprint.exists():
        raise ValueError("Both protected workflow public outputs are required")
    enabled = public_key.is_file()

    host = root / "UpdateNotifierHost.cs"
    source = host.read_text(encoding="utf-8-sig")
    source = replace_once(source, "PetUpdatesEnabled=0", f"PetUpdatesEnabled={int(enabled)}")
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
    bridge_native = Path("global-notifier")
    bridge_native.mkdir(exist_ok=True)
    (bridge_native / "Notifier.cpp").write_text(native, encoding="utf-8")

    if enabled:
        # The release workflow supplies these two public-only files from the
        # approved key-generation run and verifies their provenance.
        digest = fingerprint.read_text(encoding="ascii").strip().lower()
        if not re.fullmatch("[a-f0-9]{64}", digest):
            raise ValueError("Invalid production PET SPKI fingerprint")
        project = root / "LealInfoPDV.csproj"
        tree = ET.parse(project)
        resources = ET.SubElement(tree.getroot(), "ItemGroup")
        for path in (public_key, fingerprint):
            shutil.copyfile(path, root / path.name)
            ET.SubElement(resources, "EmbeddedResource", Include=path.name, LogicalName=path.name)
        tree.write(project, encoding="utf-8", xml_declaration=True)

    sync = root / "CompanySync.cs"
    source = sync.read_text(encoding="utf-8-sig")
    pilot_setup = (pilot / "prepare.py").read_text(encoding="utf-8-sig")
    _, start, rest = pilot_setup.partition("    internal static async Task<string?> GetPetQaBearerAsync()")
    method, end, _ = rest.partition("''' + marker)")
    if not start or not end:
        raise ValueError("Pilot session adapter boundaries missing")
    adapter = (start + method).replace("GetPetQaBearerAsync", "GetPetProductionBearerAsync")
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
                bearer, installedVersion, ReadPublic("pet-prod-public.pem"),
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
    ui = replace_once(ui, "            var loaded = LealInfoPDV.PetRuntime.CurrentVersion;",
        "            WriteOffer(null);\n            var loaded = LealInfoPDV.PetRuntime.CurrentVersion;")
    ui = replace_once(ui, '                if (loaded != "1.0") reportPending = loaded;', "                reportPending = loaded;")
    ui = replace_once(ui, '            await LealInfoPDV.PetTransactionalUpdate.BeginAsync(archive,manifest.Sha256,manifest.Version,"PET",ClientCode);',
        '''            if (!TryActivation(out var currentActivation) || currentActivation != activationId)
                throw new InvalidOperationException("A sessão PET mudou durante o download.");
            Verify(envelope,currentActivation);
            await LealInfoPDV.PetTransactionalUpdate.BeginAsync(archive,manifest.Sha256,manifest.Version,"PET",ClientCode);''')
    ui = replace_once(ui, '                ActivationBinding:"email-serial-v1", DistributionProfile:"universal-v1" } terms ||',
        '''                ActivationBinding:"email-serial-v1", DistributionProfile:"universal-v1" } terms ||
            !InstallationLicense.IsActivated(terms) || terms.ExpiresUtc <= DateTimeOffset.UtcNow ||''')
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
        'new Uri(LealInfoPDV.PetProductionRoute.ForClient(ClientCode), action)')
    (root / "PetProductionUi.cs").write_text(ui, encoding="utf-8")

    main = root / "MainForm.cs"
    source = main.read_text(encoding="utf-8-sig")
    marker = "        licenseTimer.Start();"
    source = replace_once(source, marker, marker + """
        Shown += (_, _) =>
        {
            if (!typeof(MainForm).Assembly.GetManifestResourceNames().Contains("pet-prod-public.pem") ||
                Licensing.InstallationLicense.Current?.ActivationBinding != "email-serial-v1" ||
                string.IsNullOrWhiteSpace(PetRuntime.CurrentVersion)) return;
            var pet = new global::LealInfo.PetQa.PetProductionUi(this);
            var poll = new System.Windows.Forms.Timer { Interval = 30000 };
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
