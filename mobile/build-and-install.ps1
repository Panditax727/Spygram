$ErrorActionPreference = "Stop"

$env:ANDROID_HOME = "C:\Users\pandi\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:PATH;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator"
$env:CI = "1"

# --- Redirigir caches pesados a D: (evita llenar C:) ---
$env:GRADLE_USER_HOME = "D:\gradle-home"
$env:TMP = "D:\temp"
$env:TEMP = "D:\temp"
foreach ($d in @($env:GRADLE_USER_HOME, $env:TMP)) {
  if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

Set-Location $PSScriptRoot

# --- 1. JDK 17 (Gradle no soporta JDK 25 del sistema) ---
Write-Host ">>> 1/6  Buscando JDK 17 o 21..." -ForegroundColor Cyan
$candidates = @(
  "C:\Program Files\Android\Android Studio\jbr",
  "C:\Program Files\Android\Android Studio1\jbr",
  "$env:LOCALAPPDATA\Programs\Android Studio\jbr"
)
$javaHome17 = $null
foreach ($c in $candidates) {
  if (Test-Path "$c\bin\java.exe") { $javaHome17 = $c; break }
}
if (-not $javaHome17) {
  # JDK 17 o 21 de Temurin (Gradle 8.14 + RN 0.81 funcionan con ambos; no con 25).
  $adoptium = Get-ChildItem "C:\Program Files\Eclipse Adoptium", "$env:LOCALAPPDATA\Programs\Eclipse Adoptium" -Directory -ErrorAction SilentlyContinue |
              Where-Object { $_.Name -like "jdk-17*" -or $_.Name -like "jdk-21*" } |
              Sort-Object Name | Select-Object -First 1
  if ($adoptium) { $javaHome17 = $adoptium.FullName }
}
if (-not $javaHome17) {
  Write-Host "     No encuentro JDK 17. Instalando Temurin (1-2 min)..." -ForegroundColor Yellow
  winget install -e --id EclipseAdoptium.Temurin.17.JDK --silent --accept-source-agreements --accept-package-agreements
  $adoptium = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -ErrorAction SilentlyContinue |
              Where-Object { $_.Name -like "jdk-17*" } | Select-Object -First 1
  if ($adoptium) { $javaHome17 = $adoptium.FullName }
}
if (-not $javaHome17) { throw "No se pudo localizar/instalar JDK 17." }
try {
  $javaVer = (& "$javaHome17\bin\java.exe" -version) 2>&1 | Out-String
  Write-Host "     $($javaVer.Trim().Split([Environment]::NewLine)[0])" -ForegroundColor Green
} catch {}
Write-Host "     JAVA_HOME: $javaHome17" -ForegroundColor Green

# --- 2. Dependencias node ---
if (-not (Test-Path "node_modules")) {
  Write-Host ">>> 2/6  Instalando dependencias..." -ForegroundColor Cyan
  npm install --no-audit --no-fund
} else {
  Write-Host ">>> 2/6  node_modules ya presente." -ForegroundColor Cyan
}

# --- 3. Alinear versiones + system-ui ---
Write-Host ">>> 3/6  Alineando versiones y anadiendo expo-system-ui..." -ForegroundColor Cyan
npx expo install expo-system-ui
npx expo install --fix

# --- 4. Proyecto nativo ---
Write-Host ">>> 4/6  Generando proyecto nativo Android..." -ForegroundColor Cyan
npx expo prebuild --clean --platform android

# --- 5. Fijar JDK 17 en gradle.properties ---
Write-Host ">>> 5/6  Fijando Gradle a JDK 17..." -ForegroundColor Cyan
$gradleProps = "$PSScriptRoot\android\gradle.properties"
$javaHomeEscaped = $javaHome17.Replace('\', '\\')
$props = Get-Content $gradleProps -Raw
if ($props -match "(?m)^org\.gradle\.java\.home=") {
  $props = $props -replace "(?m)^org\.gradle\.java\.home=.*", "org.gradle.java.home=$javaHomeEscaped"
} else {
  $props += "`norg.gradle.java.home=$javaHomeEscaped`n"
}
Set-Content -Path $gradleProps -Value $props -NoNewline

# --- 6. Compilar e instalar ---
Write-Host ">>> 6/6  Compilando APK debug (5-10 min primera vez)..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\android"
$env:JAVA_HOME = $javaHome17
.\gradlew.bat assembleDebug --no-daemon

$apk = "$PSScriptRoot\android\app\build\outputs\apk\debug\app-debug.apk"
if (-not (Test-Path $apk)) { throw "APK no encontrado: $apk" }

Write-Host "     Instalando en el movil conectado..." -ForegroundColor Cyan
adb install -r $apk

Write-Host ""
Write-Host "APK instalada. Busca 'Spygram' en tu movil." -ForegroundColor Green
Write-Host "Ruta local: $apk" -ForegroundColor Yellow
