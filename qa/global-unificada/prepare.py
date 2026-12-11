"""Prepare source only, using the published Loja composition and tested R5/PET pieces."""
from hashlib import sha256
from pet_production_bridge import configure as configure_production_bridge
from pet_first_production import configure as configure_first_production
from pathlib import Path
from next_round import configure as configure_next_round
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = Path("candidate")
FIXES = Path("fixes")
R5 = Path("r5-source/qa/hotmart-phase2a/r5/prepare.py")
PILOT = Path("pilot/qa/hotmart-phase2b/dll-pilot")
CHECKOUTS = {
    "controller": "418f661d072658c82fde1876a5e90c9b4b04435b",
    "candidate": "98915ae5a9eb02825d77f74bb179e0ce27d65bd9",
    "recipe": "78c0d348d210f9c9b2672746e09bcddbf4ba4474",
    "backup-recipe": "e00766afb701c3c4f9a0f269d5e5ad53daf8c006",
    "fixes": "6b350f12bfc564e69c0fcb84157a43f0f1337725",
    "r5-source": "bf71477b4e3f2a37d08c4c568f0f24ea381d983c",
    "fade-source": "2b2e9e85b7eaa92750f3efe8f2ff5c7947b05e80",
    "pilot": "1ffff749d0dd5b3322acc2137962d3b3d61bbe56",
}


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Unexpected baseline near {old!r}")
    return source.replace(old, new, 1)


def configure_worker():
    project = ET.parse(ROOT / "LealInfoPDV.csproj")
    resources = [element for element in project.iter("EmbeddedResource")
                 if element.get("LogicalName") == "PetTransactionalUpdateWorker"]
    if len(resources) != 1 or resources[0].get("Include") != "PetTransactionalUpdate.ps1":
        raise ValueError("Unexpected PET worker resource")
    worker = ROOT / resources[0].get("Include")
    source = worker.read_text(encoding="utf-8-sig")
    source = replace_once(source,
        " if($Identity -notin @('001','002','003')){throw 'Inactive or unregistered client: update refused'}",
        " if($Identity -cnotmatch '^[0-9]{3,9}$'){throw 'Invalid PET client identity'}")
    source = replace_once(source, "  if($m.Identity -ne $Identity -or", """  # Older signed PETs use Identity as the package target.
  $targetClientCode=if($m.PSObject.Properties['TargetClientCode']){$m.TargetClientCode}else{$m.Identity}
  if($targetClientCode -isnot [string] -or $targetClientCode -cne $Identity){throw 'PET target client mismatch'}
  if($m.Identity -ne $Identity -or""")
    assert "'001','002','003'" not in source
    worker.write_text(source, encoding="utf-8")
    print("PET worker SHA-256:", sha256(worker.read_bytes()).hexdigest())


def configure_company_sync():
    source = R5.read_text(encoding="utf-8-sig")
    source, setup_marker, _ = source.partition("# Keep the R4 product identity and paths.")
    if not setup_marker:
        raise ValueError("R5 setup boundary missing")
    source = replace_once(source,
        'patch("LealInfoPDV.csproj", "<FileVersion>10.469.0.9</FileVersion>",\n'
        '      f"<FileVersion>{version}</FileVersion>")\n', "")
    exec(compile(source, str(R5), "exec"), {"__file__": str(R5.resolve())})


def configure_toolbar():
    source = (PILOT / "prepare.py").read_text(encoding="utf-8-sig")
    _, start, rest = source.partition('marker = "        bar.BringToFront();"')
    hooks, end, _ = rest.partition('setup = Path(')
    if not start or not end:
        raise ValueError("Pilot toolbar boundaries missing")
    main = ROOT / "MainForm.cs"

    def replace(path, old, new):
        source = path.read_text(encoding="utf-8-sig")
        path.write_text(replace_once(source, old, new), encoding="utf-8")

    exec(compile(start + hooks, "pilot-toolbar-hooks", "exec"), {"main": main, "replace": replace})
    (ROOT / "PetToolbar.cs").write_bytes((PILOT / "PetToolbar.cs").read_bytes())


def configure_signed_distribution_profile():
    original = FIXES / "qa/universal-stage3/universal/prepare.py"
    source = original.read_text(encoding="utf-8-sig")
    _, start, rest = source.partition("p=root/'Network/NetworkLicense.cs';")
    section, end, _ = rest.partition("p=root/'PetFirstProvisioning.cs';")
    if not start or not end:
        raise ValueError("Signed distribution profile parser boundaries missing")
    # Retain the wire value for already issued Hotmart licences. The GLOBAL
    # shares the profile contract without taking the Universal product paths.
    section = replace_once(section, "UniversalDistribution.Profile", '"universal-v1"')
    exec(compile(start + section, str(original), "exec"), {"root": ROOT})


