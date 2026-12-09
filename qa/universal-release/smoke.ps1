$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows runner required'}
$app=Join-Path $env:ProgramFiles 'LEAL INFO PDV UNIVERSAL'
$data=Join-Path $env:LOCALAPPDATA 'LealInfoPDV-Universal'
if((Test-Path $app) -or (Test-Path $data)){throw 'Runner is not clean'}
$legacy=Join-Path $env:LOCALAPPDATA 'LealInfoPDV'
if(Test-Path $legacy){throw 'Legacy profile fixture needs clean runner'}
New-Item -ItemType Directory $legacy -Force|Out-Null
Set-Content (Join-Path $legacy 'network.license') 'SYNTHETIC OLD LICENSE - DO NOT IMPORT'
Set-Content (Join-Path $legacy 'lealinfo.db') 'SYNTHETIC OLD DATA - DO NOT MODIFY'
$legacyHashes=@{};foreach($n in @('network.license','lealinfo.db')){$legacyHashes[$n]=(Get-FileHash (Join-Path $legacy $n)).Hash}
$legacyApp=Join-Path $env:ProgramFiles 'LEAL INFO PDV';New-Item -ItemType Directory $legacyApp -Force|Out-Null;Set-Content (Join-Path $legacyApp 'LealInfoPDV.dll') 'SYNTHETIC EXISTING CUSTOMER APPLICATION';$legacyAppHash=(Get-FileHash (Join-Path $legacyApp 'LealInfoPDV.dll')).Hash

$setup=(Resolve-Path release-output/Leal_Info_PDV_Setup_Universal_R3.exe).Path
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(120000) -or $p.ExitCode -ne 0){throw 'Normal clean installation failed'}
$hashes=Get-Content release-evidence/payload-hashes.json -Raw|ConvertFrom-Json -AsHashtable
foreach($entry in $hashes.GetEnumerator()){if((Get-FileHash (Join-Path $app $entry.Key)).Hash.ToLowerInvariant() -ne $entry.Value){throw ('Installed file differs: '+$entry.Key)}}
if((Test-Path "$app/Extensions") -or (Test-Path "$app/.qa-test-only")){throw 'Unexpected PET or QA marker'}
$exe=Join-Path $app 'LealInfoPDV.exe'
if ($env:GITHUB_REF_NAME -eq 'qa/37-bloqueio-cozinha-motoboy-standard') {
    $expectedVersion='10.469.0.9'
    $dll=Join-Path $app 'LealInfoPDV.dll'
    $fileVersion=[Diagnostics.FileVersionInfo]::GetVersionInfo($exe).FileVersion
    if ($fileVersion -ne $expectedVersion) { throw "Installed LealInfoPDV.exe: expected $expectedVersion, found $fileVersion" }
    $bytes=[IO.File]::ReadAllBytes($dll)
    $metadata=[Text.Encoding]::ASCII.GetString($bytes)
    foreach ($name in @('ReadCompanyBrand','LoadLogo','LogOpening','BrandSplashForm','UniversalHelpCoach','BuildStandardHome','ChooseStandardHomePhoto','ShowPlusUpgradeDialog','PlusArtwork','PlusButton')) {
        if (!$metadata.Contains($name)) { throw "Installed LealInfoPDV.dll is missing $name" }
    }
    $userStrings=[Text.Encoding]::Unicode.GetBytes('abertura.log')
    $userStringsHex=[Convert]::ToHexString($userStrings)
    if (![Convert]::ToHexString($bytes).Contains($userStringsHex)) { throw 'Installed LealInfoPDV.dll is missing abertura.log' }
    @{
        InstalledExeFileVersion=$fileVersion
        InstalledExeSha256=(Get-FileHash $exe).Hash
        InstalledDllSha256=(Get-FileHash $dll).Hash
        TestedInstallerSha256=(Get-FileHash $setup).Hash
        OpeningDiagnosticPresent=$true
    } | ConvertTo-Json | Set-Content release-evidence/installed-build.json
}
$p=Start-Process $exe -PassThru
try{
 $deadline=(Get-Date).AddSeconds(30)
 do{$p.Refresh();if($p.HasExited){throw 'Clean app closed before activation'};Start-Sleep -Milliseconds 100}while($p.MainWindowHandle -eq 0 -and (Get-Date) -lt $deadline)
 if($p.MainWindowTitle -notmatch 'Ativa'){throw ('Expected actual activation screen, observed: '+$p.MainWindowTitle)}
 if(!$p.CloseMainWindow() -or !$p.WaitForExit(15000)){throw 'Activation window did not close cleanly'}
}finally{if(!$p.HasExited){$p.Kill();$p.WaitForExit()};$p.Dispose()}
$sentinel=Join-Path $app 'backup-preservar.db';[IO.File]::WriteAllText($sentinel,'SYNTHETIC BACKUP - PRESERVE')
$before=(Get-FileHash $sentinel).Hash;$core=(Get-FileHash $exe).Hash
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -ne 0){throw 'Recognized universal installation could not be repaired'}
if((Get-FileHash $sentinel).Hash -ne $before -or (Get-FileHash $exe).Hash -ne $core){throw 'Reinstallation changed existing files'}
New-Item -ItemType Directory "$app/Extensions/PET" -Force|Out-Null
Set-Content "$app/Extensions/PET/preserve.txt" 'SYNTHETIC PERSONALIZATION - PRESERVE'
$petHash=(Get-FileHash "$app/Extensions/PET/preserve.txt").Hash
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -eq 0){throw 'Existing PET must block setup repair'}
if((Get-FileHash "$app/Extensions/PET/preserve.txt").Hash -ne $petHash){throw 'Existing PET changed'}
Remove-Item "$app/Extensions" -Recurse -Force
Move-Item "$app/universal.profile" "$app/universal.profile.test-preserved"
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -eq 0){throw 'Unrecognized installation must be preserved'}
Move-Item "$app/universal.profile.test-preserved" "$app/universal.profile"
foreach($n in $legacyHashes.Keys){if((Get-FileHash (Join-Path $legacy $n)).Hash -ne $legacyHashes[$n]){throw 'Legacy data or licence was changed'}}
if((Get-FileHash (Join-Path $legacyApp 'LealInfoPDV.dll')).Hash -ne $legacyAppHash){throw 'Existing customer program was changed'}
@{LegacyApplicationPreserved=$true;LegacyProfileIgnoredAndPreserved=$true;Passed=$true;Revision='R3';NormalDirectory=$true;NoQaIsolation=$true;CleanInstall=$true;HashesMatch=$true;ActualExeActivationWindow=$true;UniversalRepairSucceeded=$true;ExistingPetProtected=$true;UnrecognizedInstallationProtected=$true;BackupBytesPreserved=$true;ProductionPublished=$false}|ConvertTo-Json|Set-Content release-evidence/install.json
$global:LASTEXITCODE=0
Write-Output 'PASS R3 clean installation and safe repair of universal product; PET, unrecognized edition and data preserved'
