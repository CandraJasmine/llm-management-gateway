# Uji coba request LLM Gateway via PowerShell
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "MENGUJI REQUEST KE LLM GATEWAY DENGAN BEARER TOKEN..." -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

$token = "13|1Y52Db0JYPehzhXuKZqXEK1PjdtadJDojixKCn9zcabd3dab"
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type"  = "application/json"
    "Accept"        = "application/json"
}
$body = @{
    model = "qwen2.5:3b"
    messages = @(
        @{
            role = "user"
            content = "Halo, siapa kamu?"
        }
    )
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/llm/chat" -Method POST -Headers $headers -Body $body
    Write-Host "STATUS: 200 OK (BERHASIL!)" -ForegroundColor Green
    Write-Host ""
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================================" -ForegroundColor Cyan

