[Setup]
AppId=LealInfoPETBootstrap009
AppName=LEAL INFO PET 009 - Reparo de instalação
AppVersion=2.1
DefaultDirName={autopf}\LEAL INFO PDV
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputBaseFilename=Reparo_PET_009_2.1
OutputDir=out
Compression=lzma2
SolidCompression=yes
Uninstallable=no
CreateAppDir=yes
CloseApplications=no
RestartApplications=no
SetupLogging=yes
WizardStyle=modern
[Files]
Source: "payload\Extensions\PET\Pet.dll"; DestDir: "{app}\Extensions\PET"; Flags: ignoreversion
Source: "payload\Extensions\PET\manifest.json"; DestDir: "{app}\Extensions\PET"; Flags: ignoreversion
[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var V: String;
begin
  Result := '';
  if not FileExists(ExpandConstant('{app}\LealInfoPDV.exe')) then
    Result := 'PDV não encontrado. Instale a GLOBAL 10.470 original antes de aplicar o PET.'
  else if not GetVersionNumbersString(ExpandConstant('{app}\LealInfoPDV.exe'), V) then
    Result := 'Não foi possível conferir a versão do PDV.'
  else if Pos('10.470.', V) <> 1 then
    Result := 'Este reparo exige a GLOBAL 10.470.'
  else if FileExists(ExpandConstant('{app}\Extensions\PET\manifest.json')) or FileExists(ExpandConstant('{app}\Extensions\PET\Pet.dll')) then
    Result := 'Já existe um PET nesta pasta. O reparo inicial não sobrescreve PETs existentes. Use o atualizador.';
end;
function InitializeSetup(): Boolean;
begin
  Result := True;
  if not WizardSilent then
    Result := MsgBox('Reparo inicial do PET 2.1 para a máquina de teste 009. Feche o PDV antes de continuar. Somente Pet.dll e manifest.json serão instalados; nenhum banco será apagado.', mbConfirmation, MB_OKCANCEL) = IDOK;
end;
