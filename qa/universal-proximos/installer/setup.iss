[Setup]
AppId={{B8A8D4F4-D361-4A46-8E59-6CA3C78ED474}
AppName=LEAL INFO PDV UNIVERSAL 10.474 - HOMOLOGACAO NAO COMERCIAL
AppVersion=10.474.0.1
AppPublisher=LEAL INFO CONECTADO
DefaultDirName={autopf}\LEAL INFO PDV UNIVERSAL QA 10.474
DisableDirPage=yes
DisableProgramGroupPage=yes
UsePreviousAppDir=no
OutputDir=SETUP_PRONTO
OutputBaseFilename=LEAL_INFO_PDV_UNIVERSAL_10_474_QA_NAO_COMERCIAL
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
Uninstallable=yes
CreateUninstallRegKey=yes
CloseApplications=no
RestartApplications=no
[Files]
Source: "fresh-guard\UniversalFreshQaGuard.exe"; Flags: dontcopy
Source: "publish_setup\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{commonprograms}\LEAL INFO PDV UNIVERSAL QA 10.474"; Filename: "{app}\LealInfoPDV.exe"; WorkingDir: "{app}"
[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var Code: Integer;
begin
 Result := 'Homologacao exclusiva de Windows limpo. PDV existente, dados ou servico relacionado encontrado. Nenhum arquivo de instalacao alterado.';
 ExtractTemporaryFile('UniversalFreshQaGuard.exe');
 if not ExecAsOriginalUser(ExpandConstant('{tmp}\UniversalFreshQaGuard.exe'), '"' + ExpandConstant('{app}') + '"', '', SW_HIDE, ewWaitUntilTerminated, Code) then exit;
 if Code <> 0 then exit;
 Result := '';
end;