def configure_plan_presentation():
    release = FIXES / "qa/universal-release/prepare.py"
    source = release.read_text(encoding="utf-8-sig")
    _, rules, remainder = source.partition("# Enforce the edition at both module entry points in the universal payload.")
    rules_source, end_rules, _ = remainder.partition("# Show a non-blocking reminder until a company logo is saved.")
    _, home, remainder = source.partition("# Apply the Standard presentation only to the Universal test payload.")
    home_source, end_home, _ = remainder.partition("# Check the installed Standard upgrade dialog before the mouse enters either button.")
    if not all((rules, end_rules, home, end_home)):
        raise ValueError("Universal plan presentation boundaries missing")

    rules_source = replace_once(rules_source, '== "standard")\\n', '== "standard" && UsesHotmartPresentation)\\n')
    namespace = {"root": ROOT, "main_form": ROOT / "MainForm.cs", "program": ROOT / "Program.cs"}
    exec(compile(rules_source, str(release), "exec"), namespace)
    namespace["main_form"].write_text(namespace["source"], encoding="utf-8")
    # Preserve custom home screens for existing client profiles. Reuse the tested
    # Standard Home, pílula and Plus dialog for eligible Hotmart licences.
    home_source = replace_once(home_source,
        'private static bool IsStandard => Licensing.InstallationLicense.Current?.Plan == \\"standard\\";',
        'private static bool UsesHotmartPresentation => Licensing.InstallationLicense.Current is { Active: true, ActivationBinding: \\"email-serial-v1\\", DistributionProfile: \\"universal-v1\\" };\\n    private static bool IsStandard => UsesHotmartPresentation && Licensing.InstallationLicense.Current?.Plan == \\"standard\\";')
    original_dialog = '            MessageBox.Show(this, \\"Este recurso está disponível a partir do plano Plus.\\",'
    # The gate changes only the enclosing if; the original dialog anchor is unchanged.
    assert original_dialog in home_source
    exec(compile(home_source, str(release), "exec"), namespace)

    program = ROOT / "Program.cs"
    startup = program.read_text(encoding="utf-8-sig")
    startup = replace_once(startup,
        "using(var opening = new Licensing.BrandSplashForm()) opening.ShowDialog();\n"
        "                        using var standardLogin = new LoginForm();loginResult = standardLogin.ShowDialog();",
        """loginResult = Licensing.StandardLoginTransition.Show((prepareLogin, loginReady) =>
                            Licensing.InstallationLicense.Current is
                                { Active: true, ActivationBinding: "email-serial-v1", DistributionProfile: "universal-v1" }
                                ? new Licensing.HotmartBrandSplashForm(prepareLogin, loginReady)
                                : new Licensing.BrandSplashForm(prepareLogin, loginReady),
                            static () => new LoginForm());""")
    program.write_text(startup, encoding="utf-8")

    def add_handoff(splash, entrance_end, hold_end, clock, opacity):
        # Start the existing login animation behind the fully opaque splash.
        # If loading runs late, keep that same frame until the login can cover it.
        constructor = "internal BrandSplashForm(Action? prepareLogin = null, Func<bool>? loginReady = null)"
        splash = replace_once(splash, "internal BrandSplashForm()", constructor)
        splash = replace_once(splash, constructor, "private double handoffDelay;\n    " + constructor)
        gate = f"""if (ms >= {entrance_end} && prepareLogin is {{ }} prepare)
            {{
                prepareLogin = null;
                Opacity = 1;
                Refresh();
                prepare();
                ms = elapsed.Elapsed.TotalMilliseconds;
            }}
            if (ms >= {hold_end} && loginReady is {{ }} ready)
            {{
                if (!ready()) {{ handoffDelay = ms - {hold_end}; return; }}
                loginReady = null;
            }}
            ms -= handoffDelay;
            """
        return replace_once(splash, clock + opacity, clock + gate + opacity)

    brand = ROOT / "Licensing/BrandSplashForm.cs"
    brand.write_text(add_handoff(brand.read_text(encoding="utf-8-sig"), 450, 1100,
        "double ms=elapsed.Elapsed.TotalMilliseconds;", "Opacity=ms<450?"), encoding="utf-8")
    fade = Path("fade-source/qa/hotmart-phase2a/r5-fade/BrandSplashForm.cs").read_text(encoding="utf-8-sig")
    fade = add_handoff(fade, 700, 3300,
        "double ms = elapsed.Elapsed.TotalMilliseconds;\n            ", "Opacity = ms < 700")
    (ROOT / "Licensing/HotmartBrandSplashForm.cs").write_text(
        fade.replace("BrandSplashForm", "HotmartBrandSplashForm"), encoding="utf-8")
    transition = Path(__file__).with_name("StandardLoginTransition.cs")
    (ROOT / "Licensing" / transition.name).write_bytes(transition.read_bytes())


