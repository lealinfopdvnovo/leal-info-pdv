$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows runner required'}
$app=Join-Path $env:ProgramFiles 'LEAL INFO PDV'
$data=Join-Path $env:LOCALAPPDATA 'LEAL INFO PDV'
if((Test-Path $app) -or (Test-Path $data)){throw 'Runner is not clean'}
$setup=(Resolve-Path release-output/Leal_Info_PDV_Setup_Universal.exe).Path
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(120000) -or $p.ExitCode -ne 0){throw 'Normal clean installation failed'}
$hashes=Get-Content release-evidence/payload-hashes.json -Raw|ConvertFrom-Json -AsHashtable
foreach($entry in $hashes.GetEnumerator()){if((Get-FileHash (Join-Path $app $entry.Key)).Hash.ToLowerInvariant() -ne $entry.Value){throw ('Installed file differs: '+$entry.Key)}}
if((Test-Path "$app/Extensions") -or (Test-Path "$app/.qa-test-only")){throw 'Unexpected PET or QA marker'}
$exe=Join-Path $app 'LealInfoPDV.exe';$p=Start-Process $exe -PassThru
try{
 $deadline=(Get-Date).AddSeconds(30)
 do{$p.Refresh();if($p.HasExited){throw 'Clean app closed before activation'};Start-Sleep -Milliseconds 100}while($p.MainWindowHandle -eq 0 -and (Get-Date) -lt $deadline)
 if($p.MainWindowTitle -notmatch 'Ativa'){throw ('Expected actual activation screen, observed: '+$p.MainWindowTitle)}
 if(!$p.CloseMainWindow() -or !$p.WaitForExit(15000)){throw 'Activation window did not close cleanly'}
}finally{if(!$p.HasExited){$p.Kill();$p.WaitForExit()};$p.Dispose()}
$sentinel=Join-Path $app 'backup-preservar.db';[IO.File]::WriteAllText($sentinel,'SYNTHETIC BACKUP - PRESERVE')
$before=(Get-FileHash $sentinel).Hash;$core=(Get-FileHash $exe).Hash
$p=Start-Process $setup -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -PassThru
if(!$p.WaitForExit(30000) -or $p.ExitCode -eq 0){throw 'Existing installation was not protected'}
if((Get-FileHash $sentinel).Hash -ne $before -or (Get-FileHash $exe).Hash -ne $core){throw 'Reinstallation changed existing files'}
@{Passed=$true;NormalDirectory=$true;NoQaIsolation=$true;CleanInstall=$true;HashesMatch=$true;ActualExeActivationWindow=$true;ExistingInstallRefused=$true;BackupBytesPreserved=$true;ProductionPublished=$false}|ConvertTo-Json|Set-Content release-evidence/install.json
$global:LASTEXITCODE=0
Write-Output 'PASS normal Windows installer, actual EXE activation screen and preservation of existing installation'
