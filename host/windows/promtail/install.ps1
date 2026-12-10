param(
    [string]$Version = "3.6.11",
    [string]$Instance = $env:COMPUTERNAME.ToLower()
)
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$bin  = "C:\Program Files\promtail"
$data = "C:\ProgramData\promtail"
$exe  = Join-Path $bin "promtail.exe"
New-Item -ItemType Directory -Force $bin, $data | Out-Null

if (Get-Service promtail -ErrorAction SilentlyContinue) {
    Stop-Service promtail -ErrorAction SilentlyContinue
    & sc.exe delete promtail | Out-Null
}
if (Get-ScheduledTask -TaskName promtail -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName promtail }
Get-Process promtail -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

$installed = if (Test-Path $exe) { (& $exe -version 2>&1 | Out-String) } else { "" }
if ($installed -notmatch "version $([regex]::Escape($Version)) ") {
    $zip = Join-Path $env:TEMP "promtail-$Version.zip"
    $tmp = Join-Path $env:TEMP "promtail-$Version"
    Invoke-WebRequest "https://github.com/grafana/loki/releases/download/v$Version/promtail-windows-amd64.exe.zip" -OutFile $zip -UseBasicParsing
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
    Move-Item (Join-Path $tmp "promtail-windows-amd64.exe") $exe -Force
    Remove-Item $zip, $tmp -Recurse -Force
}

$template = Get-Content (Join-Path $PSScriptRoot "promtail.yaml") -Raw
if (-not (Get-WinEvent -ListLog "Veeam Agent" -ErrorAction SilentlyContinue)) {
    $template = $template -replace "(?s)  # veeam-begin.*?  # veeam-end\r?\n", ""
}
$template -replace "__INSTANCE__", $Instance | Set-Content (Join-Path $data "promtail.yaml") -Encoding ascii

if (-not (Get-NetFirewallRule -Name promtail-http -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name promtail-http -DisplayName "Promtail metrics (9080)" -Protocol TCP -LocalPort 9080 -Action Allow | Out-Null
}

$action    = New-ScheduledTaskAction -Execute $exe -Argument "-config.file=`"$data\promtail.yaml`"" -WorkingDirectory $data
$trigger   = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings  = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 `
    -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
Register-ScheduledTask -TaskName promtail -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName promtail
Start-Sleep -Seconds 10
Get-ScheduledTask -TaskName promtail | Select-Object TaskName, State
(Invoke-WebRequest "http://localhost:9080/ready" -UseBasicParsing).Content
