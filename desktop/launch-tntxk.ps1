# TnTxk Launcher — Inicializador local silencioso (sem janela preta)
$ErrorActionPreference = 'SilentlyContinue'
$installDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 41937
$url = "http://127.0.0.1:$port"

function Test-TnTxkServer {
  try {
    $res = Invoke-WebRequest -Uri "$url/api/app/version" -UseBasicParsing -TimeoutSec 2
    return ($res.StatusCode -ge 200 -and $res.StatusCode -lt 500)
  } catch {
    return $false
  }
}

# Localiza o motor Node.js embutido (runtime\node.exe) ou do sistema
$nodeExe = Join-Path $installDir 'runtime\node.exe'
if (-not (Test-Path $nodeExe)) {
  $sysNode = Get-Command node -ErrorAction SilentlyContinue
  if ($sysNode) {
    $nodeExe = $sysNode.Source
  }
}

if (-not (Test-Path $nodeExe)) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show(
    "O motor do TnTxk Launcher (Node.js) não foi encontrado.`nBaixe e execute o instalador TnTxkLauncher-2.3.33-setup.exe atualizado no site.",
    "TnTxk Launcher",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Warning
  ) | Out-Null
  exit 1
}

# Inicia o motor interno caso ainda não esteja ativo
$serverProc = $null
if (-not (Test-TnTxkServer)) {
  $serverEntry = Join-Path $installDir 'app-server\server.mjs'
  $distDir = Join-Path $installDir 'app-dist'

  $env:NODE_ENV = 'production'
  $env:HOST = '127.0.0.1'
  $env:PORT = "$port"
  $env:TNTXK_DIST_DIR = $distDir
  $env:TNTXK_DESKTOP = '1'

  $serverProc = Start-Process -FilePath $nodeExe `
    -ArgumentList @("`"$serverEntry`"") `
    -WorkingDirectory $installDir `
    -WindowStyle Hidden `
    -PassThru

  for ($i = 0; $i -lt 60; $i++) {
    if (Test-TnTxkServer) { break }
    Start-Sleep -Milliseconds 250
  }
}

if (-not (Test-TnTxkServer)) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show(
    "Não foi possível iniciar o servidor interno do TnTxk Launcher.`nTente fechar outros programas usando a porta $port e abrir novamente.",
    "TnTxk Launcher",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Error
  ) | Out-Null
  if ($serverProc -and -not $serverProc.HasExited) {
    Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue
  }
  exit 1
}

# Abre em janela própria de aplicativo (Edge/Chrome --app), sem abas do navegador
$appProfile = Join-Path $env:LOCALAPPDATA 'TnTxk Launcher\window-profile'
New-Item -ItemType Directory -Force -Path $appProfile | Out-Null

$edgeCandidates = @(
  "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$chromeCandidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)

$browserExe = $null
foreach ($cand in ($edgeCandidates + $chromeCandidates)) {
  if ($cand -and (Test-Path $cand)) {
    $browserExe = $cand
    break
  }
}

if ($browserExe) {
  $winProc = Start-Process -FilePath $browserExe `
    -ArgumentList @(
      "--app=$url/",
      "--user-data-dir=`"$appProfile`"",
      "--window-size=1280,800",
      "--disable-features=Translate",
      "--no-first-run",
      "--no-default-browser-check"
    ) -PassThru
  if ($winProc) {
    $winProc.WaitForExit()
  }
} else {
  Start-Process "$url/"
}

# Encerra o motor interno criado por esta sessão ao fechar o launcher
if ($serverProc -and -not $serverProc.HasExited) {
  Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue
}
