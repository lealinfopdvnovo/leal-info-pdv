"""Add the 007 PET client to the separately installed R5 QA build."""
from pathlib import Path
from shutil import copyfile

root = Path("candidate")
here = Path(__file__).resolve().parent

def replace(path, old, new):
    text = path.read_text(encoding="utf-8-sig")
    if text.count(old) != 1:
        raise SystemExit(f"Unexpected R5 baseline: {path}: {old}")
    path.write_text(text.replace(old,new),encoding="utf-8")

replace(root / "LealInfoPDV.csproj","<FileVersion>10.469.0.11</FileVersion>",
        "<FileVersion>10.469.0.17</FileVersion>")
replace(root / "LealInfoPDV.csproj","</Project>",
        '  <ItemGroup><EmbeddedResource Include="PetQaPublic.pem" LogicalName="PetQa.PublicKey" /></ItemGroup>\n</Project>')
for name in ["PetToolbar.cs","PetVerifier.cs","PetQaUi.cs"]:
    copyfile(here / "windows" / name,root / name)
copyfile(here.parent / "pet-qa-007-public.pem",root / "PetQaPublic.pem")

for path in root.rglob("*.cs"):
    text = path.read_text(encoding="utf-8-sig")
    isolated = text.replace('"LealInfoPDV-Universal"', '"LealInfoPDV-PetDllQA"')
    if isolated != text:
        path.write_text(isolated,encoding="utf-8")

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
  if (petQa is not null) await petQa.CheckAsync(showNotice:false);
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
replace(update_form,marker,marker+'''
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
replace(main,marker,marker+"\\n        BindPetToolbar(bar);")
marker = "        parent.Controls.Add(card);"
replace(main,marker,marker+"\\n        TrackPetToolbarItem(parent,card,text,iconFile,action,imageFactory,customTop,customBottom);")
marker = "        bar.ControlAdded += (_, _) => ResizeShortcutBar();"
replace(main,marker,marker+"\\n        bar.ControlRemoved += (_, _) => ResizeShortcutBar();")

setup = Path("fixes/qa/universal-release/setup.iss")
text = setup.read_text(encoding="utf-8-sig")
text = text.replace("AppId=LEAL_INFO_PDV_UNIVERSAL","AppId=LEAL_INFO_PDV_PET_DLL_QA")
text = text.replace("LEAL INFO PDV UNIVERSAL","LEAL INFO PDV PET DLL QA")
text = text.replace("AppVersion=10.469.0.11","AppVersion=10.469.0.17")
text = text.replace("Leal_Info_PDV_Setup_Universal_R5","Leal_Info_PDV_PET_DLL_QA_10.469.0.17")
setup.write_text(text,encoding="utf-8-sig")
