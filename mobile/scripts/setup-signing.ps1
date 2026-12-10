# Crea (o recrea) la clave de firma de Spygram y la sube a los secrets de GitHub.
# Uso: powershell -ExecutionPolicy Bypass -File mobile\scripts\setup-signing.ps1
# La contraseña solo se escribe aquí; no se muestra ni se guarda en ningún archivo.

$ErrorActionPreference = 'Stop'
$repo = 'Panditax727/Spygram'
$dir = Join-Path $env:USERPROFILE 'spygram-keys'
$ks = Join-Path $dir 'spygram-release.keystore'

$keytool = Get-ChildItem 'C:\Program Files\Eclipse Adoptium\jdk-*\bin\keytool.exe' -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $keytool) { throw 'No encuentro keytool.exe (JDK de Eclipse Adoptium).' }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'No encuentro gh (GitHub CLI).' }

function Read-Plain([string]$prompt) {
  $sec = Read-Host $prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

$p1 = Read-Plain 'Contraseña nueva para la clave (mínimo 6 caracteres)'
$p2 = Read-Plain 'Repítela'
if ($p1 -ne $p2) { Write-Host 'Las contraseñas no coinciden. No se cambió nada.' -ForegroundColor Red; exit 1 }
if ($p1.Length -lt 6) { Write-Host 'La contraseña tiene menos de 6 caracteres. No se cambió nada.' -ForegroundColor Red; exit 1 }

New-Item -ItemType Directory -Force $dir | Out-Null
if (Test-Path $ks) {
  $backup = "$ks.old-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  Move-Item $ks $backup
  Write-Host "La clave anterior se movió a $backup" -ForegroundColor DarkGray
}

& $keytool -genkeypair -keystore $ks -alias spygram -keyalg RSA -keysize 4096 -validity 10000 `
  -dname 'CN=Spygram' -storepass $p1 -keypass $p1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'keytool no pudo crear la clave.' }

& $keytool -list -keystore $ks -alias spygram -storepass $p1
if ($LASTEXITCODE -ne 0) { throw 'La clave se creó pero no abre con esa contraseña. No se subió nada.' }

[Convert]::ToBase64String([IO.File]::ReadAllBytes($ks)) | gh secret set ANDROID_KEYSTORE_BASE64 --repo $repo
gh secret set ANDROID_KEYSTORE_PASSWORD --repo $repo --body $p1
gh secret set ANDROID_KEY_PASSWORD --repo $repo --body $p1
gh secret set ANDROID_KEY_ALIAS --repo $repo --body spygram
$p1 = $null; $p2 = $null

Write-Host ''
Write-Host 'Listo: clave creada, verificada y subida a GitHub.' -ForegroundColor Green
Write-Host "Haz una copia de seguridad de $ks y de su contraseña." -ForegroundColor Yellow
