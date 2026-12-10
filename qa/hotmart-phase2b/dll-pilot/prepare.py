"""Add the 007 PET client to the separately installed R5 QA build."""
from pathlib import Path
from shutil import copyfile
from hashlib import sha256
import xml.etree.ElementTree as ET

root = Path("candidate")
here = Path(__file__).resolve().parent

def replace(path, old, new):
    text = path.read_text(encoding="utf-8-sig")
    if text.count(old) != 1:
        raise SystemExit(f"Unexpected R5 baseline: {path}: {old}")
    path.write_text(text.replace(old,new),encoding="utf-8")

replace(root / "LealInfoPDV.csproj","<FileVersion>10.469.0.11</FileVersion>",
        "<FileVersion>10.469.0.19</FileVersion>")
replace(root / "LealInfoPDV.csproj","</Project>",
        '  <ItemGroup><EmbeddedResource Include="PetQaPublic.pem" LogicalName="PetQa.PublicKey" /></ItemGroup>\n</Project>')
for name in ["PetToolbar.cs","PetVerifier.cs","PetQaUi.cs"]:
    copyfile(here / name,root / name)
copyfile(here.parent / "pet-qa-007-public.pem",root / "PetQaPublic.pem")

for path in root.rglob("*.cs"):
    text = path.read_text(encoding="utf-8-sig")
    isolated = text.replace('"LealInfoPDV-Universal"', '"LealInfoPDV-PetDllQA"')
    if isolated != text:
        path.write_text(isolated,encoding="utf-8")

# Patch only the worker that this QA candidate embeds.
resources = [item for item in ET.parse(root / "LealInfoPDV.csproj").iter("EmbeddedResource")
             if item.get("LogicalName") == "PetTransactionalUpdateWorker"]
assert len(resources) == 1 and resources[0].get("Include") == "PetTransactionalUpdate.ps1"
worker = root / resources[0].get("Include")
replace(worker, " if($Identity -notin @('001','002','003')){throw 'Inactive or unregistered client: update refused'}",
        " if($Identity -cnotmatch '^[0-9]{3,9}$'){throw 'Invalid PET client identity'}")
replace(worker, "  if($m.Identity -ne $Identity -or", """  # Older signed PETs use Identity as the package target.
  $targetClientCode=if($m.PSObject.Properties['TargetClientCode']){$m.TargetClientCode}else{$m.Identity}
  if($targetClientCode -isnot [string] -or $targetClientCode -cne $Identity){throw 'PET target client mismatch'}
  if($m.Identity -ne $Identity -or""")
worker_bytes = worker.read_bytes()
assert b"'001','002','003'" not in worker_bytes
# The elevated bootstrap computes its validation hash from these embedded bytes at runtime.
Path("release-evidence/pet-worker-sha256.txt").write_text(sha256(worker_bytes).hexdigest() + "\n", encoding="ascii")

sync = root / "CompanySync.cs"
marker = "    private static Pending? Read()"
replace(sync,marker,'''    internal static async Task<string?> GetPetQaBearerAsync()
    {
        await Gate.WaitAsync();
        try
        {
            var pending = Read();
            return MatchesActiveLicense(pending) && pending is { Token: not null }
                ? pending.ClientCode + "." + pending.Token : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.Cryptography.CryptographicException)
        {
            return null;
        }
        finally { Gate.Release(); }
    }

''' + marker)
main = root / "MainForm.cs"
marker = "        licenseTimer.Start();"
replace(main,marker,marker+'''
        Shown += (_, _) =>
        {
            if (Licensing.InstallationLicense.Current?.ActivationBinding != "email-serial-v1") return;
            var petQa = new global::LealInfo.PetQa.PetQaUi(this);
            var petPoll = new System.Windows.Forms.Timer { Interval = 30000 };
            petPoll.Tick += async (_, _) =>
            {
                petPoll.Stop();
                try { await petQa.CheckAsync(); }
                finally { if (!IsDisposed) petPoll.Start(); }
            };
            FormClosed += (_, _) => { petPoll.Dispose(); petQa.Dispose(); };
            petPoll.Start();
        };
''')

# Attach only the signed 007 QA instance to the PET card of the existing center.
center = root / "ComponentUpdateCenter.cs"
marker = "  ComponentUpdateForm? view=null;"
replace(center,marker,'''  var petQa = global::LealInfo.PetQa.PetQaUi.Current;
  if (petQa is not null) await petQa.CheckAsync();
''' + marker)
marker = "  }))\n  {view.ShowDialog(owner);}"
replace(center,marker,"  },petQa))\n  {view.ShowDialog(owner);}")

