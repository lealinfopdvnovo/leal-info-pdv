"""Prospective common payload, exclusively in disposable QA workspace; never creates setup."""
from pathlib import Path
import shutil,sys,xml.etree.ElementTree as ET
here=Path(__file__).resolve().parent
root=Path("candidate")
helper=Path(sys.argv[1])
assert helper.is_file()
def patch(path,old,new):
 p=root/path;s=p.read_text(encoding="utf-8-sig")
 if s.count(old)!=1:raise ValueError("Unexpected baseline: "+path+" "+old)
 p.write_text(s.replace(old,new,1),encoding="utf-8")
shutil.copyfile(here/"UniversalPetOfferHost.cs",root/"UniversalPetOfferHost.cs")
patch("UpdateNotifierHost.cs","RegisterStartup(install);","RegisterStartup(install);\n            UniversalPetOfferHost.Ensure(install.Config, install.StartupKey, install.Folder);")
# This hook executes in normal startup after activation, DB initialization and PET ready;
# no modification to authentication, licensing, APK, or the login plan rules.
patch("Program.cs","PetFirstProvisioning.ReportReady();",'''PetFirstProvisioning.ReportReady();
            if (Network.NetworkConfiguration.Current.Mode != "terminal" &&
                !Environment.GetCommandLineArgs().Contains("--manutencao") &&
                !Environment.GetCommandLineArgs().Contains("--update-transaction") &&
                Licensing.InstallationLicense.Current is { Active:true, ActivationBinding:"email-serial-v1", DistributionProfile:"universal-v1" })
                _ = UpdateNotifierHost.EnsureStartedAsync();''')
dest=root/"UniversalPetOffer";dest.mkdir(exist_ok=True)
shutil.copyfile(helper,dest/"Helper.exe")
project=root/"LealInfoPDV.csproj";tree=ET.parse(project)
group=ET.SubElement(tree.getroot(),"ItemGroup")
ET.SubElement(group,"EmbeddedResource",Include="UniversalPetOffer/Helper.exe",LogicalName="LealInfoPDV.PetOfferUniversal.Helper")
ET.SubElement(group,"AssemblyMetadata",Include="UniversalPetOfferContract",Value="universal-pet-notifier-v1")
tree.write(project,encoding="utf-8",xml_declaration=True)
print("Integrated common notifier into disposable 10.473 QA payload; no production version assigned.")
