[Setup]
AppId={{7FC84C22-44DA-4C55-B264-52E79ECF16D0}
AppName=Leal Info Loja 001 - Homologacao
AppVersion=10.470
DefaultDirName={autopf}\Leal Info Loja 001 - Homologacao
DisableDirPage=yes
UsePreviousAppDir=no
DefaultGroupName=Leal Info Loja 001 - Homologacao
OutputBaseFilename=Leal_Info_Loja_001_Homologacao
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
Compression=lzma2
SolidCompression=yes

[Files]
Source: "publish_setup\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Leal Info Loja 001 - Homologacao"; Filename: "{app}\LealInfoPDV.exe"; WorkingDir: "{app}"
