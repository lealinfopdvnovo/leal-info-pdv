[Setup]
AppId=LEAL_INFO_PDV_UNIVERSAL
AppName=LEAL INFO PDV
AppVersion=1.0
DefaultDirName={autopf}\LEAL INFO PDV
DefaultGroupName=LEAL INFO PDV
OutputDir=..\..\..\output
OutputBaseFilename=Setup_Universal_LEAL_INFO
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
Uninstallable=no
Compression=lzma2
SolidCompression=yes
[Files]
Source: "..\..\..\payload\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
[Icons]
Name: "{autodesktop}\LEAL INFO PDV"; Filename: "{app}\LealInfoPDV.exe"
[Code]
function InitializeSetup(): Boolean;
begin
  Result := not DirExists(ExpandConstant('{autopf}\LEAL INFO PDV'));
  if not Result then SuppressibleMsgBox('Instalação existente preservada. Use ATUALIZAR dentro do PDV.', mbInformation, MB_OK, IDOK);
end;
