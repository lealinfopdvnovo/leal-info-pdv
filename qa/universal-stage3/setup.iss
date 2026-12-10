[Setup]
AppId=LEAL_INFO_PDV_UNIVERSAL_QA37_STAGE3
AppName=LEAL INFO PDV - HOMOLOGACAO 37
AppVersion=10.469
DefaultDirName={autopf}\LEAL INFO PDV - HOMOLOGACAO 37
DisableDirPage=yes
DefaultGroupName=LEAL INFO PDV - HOMOLOGACAO 37
OutputDir=..\..\..\setup-output
OutputBaseFilename=Leal_Info_PDV_Setup_Universal_Homologacao_37
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
Uninstallable=no
Compression=lzma2
SolidCompression=yes
[Files]
Source: "..\..\..\universal-payload\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
[Icons]
Name: "{autodesktop}\LEAL INFO PDV - HOMOLOGACAO 37"; Filename: "{app}\LealInfoPDV.exe"
[Code]
function InitializeSetup(): Boolean;
begin
 Result := not DirExists(ExpandConstant('{autopf}\LEAL INFO PDV - HOMOLOGACAO 37'));
 if not Result then SuppressibleMsgBox('Instalação existente preservada. Este setup não reinstala sobre dados existentes.', mbInformation, MB_OK, IDOK);
end;
