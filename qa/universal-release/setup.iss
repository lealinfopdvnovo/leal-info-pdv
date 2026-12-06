[Setup]
AppId=LEAL_INFO_PDV_UNIVERSAL
AppName=LEAL INFO PDV
AppVersion=10.469
DefaultDirName={autopf}\LEAL INFO PDV
DisableDirPage=yes
DefaultGroupName=LEAL INFO PDV
OutputDir=..\..\..\release-output
OutputBaseFilename=Leal_Info_PDV_Setup_Universal
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
Uninstallable=no
Compression=lzma2
SolidCompression=yes
[Files]
Source: "..\..\..\release-payload\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
[Icons]
Name: "{autodesktop}\LEAL INFO PDV"; Filename: "{app}\LealInfoPDV.exe"
[Code]
function InitializeSetup(): Boolean;
begin
 Result := not DirExists(ExpandConstant('{autopf}\LEAL INFO PDV')) and not DirExists(ExpandConstant('{pf32}\LEAL INFO PDV'));
 if not Result then SuppressibleMsgBox('Instalação existente preservada. Use ATUALIZAR dentro do PDV.', mbInformation, MB_OK, IDOK);
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
 Result := '';
 if DirExists(ExpandConstant('{app}')) or FileExists(ExpandConstant('{app}')) then
  Result := 'O destino já existe. Nenhum arquivo será sobrescrito. Use ATUALIZAR dentro do PDV.';
end;
