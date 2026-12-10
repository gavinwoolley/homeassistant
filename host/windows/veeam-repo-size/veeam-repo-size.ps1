param(
    [string[]]$Repository = @("D:\Backup", "D:\VeeamBackup"),
    [string]$OutDir = "C:\Program Files\windows_exporter\textfile_inputs"
)

$ErrorActionPreference = "Stop"
$epoch = [DateTime]'1970-01-01'
function ConvertTo-Unix([DateTime]$t) { [int64]($t.ToUniversalTime() - $epoch).TotalSeconds }
function ConvertTo-LabelValue([string]$s) { $s -replace '\\', '\\' -replace '"', '\"' }

$chains = @()
foreach ($root in $Repository) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    foreach ($vbm in Get-ChildItem -LiteralPath $root -Recurse -File -Filter *.vbm) {
        $dir = $vbm.Directory
        $files = @(Get-ChildItem -LiteralPath $dir.FullName -File)
        $full = @($files | Where-Object { $_.Extension -eq ".vbk" })
        $incr = @($files | Where-Object { $_.Extension -eq ".vib" -or $_.Extension -eq ".vrb" })
        $server = if ($dir.Name -match '(?i)server\d+') { $Matches[0].ToLower() } else { ($dir.Name.ToLower() -replace '[^a-z0-9]+', '_') }
        $chains += [pscustomobject]@{
            Server      = $server
            Chain       = $dir.Name
            Path        = $dir.FullName
            FullBytes   = [int64](($full | Measure-Object Length -Sum).Sum)
            IncrBytes   = [int64](($incr | Measure-Object Length -Sum).Sum)
            Points      = $full.Count + $incr.Count
            LastWrite   = ($files | Measure-Object LastWriteTime -Maximum).Maximum
        }
    }
}

$current = @{}
foreach ($g in $chains | Group-Object Server) {
    $current[$g.Name] = ($g.Group | Sort-Object LastWrite -Descending | Select-Object -First 1).Path
}

$bytes = New-Object System.Collections.Generic.List[string]
$points = New-Object System.Collections.Generic.List[string]
$writes = New-Object System.Collections.Generic.List[string]
foreach ($c in $chains) {
    $labels = 'source_server="{0}",chain="{1}",path="{2}",current="{3}"' -f $c.Server, (ConvertTo-LabelValue $c.Chain), (ConvertTo-LabelValue $c.Path), ($current[$c.Server] -eq $c.Path).ToString().ToLower()
    $bytes.Add("veeam_backup_chain_bytes{$labels,type=`"full`"} $($c.FullBytes)")
    $bytes.Add("veeam_backup_chain_bytes{$labels,type=`"incremental`"} $($c.IncrBytes)")
    $points.Add("veeam_backup_chain_restore_points{$labels} $($c.Points)")
    $writes.Add("veeam_backup_chain_last_write_timestamp_seconds{$labels} $(ConvertTo-Unix $c.LastWrite)")
}

$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("# HELP veeam_backup_chain_bytes Bytes on disk per Veeam backup chain, split into full (.vbk) and incremental (.vib/.vrb) files.")
$lines.Add("# TYPE veeam_backup_chain_bytes gauge")
$lines.AddRange($bytes)
$lines.Add("# HELP veeam_backup_chain_restore_points Backup files (restore points) in each chain.")
$lines.Add("# TYPE veeam_backup_chain_restore_points gauge")
$lines.AddRange($points)
$lines.Add("# HELP veeam_backup_chain_last_write_timestamp_seconds Newest file write in each chain.")
$lines.Add("# TYPE veeam_backup_chain_last_write_timestamp_seconds gauge")
$lines.AddRange($writes)
$lines.Add("# HELP veeam_repository_scan_timestamp_seconds When the repository was last measured.")
$lines.Add("# TYPE veeam_repository_scan_timestamp_seconds gauge")
$lines.Add("veeam_repository_scan_timestamp_seconds $(ConvertTo-Unix ([DateTime]::UtcNow))")

$tmp = Join-Path $OutDir "veeam_repository.prom.tmp"
$out = Join-Path $OutDir "veeam_repository.prom"
[IO.File]::WriteAllText($tmp, (($lines -join "`n") + "`n"), (New-Object Text.UTF8Encoding $false))
Move-Item -LiteralPath $tmp -Destination $out -Force
