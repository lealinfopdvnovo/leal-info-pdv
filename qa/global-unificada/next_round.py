"""Compose the licence refresh and the original AJUDA coach into the GLOBAL."""
import ast
from hashlib import sha256
from pathlib import Path


def apply_angra_help_timing(coach, recipe, replace_once):
    # Angra 005 QA37 PET 1.22 patches the approved 1.12 DLL without changing the coach.
    # Read only the original replacement tables: the recipe also unpacks QA artifacts.
    if sha256(coach.encode()).hexdigest() != "0388f399703c15e481b642244101392303947f0df0cfe1677b898c8a3866bccb":
        raise ValueError("Unexpected Angra 1.10 coach source")
    tables = {}
    for statement in ast.parse(recipe.read_text(encoding="utf-8-sig")).body:
        if isinstance(statement, ast.Assign) and len(statement.targets) == 1:
            target = statement.targets[0]
            if isinstance(target, ast.Name) and target.id in ("changes", "changes2"):
                tables[target.id] = ast.literal_eval(statement.value)
    for old, new in tables["changes"]:
        coach = replace_once(coach, old, new)
    if sha256(coach.encode()).hexdigest() != "3aa81ef950bd1d4b57be02209ca817044b793e1335d944117c2a6aceb1db5858":
        raise ValueError("Unexpected Angra 1.11 timing")
    for old, new in tables["changes2"]:
        coach = replace_once(coach, old, new)
    if sha256(coach.encode()).hexdigest() != "17274316a337d857b349c1ce816eef87459ce6644542089cd929f6e7188ebf86":
        raise ValueError("Unexpected Angra 1.12 timing")
    return coach


