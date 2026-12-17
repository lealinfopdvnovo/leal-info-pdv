param([string]$Core,[string]$Helper,[string]$Pet,[string]$Native)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Isolated runner required'}
$id=[guid]::NewGuid().ToString('N')
$folder=Join-Path $env:ProgramFiles "Leal014-QA-$id"
$app=Join-Path $folder 'LealInfoPDV.exe'
$key='LealInfoPDV.Notificador.'+[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($app.ToUpperInvariant()))).Substring(0,16)
$agentFolder=Join-Path $env:LOCALAPPDATA "LealInfoPDV\Notificador\$key"
$config=Join-Path $agentFolder 'agent.ini'
$reg='HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$helperKey="LealInfoPDV.PetOffer014.$key"
$nativeProcess=$null; $helperProcess=$null
try{
  New-Item -ItemType Directory -Force (Join-Path $folder 'Extensions\PET'), $agentFolder | Out-Null
  Copy-Item $Core (Join-Path $folder 'LealInfoPDV.dll')
  Copy-Item $Helper $app
  Copy-Item (Join-Path $Pet '*') (Join-Path $folder 'Extensions\PET')
  $agent=Join-Path $agentFolder 'LealInfoPDV.Notificador.exe'
  Copy-Item $Native $agent
  $target=Join-Path $agentFolder 'pet-offer-014\qa-startup'
  New-Item -ItemType Directory -Force $target | Out-Null
  $exe=Join-Path $target 'LealInfoPDV.PetOffer014.exe'
  Copy-Item $Helper $exe
  if((Get-FileHash $exe).Hash -ne (Get-FileHash $Helper).Hash){throw 'Helper integrity'}
  @('[Notifier]','Identity=014','Route=GLOBAL','PetUpdatesEnabled=1',"Application=$app","Agent=$agent","StartupKey=$key") | Set-Content $config -Encoding Unicode
  @('[Notifier]','Identity=014','Version=1.9',('Sha256='+('b'*64)),('Expires='+[DateTimeOffset]::UtcNow.AddMinutes(2).ToUnixTimeSeconds())) | Set-Content (Join-Path $agentFolder 'offer.ini') -Encoding Unicode
  if(!(Test-Path $reg)){New-Item -Path $reg -Force | Out-Null}
  $nativeCommand='"'+$agent+'" --config "'+$config+'"'
  $helperCommand='"'+$exe+'" --startup'
  New-ItemProperty -Path $reg -Name $key -Value $nativeCommand -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $reg -Name $helperKey -Value $helperCommand -PropertyType String -Force | Out-Null
  $stored=(Get-ItemPropertyValue -Path $reg -Name $helperKey)
  if($stored -ne $helperCommand -or $stored.Length -gt 260){throw 'Startup command invalid'}
  # Launch the precise registered helper command before native notifier: normal logon order is arbitrary.
  $helperProcess=Start-Process -FilePath $exe -ArgumentList '--startup' -PassThru
  Start-Sleep -Seconds 2
  $nativeProcess=Start-Process -FilePath $agent -ArgumentList ('--config "'+$config+'"') -PassThru
  $lock=Join-Path $agentFolder 'pet-offer-014.lock'
  $deadline=(Get-Date).AddSeconds(35)
  do{
    Start-Sleep -Milliseconds 500
    $helperProcess.Refresh();$nativeProcess.Refresh()
    if($helperProcess.HasExited -or $nativeProcess.HasExited){throw 'Startup process prematurely exited'}
    $held=$false
    if(Test-Path $lock){try{$f=[IO.File]::Open($lock,'Open','ReadWrite','None');$f.Dispose()}catch [IO.IOException]{$held=$true}}
  }until($held -or (Get-Date) -ge $deadline)
  if(!$held){throw 'Startup helper did not enter actual Run path'}
  Start-Sleep -Seconds 5
  $helperProcess.Refresh()
  if($helperProcess.HasExited -or (Get-Process LealInfoPDV -ErrorAction SilentlyContinue)){throw 'Helper not independent of closed PDV'}
  Write-Host 'PASS actual helper --startup, native notifier and lock, closed PDV, arbitrary process order (isolated Windows; no real reboot or license)'
  Stop-Process -Id $nativeProcess.Id -Force
  if(!$helperProcess.WaitForExit(15000)){throw 'Helper failed to exit after native notifier stopped'}
  Write-Host 'PASS helper follows native notifier lifecycle'
}finally{
  foreach($p in @($nativeProcess,$helperProcess)){if($p){$p.Refresh();if(!$p.HasExited){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue}}}
  Remove-ItemProperty -Path $reg -Name $key -ErrorAction SilentlyContinue
  Remove-ItemProperty -Path $reg -Name $helperKey -ErrorAction SilentlyContinue
  Remove-Item $folder,$agentFolder -Recurse -Force -ErrorAction SilentlyContinue
}
