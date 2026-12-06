[Setup]
AppId=LEAL_INFO_PDV_UNIVERSAL
AppName=LEAL INFO PDV UNIVERSAL
AppVersion=10.469
DefaultDirName={autopf}\LEAL INFO PDV UNIVERSAL
UsePreviousAppDir=no
DisableDirPage=yes
DefaultGroupName=LEAL INFO PDV UNIVERSAL
OutputDir=..\..\..\release-output
OutputBaseFilename=Leal_Info_PDV_Setup_Universal_R3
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
Name: "{autodesktop}\LEAL INFO PDV UNIVERSAL"; Filename: "{app}\LealInfoPDV.exe"
Name: "{group}\LEAL INFO PDV UNIVERSAL"; Filename: "{app}\LealInfoPDV.exe"
[Run]
Filename: "{app}\LealInfoPDV.exe"; Description: "Abrir LEAL INFO PDV UNIVERSAL"; Flags: postinstall nowait skipifsilent runasoriginaluser
[Code]
function SafeTransaction(const Dir: String; const Name: String): Boolean;
var Text: AnsiString; Value: String;
begin
 Result := not FileExists(AddBackslash(Dir)+Name+'\journal.json');
 if Result then Exit;
 if not LoadStringFromFile(AddBackslash(Dir)+Name+'\journal.json',Text) then Exit;
 Value := String(Text);
 StringChangeEx(Value,' ','',True); StringChangeEx(Value,#9,'',True);
 StringChangeEx(Value,#13,'',True); StringChangeEx(Value,#10,'',True);
 Result := (Pos('"Phase":"Committed"',Value)>0) or (Pos('"Phase":"Recovered"',Value)>0) or (Pos('"Phase":"Aborted"',Value)>0);
end;
function SafeUniversalRepair(const Dir: String): Boolean;
var Text: AnsiString; Known: Boolean;
begin
 Result := False;
 if FileExists(Dir) or DirExists(AddBackslash(Dir)+'Extensions\PET') or FileExists(AddBackslash(Dir)+'Extensions\PET') then Exit;
 Known := False;
 if LoadStringFromFile(AddBackslash(Dir)+'universal.profile',Text) then Known := Trim(String(Text))='universal-v1';
 if (not Known) and FileExists(AddBackslash(Dir)+'LealInfoPDV.dll') then
  Known := CompareText(GetSHA256OfFile(AddBackslash(Dir)+'LealInfoPDV.dll'),'20000737e768871f67e770a0e810f91db1b0e828a93ec80861d3c9609800f611')=0;
 Result := Known and SafeTransaction(Dir,'.pdv-update') and SafeTransaction(Dir,'.pdv-pet-update') and SafeTransaction(Dir,'.pdv-first-pet');
end;
function InitializeSetup(): Boolean;
begin
 Result := (not DirExists(ExpandConstant('{autopf}\LEAL INFO PDV UNIVERSAL')) or SafeUniversalRepair(ExpandConstant('{autopf}\LEAL INFO PDV UNIVERSAL'))) and not DirExists(ExpandConstant('{pf32}\LEAL INFO PDV UNIVERSAL'));
 if not Result then SuppressibleMsgBox('Instalação existente preservada. Use ATUALIZAR dentro do PDV.', mbInformation, MB_OK, IDOK);
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
 Result := '';
 if (DirExists(ExpandConstant('{app}')) or FileExists(ExpandConstant('{app}'))) and not SafeUniversalRepair(ExpandConstant('{app}')) then
  Result := 'O destino já existe. Nenhum arquivo será sobrescrito. Use ATUALIZAR dentro do PDV.';
end;
