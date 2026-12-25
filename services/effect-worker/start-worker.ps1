# Turns this laptop into a worker: cuts the background out for the phones in a room.
# Double-click start-worker.cmd, or: powershell -File start-worker.ps1 [-Main] [-NewKey]
param(
    # Production instead of staging. Needs a key made for potoo-main.
    [switch]$Main,
    # Forget the saved key and ask again.
    [switch]$NewKey
)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Set-Location $PSScriptRoot

$site = if ($Main) { "main" } else { "staging" }
$url = if ($Main) { "https://potoo-app.vercel.app" } else { "https://potoo-staging.vercel.app" }
$home_ = Join-Path $HOME ".potoo"
$keyFile = Join-Path $home_ "worker-$site.key"
$venv = Join-Path $HOME "potoo-effect-venv"
$python = Join-Path $venv "Scripts\python.exe"
$model = "models\selfie_segmenter.tflite"
$modelUrl = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite"
$modelHash = "191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b"

function Stop-With([string]$text) {
    Write-Host "`n$text" -ForegroundColor Red
    exit 1
}
function Invoke-Checked([string]$what, [scriptblock]$work) {
    & $work
    if ($LASTEXITCODE -ne 0) { Stop-With "$what không được. Chụp màn hình này gửi Dũng." }
}

# Python and its packages, once.
if (-not (Test-Path $python)) {
    if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
        Stop-With "Máy chưa có Python. Cài ở https://www.python.org/downloads/ (nhớ tick 'Add python.exe to PATH'), rồi chạy lại."
    }
    Write-Host "Lần đầu: đang cài thư viện, mất vài phút..." -ForegroundColor Cyan
    Invoke-Checked "Tạo môi trường Python" { python -m venv $venv }
}
if (-not (Test-Path (Join-Path $venv "Lib\site-packages\livekit"))) {
    Invoke-Checked "Cài thư viện" { & $python -m pip install --quiet --disable-pip-version-check -r requirements.txt }
}

# The model, and only the one we tested.
if (-not (Test-Path $model)) {
    New-Item -ItemType Directory -Force (Split-Path $model) | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing $modelUrl -OutFile $model
}
if ((Get-FileHash $model -Algorithm SHA256).Hash -ne $modelHash) {
    Remove-Item $model
    Stop-With "File model tải về bị sai. Chạy lại để tải lần nữa."
}

# The key: typed once, then kept encrypted so that only this Windows account can read it.
if ($NewKey -and (Test-Path $keyFile)) { Remove-Item $keyFile }
if (Test-Path $keyFile) {
    $secure = Get-Content $keyFile | ConvertTo-SecureString
} else {
    Write-Host "Dán khoá worker của máy này (bắt đầu bằng wk_), chữ sẽ không hiện ra:" -ForegroundColor Cyan
    $secure = Read-Host -AsSecureString
}
$key = [Net.NetworkCredential]::new("", $secure).Password.Trim()
if ($key -notmatch "^wk_[0-9a-f]{48}$") {
    if (Test-Path $keyFile) { Remove-Item $keyFile }
    Stop-With "Khoá không đúng dạng. Cần khoá wk_... mà lệnh create-worker-key in ra, không phải secret key của Supabase."
}
New-Item -ItemType Directory -Force $home_ | Out-Null
ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $keyFile

# No sleep while this window is open. The lid still counts: leave it up.
Add-Type -Namespace Potoo -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
[void][Potoo.Power]::SetThreadExecutionState([uint32]2147483649)

$env:POTOO_URL = $url
$env:WORKER_KEY = $key
$env:PYTHONUNBUFFERED = "1"
$key = $null

Write-Host "`nWorker cho $url" -ForegroundColor Green
Write-Host "Xem máy đang chạy: $url/cluster (cần đăng nhập)"
Write-Host "Để cửa sổ này mở, cắm sạc, đừng gập máy. Dừng: Ctrl+C.`n"
$ErrorActionPreference = "Continue"
try {
    while ($true) {
        # Google's libraries talk a lot; our own lines start with the date.
        & $python -m potoo_worker.main 2>&1 | ForEach-Object { "$_" } |
            Where-Object { $_ -match "^\d{4}-\d\d-\d\d |Error|Thiếu" } | ForEach-Object { Write-Host $_ }
        if ($LASTEXITCODE -eq 2) {
            Remove-Item $keyFile -ErrorAction SilentlyContinue
            Write-Host "`nServer không nhận khoá này: sai khoá, đã bị thu, hoặc là khoá của môi trường khác. Chạy lại để nhập khoá mới." -ForegroundColor Red
            break
        }
        Write-Host "Worker dừng, 5 giây nữa tự chạy lại..." -ForegroundColor Yellow
        Start-Sleep 5
    }
} finally {
    [void][Potoo.Power]::SetThreadExecutionState([uint32]2147483648)
    Remove-Item Env:WORKER_KEY -ErrorAction SilentlyContinue
}
