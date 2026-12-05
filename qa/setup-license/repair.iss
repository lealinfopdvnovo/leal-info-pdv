#ifndef Payload
 #error Payload required
#endif
[Setup]
AppId=LEAL_INFO_PDV_REPARO_LICENCA_001
AppName=LEAL INFO PDV - Reparo da Licenca da Loja
AppVersion=10.463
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
OutputBaseFilename=Reparar_Licenca_Loja_001
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes

[Files]
Source: "{#Payload}\LealInfoPDV.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\LealInfoPDV.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\LealInfoPDV.deps.json"; DestDir: "{app}"; Flags: ignoreversion

[Code]
var BackupDir: String; RepairFailed: Boolean;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var A,J: String; Content: AnsiString;
begin
  A:=ExpandConstant('{app}');
  if not FileExists(A+'\LealInfoPDV.dll') then begin Result:='Instalacao existente nao encontrada. Nenhum arquivo foi alterado.'; exit; end;
  if GetSHA256OfFile(A+'\LealInfoPDV.dll')<>'dc806b744634d844d47cec65c4319bce22bcedfe1ba618bf25f40147a3ed6007' then begin Result:='Esta instalacao nao corresponde ao setup 10.445 identificado na Loja. Reparo recusado para preservar outras versoes e clientes.'; exit; end;
  if (GetSHA256OfFile(A+'\LealInfoPDV.exe')<>'cea5b3712d951e456c8588eab064faa3194b1f497bfbca3238bfd2b9b0b475f2') or (GetSHA256OfFile(A+'\LealInfoPDV.deps.json')<>'4a708fc8f0453c895e79785257fce490be623a0a2696085514277f59f3f1673b') then begin Result:='Arquivos da instalacao divergentes; nenhum arquivo alterado.'; exit; end;
  if not FileExists(ExpandConstant('{localappdata}\LealInfoPDV\network.license')) then begin Result:='A licenca ativada nao foi localizada neste usuario Windows. Nenhuma licenca ou dado foi alterado.'; exit; end;
  J:=A+'\.pdv-update\journal.json';
  if FileExists(J) then begin
    if not LoadStringFromFile(J,Content) then begin Result:='Nao foi possivel ler o registro de atualizacao.'; exit; end;
    if (Pos('"Recovered"',String(Content))=0) and (Pos('"Committed"',String(Content))=0) and (Pos('"Aborted"',String(Content))=0) then begin Result:='Uma atualizacao ainda esta em andamento. Aguarde seu termino; nenhum arquivo foi alterado.'; exit; end;
  end;
  BackupDir:=A+'\.reparo-licenca-backup-'+GetDateTimeString('yyyymmddhhnnsszzz','-','-');
  if not ForceDirectories(BackupDir) then begin Result:='Nao foi possivel criar backup do programa.'; exit; end;
  if not FileCopy(A+'\LealInfoPDV.exe',BackupDir+'\LealInfoPDV.exe',False) or not FileCopy(A+'\LealInfoPDV.dll',BackupDir+'\LealInfoPDV.dll',False) or not FileCopy(A+'\LealInfoPDV.deps.json',BackupDir+'\LealInfoPDV.deps.json',False) then begin Result:='Falha ao salvar o backup. Reparo cancelado.'; exit; end;
  if (GetSHA256OfFile(BackupDir+'\LealInfoPDV.dll')<>GetSHA256OfFile(A+'\LealInfoPDV.dll')) or (GetSHA256OfFile(BackupDir+'\LealInfoPDV.exe')<>GetSHA256OfFile(A+'\LealInfoPDV.exe')) or (GetSHA256OfFile(BackupDir+'\LealInfoPDV.deps.json')<>GetSHA256OfFile(A+'\LealInfoPDV.deps.json')) then begin Result:='Backup inconsistente. Reparo cancelado.'; exit; end;
  Result:='';
end;
procedure CurStepChanged(CurStep: TSetupStep);
var Code: Integer; Ok: Boolean;
begin
  if CurStep=ssPostInstall then begin
    Ok:=ExecAsOriginalUser(ExpandConstant('{app}\LealInfoPDV.exe'),'--check-license-loja',ExpandConstant('{app}'),SW_HIDE,ewWaitUntilTerminated,Code);
    if (not Ok) or (Code<>0) then begin
      RepairFailed:=True;
      if not FileCopy(BackupDir+'\LealInfoPDV.exe',ExpandConstant('{app}\LealInfoPDV.exe'),False) or not FileCopy(BackupDir+'\LealInfoPDV.dll',ExpandConstant('{app}\LealInfoPDV.dll'),False) or not FileCopy(BackupDir+'\LealInfoPDV.deps.json',ExpandConstant('{app}\LealInfoPDV.deps.json'),False) then RaiseException('Falha na validacao e na recuperacao dos arquivos do programa. O backup foi preservado em '+BackupDir);
      RaiseException('A licenca vitalicia 001 Pro nao passou na verificacao. Os arquivos anteriores foram restaurados. Licenca, banco e backups nao foram modificados.');
    end;
  end;
end;
function GetCustomSetupExitCode(): Integer;
begin
  if RepairFailed then Result:=2 else Result:=0;
end;
procedure CurPageChanged(CurPageID: Integer);
begin
  if (CurPageID=wpFinished) and RepairFailed then WizardForm.FinishedLabel.Caption:='Reparo nao aplicado. O programa anterior foi restaurado e seus dados foram preservados. Contate o suporte com a mensagem de validacao.';
end;