def configure(root, replace_once):
    here = Path(__file__).resolve().parent
    network = root / "Network/NetworkLicense.cs"
    source = network.read_text(encoding="utf-8-sig")
    adapter = """    internal async Task RefreshEmailRevisionAsync(System.Net.Http.HttpClient client)
    {
        string email, fingerprint;
        lock (gate)
        {
            email = state.ActivationEmail;
            fingerprint = state.ActivationFingerprint;
            if (email.Length == 0 || fingerprint.Length == 0) return;
        }

        var signed = await Licensing.EmailSerialActivation.LookupWithClientAsync(email, fingerprint, client,
            verificationKey: publicKey);
        lock (gate)
        {
            if (state.ActivationEmail != email || state.ActivationFingerprint != fingerprint) return;
            var current = TermsUnsafe();
            var terms = Licensing.EmailSerialActivation.Validate(signed, email, fingerprint, publicKey);
            if (terms.Revision <= current.Revision || terms.ClientCode != current.ClientCode) return;
            var previous = state.SignedLicense;
            try { Import(signed); }
            catch { state.SignedLicense = previous; throw; }
        }
    }

"""
    network.write_text(replace_once(source, "    public void Import(string text)", adapter + "    public void Import(string text)"), encoding="utf-8")

    coach = (here.parent / "angra-help-premium/Coach.cs").read_text(encoding="utf-8-sig")
    coach = apply_angra_help_timing(coach, here.parent / "angra-help-reading/prepare.py", replace_once)
    coach = replace_once(coach, "namespace AngraHelpPremium;\npublic static class Coach", "namespace LealInfoPDV;\ninternal static class GlobalHelpCoach")
    start = coach.index(" static bool Allowed()")
    end = coach.index(" public static string Evidence(", start)
    coach = coach[:start] + """ internal static void Attach(MainForm main){
  // Existing QA PETs can still own the overlay when their own isolation gate is active.
  try {
   if (AppDomain.CurrentDomain.GetAssemblies().Any(assembly =>
       assembly.GetType("AngraHelpPremium.Coach", throwOnError: false) is { } type &&
       type.GetMethod("Allowed", BindingFlags.Static | BindingFlags.NonPublic) is { } allowed &&
       allowed.Invoke(null, null) is true)) return;
  } catch(Exception error) when(error is TypeLoadException or TargetInvocationException) {
   Trace.WriteLine("AJUDA: " + error.GetType().Name);
  }
  if (!main.IsDisposed) Sessions.GetValue(main, owner => new Session(owner));
 }
""" + coach[end:]
    coach = replace_once(coach, " static bool installed;\n", "")
    coach = replace_once(coach, 'Identity="005",Version="1.12",', "")
    (root / "GlobalHelpCoach.cs").write_text(coach, encoding="utf-8")

    main = root / "MainForm.cs"
    source = main.read_text(encoding="utf-8-sig")
    old = '                if(old!=Licensing.InstallationLicense.Current)throw new InvalidOperationException("A licença foi alterada. Abra novamente o PDV para aplicar a edição.");'
    source = replace_once(source, old, """                var updated = Licensing.InstallationLicense.Current;
                if (old != updated)
                {
                    if (old is { ActivationBinding: "email-serial-v1" } &&
                        updated is { ActivationBinding: "email-serial-v1" } &&
                        old.ServerSerial == updated.ServerSerial && old.ClientCode == updated.ClientCode &&
                        updated.Revision > old.Revision)
                    {
                        if (old.Plan != updated.Plan)
                            MessageBox.Show(this, "O novo plano já foi salvo. Quando terminar o atendimento, reabra o PDV para atualizar o menu.",
                                "Licença do PDV", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    else throw new InvalidOperationException("A licença foi alterada. Abra novamente o PDV para aplicar a edição.");
                }""")
    anchor = "        licenseTimer.Start();"
    source = replace_once(source, anchor, anchor + """
        Shown += (_, _) =>
        {
            GlobalHelpCoach.Attach(this);
            if (Licensing.InstallationLicense.Current?.ActivationBinding != "email-serial-v1" ||
                Network.NetworkConfiguration.Current.Mode == "terminal") return;
            var revisions = new System.Windows.Forms.Timer { Interval = 600000 };
            FormClosed += (_, _) => revisions.Dispose();
            revisions.Tick += async (_, _) =>
            {
                revisions.Stop();
                try { await PollEmailLicenseRevisionAsync(); }
                finally { if (!IsDisposed) revisions.Start(); }
            };
            revisions.Start();
            _ = PollEmailLicenseRevisionAsync();
        };
""")
    # Separate the network operation from the WinForms lifetime and the PET poll.
    end = source.rindex("}")
    main.write_text(source[:end] + """
    private static readonly System.Net.Http.HttpClient LicenseRevisionClient = new()
    {
        Timeout = TimeSpan.FromSeconds(20)
    };

    private static async Task PollEmailLicenseRevisionAsync()
    {
        try
        {
            if (Licensing.InstallationLicense.Store is { } store)
                await store.RefreshEmailRevisionAsync(LicenseRevisionClient);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or InvalidOperationException
            or System.Net.Http.HttpRequestException or OperationCanceledException or System.Text.Json.JsonException
            or System.Security.Cryptography.CryptographicException or FormatException or KeyNotFoundException)
        {
            System.Diagnostics.Trace.WriteLine("Revisão de licença: " + error.GetType().Name);
        }
    }
""" + source[end:], encoding="utf-8")

    sync = root / "CompanySync.cs"
    source = sync.read_text(encoding="utf-8-sig")
    source = replace_once(source, '    internal static async Task RetryAsync()', """    private static DateTimeOffset retryNetworkAfter;

    internal static async Task RetryAsync()""")
    source = replace_once(source, '            if (!MatchesActiveLicense(pending)) return;', """            if (!MatchesActiveLicense(pending) ||
                (pending!.Token != null && (pending.CompanyName == null || pending.CompanyName == pending.DeliveredName)) ||
                DateTimeOffset.UtcNow < retryNetworkAfter) return;
            retryNetworkAfter = DateTimeOffset.UtcNow.AddMinutes(10);""")
    sync.write_text(source, encoding="utf-8")
