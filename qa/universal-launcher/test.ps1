$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows runner required'}
New-Item -ItemType Directory evidence -Force|Out-Null
$app=Join-Path $env:ProgramFiles 'LEAL INFO PDV UNIVERSAL'
if(Test-Path $app){throw 'Runner not clean'}
$legacy=Join-Path $env:LOCALAPPDATA 'LealInfoPDV';New-Item -ItemType Directory $legacy -Force|Out-Null
Set-Content "$legacy/network.license" 'SYNTHETIC LEGACY LICENSE PRESERVE'
Set-Content "$legacy/lealinfo.db" 'SYNTHETIC LEGACY DATA PRESERVE'
$before=@{};foreach($n in @('network.license','lealinfo.db')){$before[$n]=(Get-FileHash "$legacy/$n").Hash}
$launcher=(Resolve-Path delivery/INICIAR_LEAL_INFO_PDV.exe).Path
$log=Join-Path ([Environment]::GetFolderPath('Desktop')) 'LEAL_INFO_ABERTURA_R2.txt'
for($attempt=1;$attempt -le 2;$attempt++){
 $p=Start-Process $launcher -PassThru
 if(!$p.WaitForExit(120000) -or $p.ExitCode -ne 0){throw 'Verified launcher failed'}
 $deadline=(Get-Date).AddSeconds(30);$running=$null
 do{
  $running=Get-Process LealInfoPDV -ErrorAction SilentlyContinue|Where-Object {$_.Path -eq "$app/LealInfoPDV.exe" -or $_.Path -eq "$app\LealInfoPDV.exe"}|Select-Object -First 1
  if($running){$running.Refresh();if($running.MainWindowTitle -match 'Ativa'){break}}
  Start-Sleep -Milliseconds 200
 }while((Get-Date) -lt $deadline)
 if(!$running -or $running.MainWindowTitle -notmatch 'Ativa'){throw 'Exact R2 did not show activation'}
 if(!$running.CloseMainWindow() -or !$running.WaitForExit(15000)){throw 'Activation did not close normally'}
}
$shell=New-Object -ComObject WScript.Shell
foreach($folder in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){
 $lnk=Join-Path $folder 'LEAL INFO PDV UNIVERSAL.lnk'
 if(!(Test-Path $lnk) -or $shell.CreateShortcut($lnk).TargetPath -ne "$app\LealInfoPDV.exe"){throw 'Universal shortcut incorrect'}
}
foreach($n in $before.Keys){if((Get-FileHash "$legacy/$n").Hash -ne $before[$n]){throw 'Legacy profile changed'}}
if((Select-String $log -Pattern 'Resultado instalador=').Count -ne 1){throw 'Second launch unnecessarily reinstalled'}
Copy-Item $log evidence/abertura-r2.txt
@{Passed=$true;OriginalR2Reused=$true;CleanInstallByLauncher=$true;ExactR2ActivationWindowTwice=$true;NoReinstallOnSecondLaunch=$true;DesktopAndStartMenuShortcuts=$true;LegacyLicenseAndDataPreserved=$true;PhysicalUserPCConfirmed=$false;ProductionModified=$false}|ConvertTo-Json|Set-Content evidence/result.json
Get-FileHash delivery/*.exe|Select-Object Path,Hash|ConvertTo-Json|Set-Content evidence/hashes.json
