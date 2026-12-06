$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows runner only'}
$app=Join-Path $env:ProgramFiles 'LEAL INFO PDV - FLUXO DESCARTAVEL'
New-Item -ItemType Directory $app -Force|Out-Null
Copy-Item release-payload/* $app -Recurse -Force
Copy-Item flow-seeder/LealInfoPDV.NetworkTests.dll $app
Set-Content "$app/QA-ISOLATED" 'Disposable runner flow fixture only'
$fixture=Join-Path $env:RUNNER_TEMP 'owner-activation-private.json'
& dotnet exec --depsfile "$app/LealInfoPDV.deps.json" --runtimeconfig "$app/LealInfoPDV.runtimeconfig.json" "$app/LealInfoPDV.NetworkTests.dll" seed $fixture
if($LASTEXITCODE -ne 0){throw 'Fixture activation failed'}
$assembly=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path "$app/LealInfoPDV.dll").Path))
$stream=$assembly.GetManifestResourceStream('TransactionalUpdateWorker');if(!$stream){throw 'Actual worker absent'}
$worker=Join-Path $env:RUNNER_TEMP 'universal-real-worker.ps1';$out=[IO.File]::Create($worker);try{$stream.CopyTo($out)}finally{$stream.Dispose();$out.Dispose()}
$package=Join-Path $env:RUNNER_TEMP 'universal-target.zip'
Compress-Archive flow-target/LealInfoPDV.exe,flow-target/LealInfoPDV.dll,flow-target/LealInfoPDV.deps.json $package
$hash=(Get-FileHash $package).Hash.ToLowerInvariant()
$canary=Join-Path $app 'backup-preservado.db';Set-Content $canary 'SYNTHETIC BACKUP';$canaryHash=(Get-FileHash $canary).Hash
$exe=Join-Path $app 'LealInfoPDV.exe';$initial=Start-Process $exe -PassThru
$nonce=[Guid]::NewGuid().ToString('N');$started=$initial.StartTime.ToUniversalTime().Ticks
function Q([string]$s){return '"'+$s.Replace('"','\"')+'"'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class UniversalFlowWindows {
 delegate bool EnumProc(IntPtr window,IntPtr state);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback,IntPtr state);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint pid);
 [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window,uint message,IntPtr wParam,IntPtr lParam);
 public static void CloseOwnedWindows(int pid){
  EnumWindows((window,state)=>{GetWindowThreadProcessId(window,out var owner);if(owner==pid&&IsWindowVisible(window))PostMessage(window,0x10,IntPtr.Zero,IntPtr.Zero);return true;},IntPtr.Zero);
 }
}
'@
function CloseFixture($p){$end=(Get-Date).AddSeconds(30);do{if($p.HasExited){return};[UniversalFlowWindows]::CloseOwnedWindows($p.Id);Start-Sleep -Milliseconds 200}while((Get-Date) -lt $end);throw 'Fixture did not close cleanly'}
$params=@('-NoProfile','-ExecutionPolicy','Bypass','-File',(Q $worker),'-Mode','PrepareApply','-App',(Q $app),'-Package',(Q $package),'-Sha256',$hash,'-Version','10.470','-PreviousPid',$initial.Id,'-PreviousStarted',$started,'-Nonce',$nonce)
$process=Start-Process powershell.exe -ArgumentList $params -PassThru
try{
 $end=(Get-Date).AddSeconds(45);$ready=Join-Path $app '.pdv-update/prepared.ready'
 do{if($process.HasExited){throw 'Actual worker exited before handoff'};Start-Sleep -Milliseconds 100}while(!(Test-Path $ready) -and (Get-Date) -lt $end)
 if(!(Test-Path $ready)){throw 'Actual update did not prepare backups'}
 CloseFixture $initial
 if(!$process.WaitForExit(150000) -or $process.ExitCode -ne 0){throw 'Actual update/restart did not commit'}
 $state=Get-Content "$app/.pdv-update/journal.json" -Raw|ConvertFrom-Json
 if($state.Phase -ne 'Committed' -or $state.Version -ne '10.470'){throw 'Actual startup health was not confirmed'}
 if(Test-Path "$app/Extensions/PET"){throw 'Universal update installed a customer PET'}
 foreach($p in @(Get-Process LealInfoPDV -ErrorAction SilentlyContinue|Where-Object {$_.Path -eq $exe})){CloseFixture $p}
 & dotnet exec --depsfile "$app/LealInfoPDV.deps.json" --runtimeconfig "$app/LealInfoPDV.runtimeconfig.json" "$app/LealInfoPDV.NetworkTests.dll" verify $fixture
 if($LASTEXITCODE -ne 0){throw 'Activation or backup data lost after actual restart'}
 $protected=@{};foreach($n in @('LealInfoPDV.exe','LealInfoPDV.dll','LealInfoPDV.deps.json')){$protected[$n]=(Get-FileHash "$app/$n").Hash}
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $worker -Mode Prepare -App $app -Package $package -Sha256 $hash -Version 10.470
 if($LASTEXITCODE -ne 0){throw 'Recovery preparation failed'}
 $oldTemp=$env:RUNNER_TEMP;$env:RUNNER_TEMP=$env:ProgramFiles
 try{& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $worker -Mode Apply -App $app -Fault copy-LealInfoPDV.dll;if($LASTEXITCODE -ne 73){throw 'Hard interruption checkpoint not reached'}}finally{$env:RUNNER_TEMP=$oldTemp}
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $worker -Mode Recover -App $app
 if($LASTEXITCODE -ne 0){throw 'Actual recovery failed'}
 $recovered=Get-Content "$app/.pdv-update/journal.json" -Raw|ConvertFrom-Json
 if($recovered.Phase -ne 'Recovered'){throw 'Recovery journal not completed'}
 foreach($n in $protected.Keys){if((Get-FileHash "$app/$n").Hash -ne $protected[$n]){throw 'Recovery changed approved files'}}
 if((Get-FileHash $canary).Hash -ne $canaryHash){throw 'Existing backup changed'}
 @{Passed=$true;ActualApplicationRestart=$true;ActualWorkerCommit=$true;Version='10.470';ActualOwnerLicenseReadOnly=$true;ShippedOriginalKeyUnchanged=$true;LicensePreserved=$true;RestoredDataPreserved=$true;CustomerPetRequired=$false;HardInterruptionRecovered=$true;BackupBytesPreserved=$true;RemoteChannelTested=$false;ProductionPublished=$false}|ConvertTo-Json|Set-Content release-evidence/update-flow.json
 Write-Output 'PASS actual universal application update, restart, activation retention and hard-interruption recovery with original seller key'
}finally{
 foreach($p in @(Get-Process LealInfoPDV -ErrorAction SilentlyContinue|Where-Object {$_.Path -eq $exe})){if(!$p.HasExited){$p.Kill();$p.WaitForExit()}}
 $initial.Dispose();$process.Dispose()
}
$global:LASTEXITCODE=0