def configure_pet_notifier_route():
    host = ROOT / "UpdateNotifierHost.cs"
    source = host.read_text(encoding="utf-8-sig")
    source = replace_once(source, r"Route={UpdateManager.NotifierRoute}\r\nApplication=",
        r"Route={UpdateManager.NotifierRoute}\r\nPetFeed={PetProductionRoute.ForClient(identity)}\r\nPetUpdatesEnabled=0\r\nApplication=")
    host.write_text(source, encoding="utf-8")
    (ROOT / "PetProductionRoute.cs").write_text("""namespace LealInfoPDV;

internal static class PetProductionRoute
{
    private const string Origin = "https://leal-pdv-pet-prod.lealinfopdvnovo.workers.dev/";

    internal static Uri ForClient(string code)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(code, @"\\A[0-9]{3,9}\\z"))
            throw new ArgumentException("Código PET inválido.", nameof(code));
        return new Uri(Origin + "clients/" + code + "/pet/version.json");
    }
}
""", encoding="utf-8")


def configure_client_policy():
    updater = ROOT / "IndependentUpdater.cs"
    source = updater.read_text(encoding="utf-8-sig")
    start = source.index("public sealed class ClientPolicy\n{")
    end = source.index("\npublic static class IndependentUpdater", start)
    policy = r'''public sealed class ClientPolicy
{
    public static ClientPolicy Default { get; } = new(new Dictionary<string, bool> { ["004"] = false });
    private readonly HashSet<string> blocked;

    public ClientPolicy(IReadOnlyDictionary<string, bool> values) =>
        blocked = new HashSet<string>(values.Where(entry => !entry.Value).Select(entry => entry.Key),
            StringComparer.Ordinal);

    public bool IsActive(string identity)
    {
        if (string.IsNullOrEmpty(identity) || !Regex.IsMatch(identity, @"\A[0-9]{3,9}\z") || blocked.Contains(identity))
            return false;

        var license = global::LealInfoPDV.Licensing.InstallationLicense.Current;
        return license is { Active: true }
            && string.Equals(license.ClientCode, identity, StringComparison.Ordinal)
            && (license.ExpiresUtc is null || license.ExpiresUtc > DateTimeOffset.UtcNow);
    }

    public void AssertActive(string identity)
    {
        if (!IsActive(identity))
            throw new InvalidDataException("Cliente inativo ou não cadastrado: atualização/migração bloqueada.");
    }

    public ClientPolicy WithActivity(string identity, bool active)
    {
        if (string.IsNullOrEmpty(identity) || !Regex.IsMatch(identity, @"\A[0-9]{3,9}\z"))
            throw new InvalidDataException("Código de cliente inválido.");
        var next = blocked.ToDictionary(code => code, _ => false, StringComparer.Ordinal);
        if (active) next.Remove(identity);
        else next[identity] = false;
        return new ClientPolicy(next);
    }
}
'''
    updater.write_text(source[:start] + policy + source[end:], encoding="utf-8")


def main():
    for directory, expected in CHECKOUTS.items():
        actual = subprocess.check_output(["git", "-C", directory, "rev-parse", "HEAD"], text=True).strip()
        if actual != expected:
            raise ValueError(f"{directory}: expected {expected}, got {actual}")
        if subprocess.check_output(["git", "-C", directory, "status", "--porcelain"], text=True).strip():
            raise ValueError(f"{directory}: use a clean disposable checkout")

    # This tested recipe invokes the exact Loja publication controller first,
    # then layers the email/serial and first-access changes on that composition.
    subprocess.run([sys.executable, str(FIXES / "qa/email-license/prepare_email.py")], check=True)
    if 'CurrentVersion="10.469"' not in (ROOT / "UpdateManager.cs").read_text(encoding="utf-8-sig"):
        raise ValueError("Loja 10.469 composition was not reconstructed")
    configure_signed_distribution_profile()
    configure_company_sync()
    configure_worker()
    configure_client_policy()
    configure_toolbar()
    configure_plan_presentation()
    configure_pet_notifier_route()
    (ROOT / "PetVerifier.cs").write_bytes((PILOT / "PetVerifier.cs").read_bytes())
    offers = Path(__file__).with_name("PetProductionOffers.cs")
    (ROOT / offers.name).write_bytes(offers.read_bytes())
    configure_production_bridge(ROOT, PILOT, replace_once)
    configure_first_production(ROOT, FIXES, replace_once)
    configure_next_round(ROOT, replace_once)
    update_manager = ROOT / "UpdateManager.cs"
    update_manager.write_text(replace_once(update_manager.read_text(encoding="utf-8-sig"),
        'CurrentVersion="10.469"', 'CurrentVersion="10.470"'), encoding="utf-8")
    project = ROOT / "LealInfoPDV.csproj"
    tree = ET.parse(project)
    for name, value in (("Version", "10.470.0"), ("AssemblyVersion", "10.470.0.0"), ("FileVersion", "10.470.0.0")):
        elements = list(tree.iter(name))
        if len(elements) != 1:
            raise ValueError(f"Unexpected project version field: {name}")
        elements[0].text = value
    tree.write(project, encoding="utf-8", xml_declaration=True)
    if any((ROOT / filename).exists() for filename in ("QaIsolation.cs", "PetQaUi.cs", "PetQaPublic.pem")):
        raise ValueError("Unexpected QA-only source in the common composition")


if __name__ == "__main__":
    main()
