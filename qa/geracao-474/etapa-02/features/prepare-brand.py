"""Wire brand to disposable full 474 Windows composition, never the commercial tree.
The authenticator must call BrandQa474Host.Attach after verifying company,
activation, owner and the database association. No token input or legacy fallback.
"""
from pathlib import Path
import shutil
import sys
root=Path(sys.argv[1]).resolve()
if root.name!='candidate' or not (root/'LealInfoPDV.csproj').is_file():
    raise SystemExit('Disposable 474 candidate only')
main=root/'MainForm.cs'
brand=root/'Licensing'/'CompanyBranding.cs'
s=main.read_text(encoding='utf-8-sig')
c=brand.read_text(encoding='utf-8-sig')
anchor='var logoButton=new Button {Text="LOGOTIPO",Width=140,Height=44};logoButton.Click+=(_,_)=>Licensing.CompanyBranding.ChooseLogo(f);actions.Controls.Add(logoButton);'
if s.count(anchor)!=1: raise SystemExit('unexpected registration source')
s=s.replace(anchor,'var logoButton=new Button {Text="CRIAR MINHA LOGO",Width=190,Height=44,BackColor=Color.Firebrick,ForeColor=Color.White};logoButton.Click+=(_,_)=>global::LealInfoPDV.Generation474.BrandQa474Host.Open(this,f);actions.Controls.Add(logoButton);')
anchor2='companyActions.Controls.Add(changeLogo);saveCompany.Dock=DockStyle.None;'
if s.count(anchor2)!=1: raise SystemExit('unexpected settings source')
s=s.replace(anchor2,'companyActions.Controls.Add(changeLogo);var createBrand=new Button {Text="CRIAR MINHA LOGO",Width=190,Height=44,BackColor=Color.Firebrick,ForeColor=Color.White};createBrand.Click+=(_,_)=>global::LealInfoPDV.Generation474.BrandQa474Host.Open(this,f);companyActions.Controls.Add(createBrand);saveCompany.Dock=DockStyle.None;')
anchor3='    internal static Image? LoadLogo(bool fallback=true)'
if c.count(anchor3)!=1: raise SystemExit('unexpected company branding source')
c=c.replace(anchor3,'''    // Only after authenticated server Save. Preserve every original byte.
    internal static void SetApprovedLogo474(byte[] bytes)
    {
        if(bytes.Length<33||bytes.Length>2*1024*1024)throw new InvalidDataException("Imagem 474 inválida.");
        using var stream=new MemoryStream(bytes,false);
        using var image=Image.FromStream(stream,true,true);
        if(image.RawFormat.Guid!=ImageFormat.Png.Guid||image.Width<1||image.Height<1||image.Width>4096||image.Height>4096||(long)image.Width*image.Height>8000000)throw new InvalidDataException("Imagem 474 inválida.");
        using var cn=Database.Open();using var cmd=cn.CreateCommand();cmd.CommandText="INSERT INTO settings(key,value) VALUES($k,$v) ON CONFLICT(key) DO UPDATE SET value=excluded.value";cmd.Parameters.AddWithValue("$k",LogoSetting);cmd.Parameters.AddWithValue("$v",Convert.ToBase64String(bytes));cmd.ExecuteNonQuery();Changed?.Invoke();
    }
'''+anchor3)
for name in ('BrandQa474Form.cs','BrandQa474Host.cs'):
    if (root/name).exists(): raise SystemExit('Component already present: '+name)
for name in ('BrandQa474Form.cs','BrandQa474Host.cs'):
    shutil.copyfile(Path(__file__).with_name(name),root/name)
main.write_text(s,encoding='utf-8')
brand.write_text(c,encoding='utf-8')
print('QA474_FULL_DESKTOP_BRAND_SOURCE_PREPARED; AUTH_ATTACH_REQUIRED')
