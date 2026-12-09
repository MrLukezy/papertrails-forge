# 把纸径 · 墨潮 发布到腾讯云（nginx 静态站点，默认 8090）
# 用法: powershell -File tools/deploy.ps1
#   可选: -Target ubuntu@43.143.254.153 -Port 8090
param(
  [string]$Target = 'ubuntu@43.143.254.153',
  [int]$Port = 8090,
  [string]$WebRoot = '/var/www/papertrails-forge'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$pkg = Join-Path $env:TEMP 'papertrails-forge.tar.gz'

Write-Host "== 打包 $root"
$files = @('index.html', 'js', 'vendor')
if (Test-Path $pkg) { Remove-Item $pkg -Force }
Push-Location $root
try {
  tar -czf $pkg @files
} finally {
  Pop-Location
}
$size = [math]::Round((Get-Item $pkg).Length / 1KB, 1)
Write-Host "== 上传 $size KB -> $Target"

# scp 走二进制，比管道更稳
scp -q $pkg "${Target}:/tmp/ptdeploy.tar.gz"
$local = (Get-FileHash $pkg -Algorithm SHA256).Hash.ToLower()
$remote = (ssh $Target "sha256sum /tmp/ptdeploy.tar.gz | cut -d' ' -f1").Trim()
if ($local -ne $remote) { throw "上传校验失败 local=$local remote=$remote" }

Write-Host "== 解包到 $WebRoot"
ssh $Target "sudo mkdir -p $WebRoot && sudo rm -rf $WebRoot/* && sudo tar -xzf /tmp/ptdeploy.tar.gz -C $WebRoot && sudo chown -R ubuntu:ubuntu $WebRoot && rm -f /tmp/ptdeploy.tar.gz && echo files: && sudo find $WebRoot -type f | wc -l"

Write-Host "== 校验 nginx 配置并重载"
ssh $Target "sudo nginx -t 2>&1 | tail -2 && sudo systemctl reload nginx && systemctl is-active nginx"

Write-Host "== 线上自检"
$http = (ssh $Target "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$Port/").Trim()
if ($http -ne '200') { throw "线上返回 $http" }
Write-Host "== 完成：http://43.143.254.153:$Port/"