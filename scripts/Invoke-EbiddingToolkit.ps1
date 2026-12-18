<#
.SYNOPSIS
Chạy trọn bộ công cụ thẩm định E-HSDT trên Hệ thống mạng đấu thầu quốc gia (muasamcong.mpi.gov.vn).

.DESCRIPTION
Thực thi lần lượt ebidding_evaluator.py, bid_bond_calculator.ts và ehsdt_checklist_exporter.js
để kiểm tra điều kiện tiên quyết, bảo lãnh dự thầu, năng lực tài chính và biên bản NĐ 30/2020.

.PARAMETER InputJson
Đường dẫn file JSON dữ liệu gói thầu E-HSDT. Mặc định dùng templates/sample-ehsdt-package.json.

.PARAMETER OutputHtml
Đường dẫn tùy chọn để xuất biên bản rà soát HTML theo thể thức NĐ 30/2020/NĐ-CP.
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$InputJson,

    [Parameter()]
    [string]$OutputHtml
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir

if ([string]::IsNullOrWhiteSpace($InputJson)) {
    $InputJson = Join-Path $RootDir "templates\sample-ehsdt-package.json"
}

$PythonExe = "python"
if (-not (Get-Command $PythonExe -ErrorAction SilentlyContinue)) {
    $FallbackPy = Join-Path $env:LOCALAPPDATA "Programs\Python\Python312\python.exe"
    if (Test-Path $FallbackPy) {
        $PythonExe = $FallbackPy
    }
}

Write-Host "[1/3] Thẩm định E-HSDT (GO / NO-GO)..." -ForegroundColor Cyan
& $PythonExe (Join-Path $ScriptDir "ebidding_evaluator.py") $InputJson
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

Write-Host "[2/3] Tính toán bảo lãnh dự thầu & bảo đảm thực hiện hợp đồng..." -ForegroundColor Cyan
& node (Join-Path $ScriptDir "bid_bond_calculator.ts") --package-price 5000000000 --bid-price 4750000000 --validity-days 90 --items-file $InputJson
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

Write-Host "[3/3] Kiểm tra danh mục đóng thầu & thể thức NĐ 30/2020..." -ForegroundColor Cyan
$ExporterArgs = @((Join-Path $ScriptDir "ehsdt_checklist_exporter.js"), $InputJson)
if (-not [string]::IsNullOrWhiteSpace($OutputHtml)) {
    $ExporterArgs += @("--output-html", $OutputHtml)
}
& node @ExporterArgs
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}
