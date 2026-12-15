$ErrorActionPreference='Stop'
$expected='7fc203ff63aee1d8082b87863b53423ebb2ab61d06a18015827e145c4f7e6bc8'
$original=Join-Path $env:RUNNER_TEMP 'R4.exe'
Invoke-WebRequest 'https://github.com/lealinfopdvnovo/leal-info-pdv/releases/download/pdv-10.471-r4-homologado-20261215/Instalar_LEAL_INFO_PDV_10_471_HOMOLOGADO_R4.exe' -OutFile $original
if((Get-FileHash $original -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected){throw 'Original R4 hash mismatch'}
$reference=Join-Path $env:RUNNER_TEMP 'r4-reference'
$p=Start-Process $original -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',('/DIR="'+$reference+'"')) -Wait -PassThru
if($p.ExitCode -ne 0){throw 'Reference install failed'}
function Manifest($root){
 $map=[ordered]@{}
 Get-ChildItem $root -File -Recurse | Sort-Object FullName | ForEach-Object {
  $rel=$_.FullName.Substring($root.Length+1)
  if($rel -notmatch '^unins\d+\.(exe|dat|msg)$'){$map[$rel]=(Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
 }
 return $map
}
$before=Manifest $reference
if(-not $before.Contains('LealInfoPDV.exe') -or -not $before.Contains('LealInfoPDV.dll')){throw 'Missing actual PDV'}
$pack=Join-Path $env:RUNNER_TEMP 'gold-package'
New-Item -ItemType Directory -Force (Join-Path $pack 'publish_setup') | Out-Null
Copy-Item "$reference\*" (Join-Path $pack 'publish_setup') -Recurse -Force
Get-ChildItem (Join-Path $pack 'publish_setup') -File -Filter 'unins*' | Remove-Item
Copy-Item 'qa/standard-release/lealinfo-gold-black.ico' (Join-Path $pack 'lealinfo-gold-black.ico')
$recipe=[IO.File]::ReadAllText('recipe/qa/clean10471/installer.iss')
if(-not $recipe.Contains('SetupIconFile=Assets\lealinfo.ico')){throw 'Unexpected original recipe'}
$recipe=$recipe.Replace('SetupIconFile=Assets\lealinfo.ico','SetupIconFile=lealinfo-gold-black.ico').Replace('OutputBaseFilename=Instalar_LEAL_INFO_PDV_10_471_TESTE','OutputBaseFilename=LEAL INFO PDV STANDART')
[IO.File]::WriteAllText((Join-Path $pack 'installer.iss'),$recipe)
& 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe' (Join-Path $pack 'installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer packaging failed'}
New-Item -ItemType Directory -Force delivery | Out-Null
$final=Join-Path (Resolve-Path delivery) 'LEAL INFO PDV STANDART.EXE'
Copy-Item (Join-Path $pack 'SETUP_PRONTO\LEAL INFO PDV STANDART.exe') $final
$installed=Join-Path $env:RUNNER_TEMP 'gold-installed'
$p=Start-Process $final -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',('/DIR="'+$installed+'"')) -Wait -PassThru
if($p.ExitCode -ne 0){throw 'Renamed installer failed installation'}
$after=Manifest $installed
if(($before | ConvertTo-Json -Compress) -cne ($after | ConvertTo-Json -Compress)){throw 'Installed payload differs from homologated R4'}
$sha=(Get-FileHash $final -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path (Resolve-Path delivery) 'SHA256.txt'),"$sha  LEAL INFO PDV STANDART.EXE`n")
$before | ConvertTo-Json -Depth 10 | Set-Content delivery/installed-payload-sha256.json
@{originalR4SHA256=$expected;installerSHA256=$sha;name='LEAL INFO PDV STANDART.EXE';payloadFiles=$before.Count;allInstalledFilesIdentical=$true;changes=@('Installer filename','Installer icon');internalTestLabelsPreserved=$true;physicalPhoneRetest='NOT RUN - application bytes unchanged'} | ConvertTo-Json -Depth 10 | Set-Content delivery/verification.json
Write-Host "PASS ORIGINAL R4 AND NEW INSTALLER INSTALL SUCCESSFULLY; ALL $($before.Count) PDV FILES IDENTICAL"
Write-Host "FINAL_SHA256 $sha"
