docker compose up -d
if ($?) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "  Игра запущена по адресу:" -ForegroundColor Green
    Write-Host "  http://localhost:8081" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
}
