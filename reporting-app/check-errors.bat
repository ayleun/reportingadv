@echo off
echo ========================================
echo   Verification des erreurs
echo ========================================
echo.

echo 1. Verification de Node.js...
node --version
if %errorlevel% neq 0 (
    echo ERREUR: Node.js n'est pas installe
    pause
    exit /b 1
)

echo.
echo 2. Verification de npm...
npm --version
if %errorlevel% neq 0 (
    echo ERREUR: npm n'est pas installe
    pause
    exit /b 1
)

echo.
echo 3. Verification d'Angular CLI...
ng version
if %errorlevel% neq 0 (
    echo ERREUR: Angular CLI n'est pas installe
    echo Installation d'Angular CLI...
    npm install -g @angular/cli
)

echo.
echo 4. Verification des dependances...
npm list
if %errorlevel% neq 0 (
    echo ERREUR: Dependances manquantes
    echo Installation des dependances...
    npm install
)

echo.
echo 5. Test de compilation...
ng build --configuration development
if %errorlevel% neq 0 (
    echo ERREUR: Compilation echouee
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Toutes les verifications sont OK !
echo   L'application est prete a etre utilisee
echo ========================================
echo.
echo Pour demarrer l'application, executez:
echo   start.bat
echo ou
echo   ng serve
echo.
pause














































