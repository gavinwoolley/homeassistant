# Called by qBittorrent "Run external program on torrent finished":
#   powershell.exe -ExecutionPolicy Unrestricted -File C:\Code\HomeAssistant\scripts\Post-ToHomeAssistantTTS.ps1 -Name "%N"
# Token comes from $env:HA_TOKEN, else scripts\.ha_token (gitignored).
param(
    [string]$Name
)

$Token = $env:HA_TOKEN
if (-not $Token) {
    $Token = (Get-Content -Raw (Join-Path $PSScriptRoot ".ha_token")).Trim()
}

$root = "https://home.example.com:8123/"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$JSON = @{
    "notification_id" = "$(Get-Random -Maximum 1000)"
    "title"           = "qBittorrent Download Complete"
    "message"         = "$Name download complete"
} | ConvertTo-Json

Invoke-WebRequest -Uri "$($root)api/services/persistent_notification/create" -Body $JSON -ContentType "application/json" -Headers @{ 'Authorization' = "Bearer $Token" } -Method Post -UseBasicParsing | Out-Null
