[Setup]
AppId={{9AE0F511-0CCC-42BE-8587-B2FDFCBF0143}
AppName=LEAL INFO PDV 10.473 - HOMOLOGACAO 014 - NAO COMERCIAL
AppVersion=10.473
AppPublisher=LEAL INFO CONECTADO
DefaultDirName={autopf}\LEAL INFO PDV 10.471 TESTE
DisableDirPage=yes
DisableProgramGroupPage=yes
UsePreviousAppDir=no
OutputDir=SETUP_PRONTO
OutputBaseFilename=LEAL_INFO_PDV_10_473_QA014_HOMOLOGACAO
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
Uninstallable=no
CreateUninstallRegKey=no
CloseApplications=yes
RestartApplications=no
[Files]
Source: "guard\Qa014Guard.exe"; Flags: dontcopy
Source: "publish_setup\LealInfoPDV.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "publish_setup\LealInfoPDV.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "publish_setup\LealInfoPDV.deps.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "publish_setup\LealInfoPDV.runtimeconfig.json"; DestDir: "{app}"; Flags: ignoreversion
[InstallDelete]
Type: files; Name: "{app}\Assets\abertura.mp4"
[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var Code: Integer; Backup, App: String;
begin
 Result := 'Instalador restrito ao R4 original com licenca assinada ativa 014. Nenhum arquivo alterado.';
 App := ExpandConstant('{app}');
 ExtractTemporaryFile('Qa014Guard.exe');
 if not ExecAsOriginalUser(ExpandConstant('{tmp}\Qa014Guard.exe'), '"' + App + '"', '', SW_HIDE, ewWaitUntilTerminated, Code) then exit;
 if Code <> 0 then exit;
 Backup := App + '\.qa014-r4-backup';
 if DirExists(Backup) then begin Result := 'Backup anterior encontrado; instalacao interrompida.'; exit; end;
 if not ForceDirectories(Backup) then exit;
 if not FileCopy(App+'\LealInfoPDV.dll', Backup+'\LealInfoPDV.dll', True) then exit;
 if not FileCopy(App+'\LealInfoPDV.exe', Backup+'\LealInfoPDV.exe', True) then exit;
 if not FileCopy(App+'\LealInfoPDV.deps.json', Backup+'\LealInfoPDV.deps.json', True) then exit;
 if not FileCopy(App+'\LealInfoPDV.runtimeconfig.json', Backup+'\LealInfoPDV.runtimeconfig.json', True) then exit;
 if FileExists(App+'\Assets\abertura.mp4') then
   if not FileCopy(App+'\Assets\abertura.mp4', Backup+'\abertura.mp4', True) then exit;
 Result := '';
end;
