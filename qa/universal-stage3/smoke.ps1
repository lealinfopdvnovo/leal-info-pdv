$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows runner only'}
$setup=(Resolve-Path setup-output/Leal_Info_PDV_Setup_Universal_Homologacao_37.exe).Path
$app=Join-Path $env:ProgramFiles 'LEAL INFO PDV - HOMOLOGACAO 37'
if(Test-Path $app){throw 'Expected clean runner'}
$before=@{}
foreach($r in @((Join-Path $env:LOCALAPPDATA 'LEAL INFO PDV'),(Join-Path $env:ProgramFiles 'LEAL INFO PDV'))){
 if(Test-Path $r){throw 'Runner has unexpected operational installation'}
}
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(120000) -or $p.ExitCode -ne 0){throw 'Clean setup failed'}
$hashes=Get-Content evidence/payload-hashes.json -Raw|ConvertFrom-Json -AsHashtable
foreach($entry in $hashes.GetEnumerator()){
 if((Get-FileHash (Join-Path $app $entry.Key)).Hash.ToLowerInvariant() -ne $entry.Value){throw ('Installed file differs: '+$entry.Key)}
}
$exe=Join-Path $app 'LealInfoPDV.exe'
$p=Start-Process $exe -ArgumentList '--qa-check-isolation' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -ne 0){throw 'Installed executable failed isolation startup'}
$qa=Join-Path $env:LOCALAPPDATA 'LEAL-INFO-QA/UNIVERSAL37-STAGE3'
$diag=Get-Content (Join-Path $qa 'isolamento.json') -Raw|ConvertFrom-Json
if(!$diag.Isolated -or $diag.ProductionUpdates -or !$diag.DatabasePath.StartsWith($qa)){throw 'Isolation failed'}
$sentinel=Join-Path $app 'backup-preservar.db';$bytes=[Text.Encoding]::UTF8.GetBytes('BACKUP TESTE - NAO ALTERAR');[IO.File]::WriteAllBytes($sentinel,$bytes)
$exeHash=(Get-FileHash $exe).Hash
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -eq 0){throw 'Reinstallation should refuse existing installation'}
if((Get-FileHash $exe).Hash -ne $exeHash -or [Convert]::ToHexString([IO.File]::ReadAllBytes($sentinel)) -ne [Convert]::ToHexString($bytes)){throw 'Reinstallation changed existing files'}
foreach($r in @((Join-Path $env:LOCALAPPDATA 'LEAL INFO PDV'),(Join-Path $env:ProgramFiles 'LEAL INFO PDV'))){if(Test-Path $r){throw 'Operational path was touched'}}
@{Passed=$true;CleanInstallation=$true;InstalledFilesMatch=$true;InstalledExecutableStarted=$true;DataIsolation=$true;ReinstallationRefused=$true;BackupBytesPreserved=$true;ProductionModified=$false;RealChannelsApproved=$false;CommercialReady=$false}|ConvertTo-Json|Set-Content evidence/setup-smoke.json
Write-Output 'PASS Windows clean installation, installed startup, integrity and refusal of destructive reinstallation'
# The rejected second installer intentionally returns nonzero; all assertions above passed.
$global:LASTEXITCODE=0
