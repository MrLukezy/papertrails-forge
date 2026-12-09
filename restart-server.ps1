# 重启纸径 · 墨潮 静态服务（端口 8806）
$root = "D:\lukezy\deepseek_harness\chat\papertrails-forge"
$oldPid = Get-Content "$root\logs\server.pid" -ErrorAction SilentlyContinue
if ($oldPid) { Stop-Process -Id $oldPid -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 600 }
$proc = Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "tools\server.mjs","8806" `
  -WorkingDirectory $root -RedirectStandardOutput "$root\logs\server.out.log" `
  -RedirectStandardError "$root\logs\server.err.log" -WindowStyle Hidden -PassThru
$proc.Id | Out-File -Encoding ascii "$root\logs\server.pid"
Start-Sleep -Seconds 1.5
"started pid $($proc.Id)"
"http://10.1.21.247:8806/"
