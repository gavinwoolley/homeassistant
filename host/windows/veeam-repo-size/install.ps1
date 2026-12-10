$ErrorActionPreference = "Stop"
$installDir = "C:\Program Files\veeam-repo-size"
$script = Join-Path $installDir "veeam-repo-size.ps1"

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "veeam-repo-size.ps1") -Destination $script -Force

$svcKey = "HKLM:\SYSTEM\CurrentControlSet\Services\windows_exporter"
$imagePath = (Get-ItemProperty -Path $svcKey).ImagePath
if ($imagePath -match '--collectors\.enabled[ =]"?([^" ]+)"?' -and ($Matches[1] -split ',') -notcontains 'textfile') {
    $list = $Matches[1]
    $imagePath = $imagePath.Replace($list, "$list,textfile")
    Set-ItemProperty -Path $svcKey -Name ImagePath -Value $imagePath
    Restart-Service windows_exporter
    Write-Host "windows_exporter: textfile collector enabled"
}

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Days 3650)
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -StartWhenAvailable -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName "veeam-repo-size" -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null

Start-ScheduledTask -TaskName "veeam-repo-size"
Start-Sleep -Seconds 15
(Invoke-WebRequest -UseBasicParsing http://localhost:9182/metrics).Content -split "`n" | Where-Object { $_ -like "veeam_*" }
