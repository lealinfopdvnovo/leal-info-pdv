#ifndef GlobalVersion
  #error Supply the validated GLOBAL version from the approved build
#endif
#ifndef GlobalPayload
  #error Supply the neutral GLOBAL payload
#endif
#ifndef GlobalOutput
  #error Supply the artifact output directory
#endif

[Setup]
AppId=LEAL_INFO_PDV
AppName=LEAL INFO PDV
AppVersion={#GlobalVersion}
VersionInfoVersion={#GlobalVersion}
DefaultDirName={autopf}\LEAL INFO PDV
DisableDirPage=yes
UsePreviousAppDir=no
DisableProgramGroupPage=yes
DefaultGroupName=LEAL INFO PDV
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#GlobalOutput}
OutputBaseFilename=Leal_Info_PDV_Setup
Compression=lzma2
SolidCompression=yes
Uninstallable=no

[Files]
Source: "{#GlobalPayload}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion; Excludes: "Extensions\PET\*,universal.profile,*.db,*.license,*.protected,*.identity,*.pfx,*.key,*.pem,*activation-private*"

[Icons]
Name: "{autodesktop}\LEAL INFO PDV"; Filename: "{app}\LealInfoPDV.exe"
Name: "{group}\LEAL INFO PDV"; Filename: "{app}\LealInfoPDV.exe"

[Run]
Filename: "{app}\LealInfoPDV.exe"; Description: "Abrir LEAL INFO PDV"; Flags: postinstall nowait skipifsilent runasoriginaluser

[Code]
function InitializeSetup(): Boolean;
var Version, Legacy: Int64;
begin
  Result := False;
  if not StrToVersion('{#GlobalVersion}', Version) or not StrToVersion('10.469.0.0', Legacy) then Exit;
  if ComparePackedVersion(Version, Legacy) <= 0 then Exit;
  Result := not DirExists(ExpandConstant('{autopf}\LEAL INFO PDV'))
    and not FileExists(ExpandConstant('{autopf}\LEAL INFO PDV'))
    and not DirExists(ExpandConstant('{pf32}\LEAL INFO PDV'));
  if not Result then
    SuppressibleMsgBox('Instalação existente preservada. Use ATUALIZAR no PDV.', mbInformation, MB_OK, IDOK);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if DirExists(ExpandConstant('{app}')) or FileExists(ExpandConstant('{app}')) then
    Result := 'O destino já existe. Use ATUALIZAR no PDV.';
end;
