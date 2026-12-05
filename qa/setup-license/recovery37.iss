#ifndef Payload
 #error Payload required
#endif
[Setup]
AppId=LEAL_INFO_PDV_RECUPERACAO_LOJA_37
AppName=LEAL INFO PDV - Recuperacao Loja 37
AppVersion=10.469
DefaultDirName={autopf}\LEAL INFO PDV
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
Uninstallable=no
CreateUninstallRegKey=no
CloseApplications=yes
RestartApplications=no
OutputBaseFilename=Recuperar_Loja_37
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes

[Files]
Source: "{#Payload}\LealInfoPDV.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\LealInfoPDV.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\LealInfoPDV.deps.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\Pet.dll"; DestDir: "{app}\Extensions\PET"; Flags: onlyifdoesntexist
Source: "{#Payload}\manifest.json"; DestDir: "{app}\Extensions\PET"; Flags: onlyifdoesntexist

[Code]
var BackupDir: String; RecoveryFailed,HadPet: Boolean;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var A,J,V: String; Content: AnsiString; Known: Boolean;
begin
  A:=ExpandConstant('{app}');
  if not FileExists(A+'\LealInfoPDV.dll') then begin Result:='Instalacao existente nao encontrada. Nenhum arquivo alterado.'; exit; end;
  Known:=GetSHA256OfFile(A+'\LealInfoPDV.dll')='dc806b744634d844d47cec65c4319bce22bcedfe1ba618bf25f40147a3ed6007';
  if not Known then begin
    if GetVersionNumbersString(A+'\LealInfoPDV.dll',V) and (V='10.463.0.0') then begin
      if LoadStringFromFile(A+'\LealInfoPDV.dll',Content) then Known:=Pos('LocalLicensedIdentity',String(Content))>0;
    end;
  end;
  if not Known then begin Result:='Esta recuperacao aceita somente o setup 10.445 identificado ou o reparador 10.463 enviado nesta conversa. Outras instalacoes, incluindo a Loja 10.468, serao preservadas.'; exit; end;
  if not FileExists(ExpandConstant('{localappdata}\LealInfoPDV\network.license')) then begin Result:='A licenca ativada nao foi localizada neste usuario Windows. Nenhum dado foi alterado.'; exit; end;
  J:=A+'\.pdv-update\journal.json';
  if FileExists(J) then begin
    if not LoadStringFromFile(J,Content) then begin Result:='Nao foi possivel ler o registro de atualizacao.'; exit; end;
    if (Pos('"Recovered"',String(Content))=0) and (Pos('"Committed"',String(Content))=0) and (Pos('"Aborted"',String(Content))=0) then begin Result:='Uma atualizacao ainda esta em andamento. Aguarde; nenhum arquivo foi alterado.'; exit; end;
  end;
  if FileExists(A+'\Extensions\PET\Pet.dll')<>FileExists(A+'\Extensions\PET\manifest.json') then begin Result:='PET existente incompleto. Arquivos preservados; recuperacao cancelada.'; exit; end;
  HadPet:=FileExists(A+'\Extensions\PET\Pet.dll');
  BackupDir:=A+'\.recuperacao-37-backup-'+GetDateTimeString('yyyymmddhhnnsszzz','-','-');
  if not ForceDirectories(BackupDir) then begin Result:='Nao foi possivel criar backup do programa.'; exit; end;
  if not FileCopy(A+'\LealInfoPDV.exe',BackupDir+'\LealInfoPDV.exe',False) or not FileCopy(A+'\LealInfoPDV.dll',BackupDir+'\LealInfoPDV.dll',False) or not FileCopy(A+'\LealInfoPDV.deps.json',BackupDir+'\LealInfoPDV.deps.json',False) then begin Result:='Falha ao salvar backup. Recuperacao cancelada.'; exit; end;
  if (GetSHA256OfFile(BackupDir+'\LealInfoPDV.dll')<>GetSHA256OfFile(A+'\LealInfoPDV.dll')) or (GetSHA256OfFile(BackupDir+'\LealInfoPDV.exe')<>GetSHA256OfFile(A+'\LealInfoPDV.exe')) or (GetSHA256OfFile(BackupDir+'\LealInfoPDV.deps.json')<>GetSHA256OfFile(A+'\LealInfoPDV.deps.json')) then begin Result:='Backup inconsistente. Recuperacao cancelada.'; exit; end;
  Result:='';
end;
procedure CurStepChanged(CurStep: TSetupStep);
var Code: Integer; Ok: Boolean;
begin
  if CurStep=ssPostInstall then begin
    Ok:=ExecAsOriginalUser(ExpandConstant('{app}\LealInfoPDV.exe'),'--check-license-loja37',ExpandConstant('{app}'),SW_HIDE,ewWaitUntilTerminated,Code);
    if (not Ok) or (Code<>0) then begin
      RecoveryFailed:=True;
      if not FileCopy(BackupDir+'\LealInfoPDV.exe',ExpandConstant('{app}\LealInfoPDV.exe'),False) or not FileCopy(BackupDir+'\LealInfoPDV.dll',ExpandConstant('{app}\LealInfoPDV.dll'),False) or not FileCopy(BackupDir+'\LealInfoPDV.deps.json',ExpandConstant('{app}\LealInfoPDV.deps.json'),False) then RaiseException('Falha na validacao e na recuperacao do programa. Backup preservado em '+BackupDir);
      if not HadPet then begin
        DeleteFile(ExpandConstant('{app}\Extensions\PET\Pet.dll'));
        DeleteFile(ExpandConstant('{app}\Extensions\PET\manifest.json'));
      end;
      RaiseException('A licenca da Loja ou o contrato PET nao passou na verificacao. Programa anterior restaurado; licenca, banco, backups e PET anterior preservados.');
    end;
  end;
end;
function GetCustomSetupExitCode(): Integer;
begin
  if RecoveryFailed then Result:=2 else Result:=0;
end;
procedure CurPageChanged(CurPageID: Integer);
begin
  if (CurPageID=wpFinished) and RecoveryFailed then WizardForm.FinishedLabel.Caption:='Recuperacao nao aplicada. O programa anterior e os dados foram preservados.';
end;
