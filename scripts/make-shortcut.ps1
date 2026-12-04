# 在桌面建立「TRACE」捷徑，指向 啟動 TRACE.cmd
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root '啟動 TRACE.cmd'
$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop 'TRACE.lnk'
$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut($lnk)
$s.TargetPath = $target
$s.WorkingDirectory = $root
$s.Description = 'TRACE - AI Creative Studio'
$s.IconLocation = (Join-Path $root 'scripts\trace.ico') + ',0'
$s.Save()
Write-Output "已建立捷徑: $lnk"