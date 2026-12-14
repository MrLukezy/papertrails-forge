# 为已验收的小游戏包生成新版微信原生预览码，避免误用上次的预览图。
param([string]$Cli='C:\Lukezy\WeChatDev\微信web开发者工具\cli.bat')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$project=Join-Path $root 'dist\wechat'
if (-not (Test-Path -LiteralPath $Cli -PathType Leaf)) { throw "未找到微信开发者工具 $Cli" }
foreach ($file in 'game.js','game.json','project.config.json','open-data\index.js') {
  if (-not (Test-Path -LiteralPath (Join-Path $project $file) -PathType Leaf)) {throw "缺少 $file，请先运行 npm run build:wx"}
}
$tag=Get-Date -Format 'yyyyMMdd-HHmmss'
$png=Join-Path $root "dist\wechat-$tag.png"
$meta=Join-Path $root "dist\info-$tag.json"
& $Cli preview --project $project --qr-format image --qr-output $png --info-output $meta
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $png -PathType Leaf)) { throw '开发者工具未生成本次预览码，保留已有文件。' }
if ((Get-Item -LiteralPath $png).Length -lt 300) {throw '预览图大小异常'}
Write-Output $png
