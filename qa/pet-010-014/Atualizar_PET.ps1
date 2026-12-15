param([string]$ExpectedSid='')
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
function Info([string]$message){[void][Windows.Forms.MessageBox]::Show($message,'LEAL INFO PDV - Atualizacao PET')}
try{
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 if($ExpectedSid -and $ExpectedSid -ne $sid){throw 'Use a mesma conta do Windows que executa o PDV.'}
 $principal=[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
 if(-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
  $params=@('-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+$PSCommandPath+'"'),'-ExpectedSid',$sid)
  Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -Verb RunAs -ArgumentList $params
  exit 0
 }
 $here=$PSScriptRoot
 $zip=Join-Path $here 'LEAL_INFO_PDV_V10_473_UPDATE.zip'
 $worker=Join-Path $here 'worker.ps1'
 $zipHash='B7780603B8C6718699EF2F36798B6E5CEB2FE2C3225D7DD539B673A34C2F90DF'
 $workerHash='__WORKER_SHA__'
 if((Get-FileHash -LiteralPath $zip).Hash -ne $zipHash -or (Get-FileHash -LiteralPath $worker).Hash -ne $workerHash){throw 'Arquivo de atualizacao nao confere. Baixe novamente.'}
 $expected=@{'LealInfoPDV.exe'='2B3A1BC9F14D5F0340C3D0E0E848968EB87A9F4D406930C2A9780B528B773F34';'LealInfoPDV.dll'='5B0BA516D8CB4FC963121D081824F022E4F9A139439589A7D4C26424556D5DE1';'LealInfoPDV.deps.json'='02231B540836EBA582EE88787BC0CD3B2BC340FC5FEA010A942E8C93BCDF5517'}
 $matches=@(Get-Process -Name LealInfoPDV -ErrorAction SilentlyContinue|Where-Object{
  $_.Path -and (Test-Path (Join-Path (Split-Path $_.Path) 'LealInfoPDV.dll')) -and (Get-FileHash (Join-Path (Split-Path $_.Path) 'LealInfoPDV.dll')).Hash -eq $expected['LealInfoPDV.dll']
 })
 if($matches.Count -ne 1){throw 'Abra somente o PDV universal original R4 (10.471). Esta atualizacao nunca modifica a GLOBAL 10.470.'}
 $pdv=$matches[0];$app=Split-Path $pdv.Path
 foreach($name in $expected.Keys){
  if((Get-FileHash -LiteralPath (Join-Path $app $name)).Hash -ne $expected[$name]){throw "Arquivo original incompatível: $name"}
 }
 $pid0=$pdv.Id;$started=$pdv.StartTime.ToUniversalTime().Ticks
 $answer=[Windows.Forms.MessageBox]::Show('Confirme que este e o PDV 010 ou 014. Feche o caixa ou finalize suas operacoes. Depois feche o PDV normalmente e clique OK para atualizar. A GLOBAL 10.470 nao sera tocada.','Atualizacao exclusiva 010 / 014',[Windows.Forms.MessageBoxButtons]::OKCancel,[Windows.Forms.MessageBoxIcon]::Information)
 if($answer -ne [Windows.Forms.DialogResult]::OK){exit 0}
 $pdv.Refresh()
 if(-not $pdv.HasExited){throw 'O PDV ainda esta aberto. Feche normalmente e execute a atualizacao de novo.'}
 $nonce=[Guid]::NewGuid().ToString('N')
 & (Join-Path $PSHOME 'powershell.exe') -NoProfile -ExecutionPolicy Bypass -File $worker -Mode PrepareApply -App $app -Package $zip -Sha256 $zipHash -Version '10.473' -Channel GLOBAL -PreviousPid $pid0 -PreviousStarted $started -Nonce $nonce
 if($LASTEXITCODE){throw 'Atualizacao nao confirmada. O atualizador original executa a recuperacao; confira o PDV antes de nova tentativa.'}
 if((Get-FileHash -LiteralPath (Join-Path $app 'LealInfoPDV.dll')).Hash -ne '0FD7AB50859898F0E3E999AF19AAD92B097A12DDF86EADA5D6896808C3CDF008'){throw 'Hash final incompatível.'}
 Info 'Atualizacao aplicada. Feche e abra o PDV uma vez para carregar o PET autorizado. Sem reinstalar e sem apagar dados.'
}catch{Info $_.Exception.Message;exit 1}
