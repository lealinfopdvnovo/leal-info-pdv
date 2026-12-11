"""Apply the scoped setup/uninstall hooks to the original Inno recipe."""
from pathlib import Path
import shutil
import sys


def main(iss):
    script = Path(__file__).with_name("Stop-InstalledPdv.ps1")
    source = iss.read_text(encoding="utf-8-sig")
    start = source.index("function PrepareToInstall(")
    end = source.index("[InstallDelete]", start)
    source = source[:start] + r'''function StopInstalledPdv(const ScriptPath: String; Uninstalling: Boolean): Boolean;
var
  Args: String;
  ExitCode: Integer;
begin
  Args := '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + ScriptPath
    + '" -InstallPath "' + ExpandConstant('{app}') + '"';
  if Uninstalling then Args := Args + ' -Uninstall';
  Result := Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), Args,
    '', SW_HIDE, ewWaitUntilTerminated, ExitCode) and (ExitCode = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if not FileExists(ExpandConstant('{app}\LealInfoPDV.exe')) then Exit;
  ExtractTemporaryFile('Stop-InstalledPdv.ps1');
  if not StopInstalledPdv(ExpandConstant('{tmp}\Stop-InstalledPdv.ps1'), False) then
    Result := 'Feche o PDV para continuar a atualização.';
end;

function InitializeUninstall(): Boolean;
begin
  Result := StopInstalledPdv(ExpandConstant('{app}\Stop-InstalledPdv.ps1'), True);
  if not Result then
    SuppressibleMsgBox('Feche o PDV para continuar a desinstalação.', mbError, MB_OK, IDOK);
end;

[UninstallDelete]
Type: files; Name: "{app}\Notifier.exe"
Type: files; Name: "{app}\LealInfoPDV.Notificador.exe"
Type: filesandordirs; Name: "{app}\Extensions\PET"
Type: filesandordirs; Name: "{app}\.pdv-first-pet"
Type: filesandordirs; Name: "{app}\.pdv-pet-update"
Type: filesandordirs; Name: "{app}\.pdv-update"
Type: dirifempty; Name: "{app}\Extensions"
Type: dirifempty; Name: "{app}"

''' + source[end:]
    source = source.replace('[Files]\n', '[Files]\nSource: "Stop-InstalledPdv.ps1"; Flags: dontcopy\n', 1)
    if 'Flags: dontcopy' not in source:
        raise ValueError("Inno file section missing")
    shutil.copyfile(script, iss.parent / script.name)
    shutil.copyfile(script, iss.parent / "publish_setup" / script.name)
    iss.write_text(source, encoding="utf-8-sig")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
