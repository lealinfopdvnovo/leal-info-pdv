$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'Disposable runner required' }
$fixture = Join-Path $env:RUNNER_TEMP 'phase2a-fictitious.json'
$offline = Join-Path $env:RUNNER_TEMP 'phase2a-offline'
$env:PHASE2A_QA_FIXTURE_PATH = $fixture
$env:PHASE2A_QA_OFFLINE_MARKER = $offline
$upgrade = Join-Path $env:RUNNER_TEMP 'phase2a-upgrade'
$env:PHASE2A_QA_UPGRADE_MARKER = $upgrade
$env:PHASE2A_QA_GLOBAL = '1'
$env:PHASE2A_QA_PET = '1'
$env:LEAL_PHASE2A_ORIGIN = 'http://127.0.0.1:7312/'
$hostProcess = Start-Process node -ArgumentList 'fixes/qa/hotmart-phase2a/host.mjs' -PassThru
function Invoke-Probe($exe, $stage) {
    $p = Start-Process $exe -ArgumentList "--phase2a-qa $stage `"$fixture`"" -PassThru
    if (!$p.WaitForExit(35000)) { $p.Kill(); throw "Timeout: $stage" }
    if ($p.ExitCode -ne 0) { throw "Probe failed: $stage" }
}
function Read-Wallet {
    Invoke-RestMethod ($env:LEAL_PHASE2A_ORIGIN + 'qa/phase2a/fixture-wallet')
}
try {
    $deadline = (Get-Date).AddSeconds(20)
    do {
        try { $wallet = Read-Wallet; break }
        catch { if ($hostProcess.HasExited -or (Get-Date) -gt $deadline) { throw }; Start-Sleep -Milliseconds 150 }
    } while ($true)

    New-Item -ItemType Directory phase2a-panel | Out-Null
    python fixes/qa/hotmart-phase2a/prepare.py candidate phase2a-panel --fixture $fixture
    if ($LASTEXITCODE -ne 0) { throw 'Failed to prepare isolated Windows candidate' }
    dotnet publish candidate/LealInfoPDV.csproj -c Release -r win-x64 --self-contained true -o phase2a-build -p:UseSharedCompilation=false
    if ($LASTEXITCODE -ne 0) { throw 'Failed to compile isolated Windows candidate' }
    $exe = (Resolve-Path phase2a-build/LealInfoPDV.exe).Path
    Invoke-Probe $exe 'activation'
    if ((Read-Wallet)[0].petProvisioning -ne 'reserved') { throw 'Activation did not reserve PET' }
    New-Item -ItemType File $offline | Out-Null
    Invoke-Probe $exe 'offline'
    if ((Read-Wallet)[0].petProvisioning -ne 'reserved') { throw 'Offline write escaped' }
    Remove-Item $offline
    Invoke-Probe $exe 'restart'
    $wallet = Read-Wallet
    if ($wallet[0].name -ne 'Razão Social QA' -or $wallet[0].petProvisioning -ne 'pending' -or
        $wallet[1].petProvisioning -eq 'pending') { throw 'Restart did not synchronize the correct customer' }
    New-Item -ItemType File $upgrade | Out-Null
    Invoke-Probe $exe 'upgraded'
    $wallet = Read-Wallet
    if ($wallet[0].plan -ne 'plus' -or $wallet[0].companyName -ne 'Empresa Plus QA' -or
        $wallet[0].name -ne 'Razão Social QA') { throw 'Upgrade did not refresh the token and preserve the saved name' }
    Invoke-Probe $exe 'feeds'
    $profile = Join-Path $env:LOCALAPPDATA 'LealInfoPDV-Universal'
    if (!(Test-Path (Join-Path $profile 'phase2a-company-sync.protected'))) { throw 'QA profile not isolated as expected' }
    Move-Item $profile (Join-Path $env:RUNNER_TEMP 'phase2a-profile-first')
    Invoke-Probe $exe 'activation-second'
    Invoke-Probe $exe 'feeds-second'
    Write-Output 'PASS synthetic activation, durable offline queue and restart, plan selection for both customer identities'
}
finally {
    if (!$hostProcess.HasExited) { Stop-Process -Id $hostProcess.Id }
    Remove-Item $fixture -Force -ErrorAction SilentlyContinue
}
