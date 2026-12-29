param(
  [switch]$Rebuild,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Continue"
$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $ProjectDir

$ImageName = "pedeja-app:local"
$Port = 3000

if (Test-Path -LiteralPath ".env") {
  foreach ($line in Get-Content -LiteralPath ".env") {
    if ($line -match '^\s*APP_PORT\s*=\s*"?(\d+)"?\s*$') {
      $Port = [int]$Matches[1]
    }
  }
}

$Url = "http://localhost:$Port"
$HealthUrl = "$Url/api/health"

function Write-Step([string]$Message) {
  Write-Host "[PedeJa] $Message"
}

function Test-DockerReady {
  docker info --format "{{.ServerVersion}}" *> $null
  return ($LASTEXITCODE -eq 0)
}

function Test-AppHealthy {
  try {
    $response = Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 2 -ErrorAction Stop
    return ($response.status -eq "ok")
  } catch {
    return $false
  }
}

function Stop-WithError([string]$Message) {
  Write-Host ""
  Write-Host $Message -ForegroundColor Red
  Write-Host ""
  Read-Host "Pressione Enter para fechar"
  exit 1
}

function Open-Browser {
  if (-not $NoBrowser) {
    Start-Process $Url
  }
}

Write-Host ""
Write-Host "=============================================="
Write-Host "  PedeJa - Abertura local"
Write-Host "=============================================="
Write-Host ""

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Stop-WithError "Docker nao foi encontrado. Instale o Docker Desktop e tente novamente."
}

if (-not (Test-DockerReady)) {
  $candidates = @(
    (Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"),
    "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  )
  $dockerDesktop = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1

  if (-not $dockerDesktop) {
    Stop-WithError "O Docker Desktop nao esta em execucao e nao foi encontrado neste computador."
  }

  Write-Step "Docker Desktop fechado. Iniciando e aguardando ficar pronto..."
  Start-Process -FilePath $dockerDesktop

  $deadline = (Get-Date).AddSeconds(180)
  while (-not (Test-DockerReady) -and (Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 3
    Write-Host "." -NoNewline
  }
  Write-Host ""

  if (-not (Test-DockerReady)) {
    Stop-WithError "O Docker Desktop nao ficou pronto em 3 minutos. Abra-o manualmente e execute novamente."
  }
}

Write-Step "Docker pronto."

if (Test-AppHealthy) {
  Write-Step "PedeJa ja esta em execucao em $Url"
  Open-Browser
  Start-Sleep -Seconds 1
  exit 0
}

$imageExists = $false
docker image inspect $ImageName *> $null
if ($LASTEXITCODE -eq 0) {
  $imageExists = $true
}

if ($Rebuild -or -not $imageExists) {
  Write-Step "Preparando a imagem da aplicacao. Na primeira vez pode levar alguns minutos..."
  docker compose up -d --build
} else {
  Write-Step "Iniciando os containers do PedeJa..."
  docker compose up -d --no-build
}

if ($LASTEXITCODE -ne 0) {
  Stop-WithError "Falha ao iniciar os containers. Rode 'docker compose logs app' para ver os detalhes."
}

Write-Step "Aguardando o sistema responder..."
$deadline = (Get-Date).AddSeconds(150)
while (-not (Test-AppHealthy) -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 2
  Write-Host "." -NoNewline
}
Write-Host ""

if (-not (Test-AppHealthy)) {
  Write-Host ""
  Write-Host "Ultimas linhas do log da aplicacao:" -ForegroundColor Yellow
  docker compose logs app --tail 25
  Stop-WithError "O PedeJa nao respondeu em $Url dentro do tempo esperado."
}

Write-Host ""
Write-Host "[PedeJa] Pronto! Abrindo $Url" -ForegroundColor Green
Open-Browser
Start-Sleep -Seconds 2
exit 0
