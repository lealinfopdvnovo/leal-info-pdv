param([Parameter(Mandatory)][string] $InstallPath, [switch] $Uninstall)

$ErrorActionPreference = 'Stop'
$app = [IO.Path]::GetFullPath($InstallPath).TrimEnd('\')
$exe = Join-Path $app 'LealInfoPDV.exe'
$hash = [Security.Cryptography.SHA256]::Create()
try {
    $bytes = $hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($exe.ToUpperInvariant()))
    $installBytes = $hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($app.ToUpperInvariant()))
    $recovery = 'LealInfoPDV-PetRecovery-' + [BitConverter]::ToString($installBytes).Replace('-', '').Substring(0, 16)
    $key = 'LealInfoPDV.Notificador.' + [BitConverter]::ToString($bytes).Replace('-', '').Substring(0, 16)
} finally { $hash.Dispose() }

$agentPattern = '\\LealInfoPDV\\Notificador\\' + [regex]::Escape($key) +
    '\\[0-9A-F]{64}\\LealInfoPDV\.Notificador\.exe$'
$localAgents = @((Join-Path $app 'Notifier.exe'), (Join-Path $app 'LealInfoPDV.Notificador.exe'))
$lia = Join-Path $app 'LIC-AI\LicAi.exe'
$names = "Name='LealInfoPDV.exe' OR Name='Notifier.exe' OR Name='LealInfoPDV.Notificador.exe' OR Name='LicAi.exe'"

# Close the PDV first. An active sale can keep the window open and cancel removal.
$running = @(Get-CimInstance Win32_Process -Filter $names)
foreach ($item in $running | Where-Object ExecutablePath -EQ $exe) {
    $process = Get-Process -Id $item.ProcessId -ErrorAction SilentlyContinue
    if ($null -eq $process -or $process.HasExited -or $process.Path -ne $exe) { continue }
    [void] $process.CloseMainWindow()
    if (!$process.WaitForExit(15000)) {
        throw 'Feche o PDV antes de continuar.'
    }
}

foreach ($item in Get-CimInstance Win32_Process -Filter $names) {
    $path = $item.ExecutablePath
    if (!$path -or ($path -ne $lia -and $path -notin $localAgents -and $path -notmatch $agentPattern)) { continue }
    $process = Get-Process -Id $item.ProcessId -ErrorAction SilentlyContinue
    if ($null -eq $process -or $process.HasExited -or $process.Path -ne $path) { continue }
    [void] $process.CloseMainWindow()
    if (!$process.WaitForExit(2000)) {
        $process.Kill()
        if (!$process.WaitForExit(5000)) { throw 'Não foi possível encerrar um processo desta instalação.' }
    }
}

if ($Uninstall) {
    $task = Get-ScheduledTask -TaskName $recovery -TaskPath '\' -ErrorAction SilentlyContinue
    if ($task) {
        Disable-ScheduledTask -InputObject $task | Out-Null
        if ($task.State -eq 'Running') { Stop-ScheduledTask -InputObject $task }
        Unregister-ScheduledTask -InputObject $task -Confirm:$false
    }
    foreach ($profile in Get-ChildItem Registry::HKEY_USERS | Where-Object PSChildName -Match '^S-1-(?:[0-9]+-)+[0-9]+$') {
        $run = Join-Path $profile.PSPath 'Software\Microsoft\Windows\CurrentVersion\Run'
        if (Test-Path $run) {
            $entry = Get-ItemProperty -LiteralPath $run -Name $key -ErrorAction SilentlyContinue
            if ($entry -and $entry.$key) { Remove-ItemProperty -LiteralPath $run -Name $key }
        }
    }
}
