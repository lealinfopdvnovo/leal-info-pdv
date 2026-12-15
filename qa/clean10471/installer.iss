#define MyAppVersion "10.472"
[Setup]
AppId={{B3A457A9-AC6F-4B36-91F8-6D582B7DC471}
AppName=LEAL INFO PDV 10.471 TESTE
AppVersion={#MyAppVersion}
AppPublisher=LEAL INFO CONECTADO
DefaultDirName={autopf}\LEAL INFO PDV 10.471 TESTE
DisableDirPage=yes
DefaultGroupName=LEAL INFO PDV 10.471 TESTE
UsePreviousAppDir=no
OutputDir=SETUP_PRONTO
OutputBaseFilename=Instalar_LEAL_INFO_PDV_10_472_APK_TESTE
SetupIconFile=Assets\lealinfo.ico
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
UninstallDisplayName=LEAL INFO PDV 10.471 TESTE
UninstallDisplayIcon={app}\LealInfoPDV.exe
CloseApplications=yes
RestartApplications=no
[Files]
Source: "publish_setup\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\LEAL INFO PDV 10.471 TESTE"; Filename: "{app}\LealInfoPDV.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\LEAL INFO PDV 10.471 TESTE"; Filename: "{app}\LealInfoPDV.exe"; WorkingDir: "{app}"
[Run]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall add rule name=""LEAL INFO 10.471 TESTE APK"" dir=in action=allow protocol=TCP localport=47826 remoteip=localsubnet profile=private"; Flags: runhidden
[UninstallRun]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""LEAL INFO 10.471 TESTE APK"""; Flags: runhidden
[Code]
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var Names: TArrayOfString; I: Integer;
begin
  if CurUninstallStep = usUninstall then
    if RegGetValueNames(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', Names) then
      for I := 0 to GetArrayLength(Names) - 1 do
        if Pos('LealInfoPDV-10471-Sync-', Names[I]) = 1 then
          RegDeleteValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', Names[I]);
end;