update_form = root / "ComponentUpdateForm.cs"
marker = "    public ComponentUpdateForm(Installed installed, Selection selection, Func<Release,Task> apply)"
replace(update_form,marker,marker+'''
        : this(installed,selection,apply,null) { }

    internal ComponentUpdateForm(Installed installed, Selection selection, Func<Release,Task> apply,
        global::LealInfo.PetQa.PetQaUi? petQa)
'''.rstrip())
marker = "            panel.Controls.Add(button);"
replace(update_form,marker,marker+r'''
            if (kind == ComponentKind.PET && petQa is not null)
            {
                void RefreshPet()
                {
                    info.Text = name + "\\nInstalado: " + petQa.InstalledVersion + "\\n" + petQa.CenterStatus;
                    button.Enabled = petQa.AvailableVersion is not null;
                }
                RefreshPet();
                button.Click += async (_, _) =>
                {
                    if (applying || petQa.AvailableVersion is null) return;
                    applying = true;
                    button.Enabled = false;
                    Hide();
                    try { await petQa.InstallFromCenterAsync(); }
                    finally { applying = false; if (!IsDisposed) { Show(); RefreshPet(); } }
                };
                return;
            }
''')

marker = "        bar.BringToFront();"
replace(main,marker,marker+"\n        BindPetToolbar(bar);")
marker = "        parent.Controls.Add(card);"
replace(main,marker,marker+"\n        TrackPetToolbarItem(parent,card,text,iconFile,action,imageFactory,customTop,customBottom);")
marker = "        bar.ControlAdded += (_, _) => ResizeShortcutBar();"
replace(main,marker,marker+"\n        bar.ControlRemoved += (_, _) => ResizeShortcutBar();")

setup = Path("fixes/qa/universal-release/setup.iss")
text = setup.read_text(encoding="utf-8-sig")
text = text.replace("AppId=LEAL_INFO_PDV_UNIVERSAL","AppId=LEAL_INFO_PDV_PET_DLL_QA")
text = text.replace("LEAL INFO PDV UNIVERSAL","LEAL INFO PDV PET DLL QA")
text = text.replace("AppVersion=10.469.0.11","AppVersion=10.469.0.19")
text = text.replace("Leal_Info_PDV_Setup_Universal_R5","Leal_Info_PDV_PET_DLL_QA_10.469.0.19")
setup.write_text(text,encoding="utf-8-sig")

# The Win32 notifier in this QA package uses only the locally verified PET offer.
host = root / "UpdateNotifierHost.cs"
marker = 'Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LealInfoPDV", "Notificador"'
replace(host,marker,'Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LealInfoPDV-PetDllQA", "Notificador"')
replace(host,'var key = "LealInfoPDV.Notificador."','var key = "LealInfoPDV.Notificador.PET.DLL.QA."')
replace(host,'Route={UpdateManager.NotifierRoute}','Route=PET_QA')
replace(host,'    internal static async Task EnsureStartedAsync()\n    {','''    internal static async Task EnsureStartedAsync()
    {
        if (!Path.GetFileName(Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory))
            .Equals("LEAL INFO PDV PET DLL QA", StringComparison.OrdinalIgnoreCase)) return;''')

replace(host,'            RegisterStartup(install);','''            var legacyKey = install.StartupKey.Replace("PET.DLL.QA.", "", StringComparison.Ordinal);
            using (var startup = Registry.CurrentUser.OpenSubKey(RunPath, writable: true))
            {
                var previousFolder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "LealInfoPDV", "Notificador", legacyKey);
                var previousConfig = Path.Combine(previousFolder, "agent.ini");
                if (startup?.GetValue(legacyKey) is string command &&
                    command.StartsWith("\\\"" + previousFolder + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) &&
                    command.EndsWith(" --config \\\"" + previousConfig + "\\\"", StringComparison.OrdinalIgnoreCase))
                {
                    startup.DeleteValue(legacyKey, false);
                    var oldWindow = FindWindow("LealInfoPDV.UpdateNotifier.v1", legacyKey);
                    if (oldWindow != IntPtr.Zero) PostMessage(oldWindow, 0x0010, IntPtr.Zero, IntPtr.Zero);
                }
            }
            RegisterStartup(install);''')

# Keep the previous QA PET slot when updating the existing pilot installation.
text = setup.read_text(encoding='utf-8-sig')
marker = 'Flags: recursesubdirs createallsubdirs ignoreversion'
assert text.count(marker)==1
text = text.replace(marker, 'Excludes: "Extensions\\PET\\*"; ' + marker + '\n' +
    'Source: "..\\..\\..\\release-payload\\Extensions\\PET\\*"; DestDir: "{app}\\Extensions\\PET"; Flags: onlyifdoesntexist')
marker = " or DirExists(AddBackslash(Dir)+'Extensions\\PET') or FileExists(AddBackslash(Dir)+'Extensions\\PET')"
assert text.count(marker)==1
text = text.replace(marker, '')
marker = ' if FileExists(Dir) then Exit;'
assert text.count(marker)==1
text = text.replace(marker,marker+"\n if CompareText(Dir,ExpandConstant('{autopf}\\LEAL INFO PDV PET DLL QA'))<>0 then Exit;")
setup.write_text(text,encoding='utf-8-sig')
