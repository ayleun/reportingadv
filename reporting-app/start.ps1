Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Application de Rapport de Performance" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Demarrage de l'application..." -ForegroundColor Green
Write-Host ""
Write-Host "L'application sera accessible sur:" -ForegroundColor Yellow
Write-Host "http://localhost:4200" -ForegroundColor Yellow
Write-Host ""
Write-Host "Appuyez sur Ctrl+C pour arreter l'application" -ForegroundColor Red
Write-Host ""

# Vérifier si ng est installé
if (!(Get-Command ng -ErrorAction SilentlyContinue)) {
    Write-Host "Angular CLI n'est pas installé. Installation..." -ForegroundColor Yellow
    npm install -g @angular/cli
}

# Démarrer l'application
ng serve --port 4200














































