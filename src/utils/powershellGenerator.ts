import { CURRENT_APP_VERSION } from '../version';
import { getRequiredJavaVersion } from '../data/launcherCatalog';
import { Account, GameInstance } from '../types/launcher';
import { renderPresetCapeDataUrl, renderPresetSkinDataUrl } from './skinPngGenerator';
import { TNTXK_ICON_ICO_BASE64 } from './tntIconBase64';

function escapePsSingle(val: string): string {
  return val.replace(/'/g, "''");
}

function sanitizeFolderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Instancia';
}

export function generateWindowsPowerShellScript(
  instance: GameInstance,
  account: Account,
  options?: {
    autoDownloadJava?: boolean;
    reuseMinecraftDir?: boolean;
    lightweightMode?: boolean;
    serverAddress?: string;
    disableSkinInjector?: boolean;
    javaEngine?: 'zulu' | 'openj9' | 'graalvm' | 'temurin' | 'mojang';
  }
): string {
  const requiredJava = getRequiredJavaVersion(instance.mcVersion);
  const safeInstanceName = sanitizeFolderName(instance.name);
  const autoJava = options?.autoDownloadJava !== false ? '$true' : '$false';
  const reuseMc = options?.reuseMinecraftDir !== false ? '$true' : '$false';
  const lightweight = options?.lightweightMode !== false ? '$true' : '$false';
  const directServer = (options?.serverAddress || '').trim();
  const disableSkinHook = options?.disableSkinInjector === true ? '$true' : '$false';
  const javaEngine = options?.javaEngine || 'zulu';

  const catalogMods = instance.mods
    .filter((m) => m.enabled && m.source === 'catalog')
    .map((m) => {
      const cleanSlug =
        m.slug ||
        m.fileName
          .replace(/\.(jar|zip|mrpack)$/i, '')
          .replace(/-(fabric|forge|neoforge)?-?\d[\s\S]*$/i, '')
          .replace(/-(26|1)\.\d+[\s\S]*$/i, '')
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '');
      const kind = m.kind || 'mod';
      return {
        name: m.name,
        slug: cleanSlug || m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        fileName: m.fileName,
        kind,
      };
    });

  const modsPsArray =
    catalogMods.length > 0
      ? `@(\n${catalogMods
          .map(
            (m) =>
              `    @{ Name = '${escapePsSingle(m.name)}'; Slug = '${escapePsSingle(
                m.slug
              )}'; FileName = '${escapePsSingle(m.fileName)}'; Kind = '${escapePsSingle(m.kind)}' }`
          )
          .join('\n')}\n)`
      : '@()';

  const effectiveSkinUrl = account.customSkinDataUrl || renderPresetSkinDataUrl(account.skinPresetId);
  const effectiveCapeUrl =
    account.customCapeDataUrl ||
    (account.capePresetId && account.capePresetId !== 'none'
      ? renderPresetCapeDataUrl(account.capePresetId)
      : '');

  const customSkinB64 =
    effectiveSkinUrl && effectiveSkinUrl.includes(',')
      ? effectiveSkinUrl.split(',')[1]
      : '';
  const customCapeB64 =
    effectiveCapeUrl && effectiveCapeUrl.includes(',')
      ? effectiveCapeUrl.split(',')[1]
      : '';

  return `<#
  TnTxk Launcher - Motor Real para Windows PowerShell
  Instância : ${instance.name}
  Minecraft : ${instance.mcVersion} (${instance.loader.toUpperCase()} ${instance.loaderVersion})
  Java      : Java ${requiredJava}
  Conta     : ${account.username} (${account.type === 'microsoft' ? 'Microsoft' : 'Offline'})
#>

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$IsEmbedded = ($env:TNTXK_EMBEDDED -eq '1')
Write-Host "[TnTxk] Carregando motor PowerShell..." -ForegroundColor Cyan
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 64
Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction SilentlyContinue
Add-Type -AssemblyName System.Net.Http -ErrorAction SilentlyContinue

try {

$InstanceName     = '${escapePsSingle(safeInstanceName)}'
$McVersion        = '${escapePsSingle(instance.mcVersion)}'
$LoaderType       = '${escapePsSingle(instance.loader)}'
$LoaderVersion    = '${escapePsSingle(instance.loaderVersion)}'
$RequiredJava     = ${requiredJava}
$JavaEngine       = '${escapePsSingle(javaEngine)}'
$AutoDownloadJava = ${autoJava}
$ReuseSkOrMcDir   = ${reuseMc}
$LightweightMode  = ${lightweight}
$DirectServerAddr = '${escapePsSingle(directServer)}'
$DisableSkinHook  = ${disableSkinHook}
$RamMb            = ${instance.ramMb}
$JvmExtraArgs     = '${escapePsSingle(instance.jvmArgs)}'
$AccountUser      = '${escapePsSingle(account.username)}'
$AccountType      = '${escapePsSingle(account.type)}'
$AccountUuid      = '${escapePsSingle(account.uuid)}'
$SkinModel        = '${escapePsSingle(account.skinModel || 'classic')}'
$CustomSkinB64    = '${customSkinB64}'
$CustomCapeB64    = '${customCapeB64}'
$SkGameDir        = '${escapePsSingle(instance.skGameDir || '')}'
$CatalogMods      = ${modsPsArray}

$RootDir      = Join-Path $env:APPDATA '.tntxk'
$SkMcDir      = Join-Path $env:APPDATA '.minecraft'
$RuntimeDir   = Join-Path $RootDir 'runtime'
$VersionsDir  = Join-Path $RootDir 'versions'
$LibrariesDir = Join-Path $RootDir 'libraries'
$SkLibsDir    = Join-Path $SkMcDir 'libraries'
$AssetsDir    = Join-Path $RootDir 'assets'
$ToolsDir     = Join-Path $RootDir 'tools'
$InstanceDir      = Join-Path $RootDir "instances\\$InstanceName"
$ModsDir          = Join-Path $InstanceDir 'mods'
$ShaderpacksDir   = Join-Path $InstanceDir 'shaderpacks'
$ResourcepacksDir = Join-Path $InstanceDir 'resourcepacks'
$ModpacksDir      = Join-Path $InstanceDir 'modpacks'
$SkinsDir         = Join-Path $RootDir 'skins'

$HasSkMc = Test-Path $SkMcDir
# Reaproveita assets e bibliotecas do .minecraft copiando sob demanda para manter .tntxk 100% consistente
if ($ReuseSkOrMcDir -and (Test-Path (Join-Path $SkMcDir 'assets\\objects'))) {
    $AssetsDir = Join-Path $SkMcDir 'assets'
}

foreach ($d in @($RootDir, $RuntimeDir, $VersionsDir, $LibrariesDir, $AssetsDir, $ToolsDir, $InstanceDir, $ModsDir, $ShaderpacksDir, $ResourcepacksDir, $ModpacksDir, $SkinsDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

if ($SkGameDir) {
    foreach ($pair in @(
        @{ Src = 'mods'; Dst = $ModsDir; Filter = '*.jar' },
        @{ Src = 'shaderpacks'; Dst = $ShaderpacksDir; Filter = '*.zip' },
        @{ Src = 'resourcepacks'; Dst = $ResourcepacksDir; Filter = '*.zip' }
    )) {
        $srcDir = Join-Path $SkGameDir $pair.Src
        if (Test-Path $srcDir) {
            Get-ChildItem -Path $srcDir -Filter $pair.Filter -ErrorAction SilentlyContinue | ForEach-Object {
                $dstFile = Join-Path $pair.Dst $_.Name
                if (-not (Test-Path $dstFile)) { Copy-Item -LiteralPath $_.FullName -Destination $dstFile -Force -ErrorAction SilentlyContinue }
            }
        }
    }
}

Write-Host "==========================================================" -ForegroundColor DarkRed
Write-Host "  TnTxk Launcher - Criador: luigifgiko" -ForegroundColor White
Write-Host "  Instancia : $InstanceName ($McVersion - $LoaderType)" -ForegroundColor Gray
Write-Host "  Conta     : $AccountUser ($AccountType)" -ForegroundColor Gray
if ($HasSkMc) {
    Write-Host "  Base      : Reaproveitando .minecraft quando disponivel" -ForegroundColor DarkGray
} else {
    Write-Host "  Base      : Modo independente (.tntxk - sem SKlauncher)" -ForegroundColor DarkGray
}
Write-Host "==========================================================" -ForegroundColor DarkRed

$SkinFile = Join-Path $SkinsDir "$($AccountUser -replace '[^a-zA-Z0-9_-]', '_')-skin.png"
$CapeFile = Join-Path $SkinsDir "$($AccountUser -replace '[^a-zA-Z0-9_-]', '_')-cape.png"
$HasSkinFile = $false
$HasCapeFile = $false
if ($CustomSkinB64) {
    [IO.File]::WriteAllBytes($SkinFile, [Convert]::FromBase64String($CustomSkinB64))
    $HasSkinFile = $true
}
if ($CustomCapeB64) {
    [IO.File]::WriteAllBytes($CapeFile, [Convert]::FromBase64String($CustomCapeB64))
    $HasCapeFile = $true
} elseif (Test-Path $CapeFile) {
    Remove-Item $CapeFile -Force -ErrorAction SilentlyContinue
}

# 1. Baixar manifesto oficial da Mojang e identificar Java exato da versao
Write-Host "[Mojang] Obtendo versao $McVersion..." -ForegroundColor Cyan
$Manifest = Invoke-RestMethod -Uri 'https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'
$VerEntry = $Manifest.versions | Where-Object { $_.id -eq $McVersion } | Select-Object -First 1
if (-not $VerEntry) { throw "Versao $McVersion nao encontrada no manifesto oficial." }

$McVerDir  = Join-Path $VersionsDir $McVersion
if (-not (Test-Path $McVerDir)) { New-Item -ItemType Directory -Path $McVerDir -Force | Out-Null }
$McJsonPath = Join-Path $McVerDir "$McVersion.json"
$McJarPath  = Join-Path $McVerDir "$McVersion.jar"

Invoke-WebRequest -Uri $VerEntry.url -OutFile $McJsonPath -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1' }
$VerData = [IO.File]::ReadAllText($McJsonPath, [Text.Encoding]::UTF8) | ConvertFrom-Json

if ($VerData.javaVersion -and $VerData.javaVersion.majorVersion) {
    $RequiredJava = [int]$VerData.javaVersion.majorVersion
}

# 2. Verificar motor JVM escolhido (Azul Zulu / IBM Semeru OpenJ9 / GraalVM / Temurin) e baixar automaticamente
$EngineFolderPrefix = switch ($JavaEngine) {
    'openj9'  { 'openj9' }
    'graalvm' { 'graalvm' }
    'zulu'    { 'zulu' }
    default   { 'java' }
}
$JavaBase = Join-Path $RuntimeDir "$EngineFolderPrefix-$RequiredJava"
function Get-JavaMajor([string]$javaExe) {
    try {
        $binDir = Split-Path $javaExe -Parent
        $homeDir = Split-Path $binDir -Parent
        $relFile = Join-Path $homeDir 'release'
        if (Test-Path $relFile) {
            $relTxt = Get-Content $relFile -Raw -ErrorAction SilentlyContinue
            if ($relTxt -match 'JAVA_VERSION="1\\.([0-9]+)') { return [int]$Matches[1] }
            if ($relTxt -match 'JAVA_VERSION="([0-9]+)') { return [int]$Matches[1] }
        }
    } catch {}
    try {
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $javaExe
        $psi.Arguments = '-version'
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $psi.RedirectStandardError = $true
        $psi.RedirectStandardOutput = $true
        $p = [System.Diagnostics.Process]::Start($psi)
        $err = $p.StandardError.ReadToEnd()
        $out = $p.StandardOutput.ReadToEnd()
        $p.WaitForExit(4000) | Out-Null
        $verOut = "$err $out"
        if ($verOut -match 'version "1\\.([0-9]+)') { return [int]$Matches[1] }
        if ($verOut -match 'version "([0-9]+)') { return [int]$Matches[1] }
    } catch {}
    return 0
}

function Test-JavaIsOpenJ9([string]$javaExe) {
    if (-not $javaExe -or -not (Test-Path $javaExe)) { return $false }
    try {
        $binDir = Split-Path $javaExe -Parent
        $homeDir = Split-Path $binDir -Parent
        if ((Test-Path (Join-Path $binDir 'j9vm\\jvm.dll')) -or (Test-Path (Join-Path $binDir 'default\\jvm.dll')) -or (Test-Path (Join-Path $homeDir 'jre\\bin\\j9vm\\jvm.dll')) -or (Test-Path (Join-Path $homeDir 'jre\\bin\\default\\jvm.dll'))) {
            return $true
        }
        $relFile = Join-Path $homeDir 'release'
        if (Test-Path $relFile) {
            $relTxt = Get-Content $relFile -Raw -ErrorAction SilentlyContinue
            if ($relTxt -match 'OpenJ9|Semeru|J9') { return $true }
        }
        $psi = New-Object System.Diagnostics.ProcessStartInfo($javaExe, '-version')
        $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardOutput = $true
        $p = [System.Diagnostics.Process]::Start($psi)
        $verOut = $p.StandardError.ReadToEnd() + ' ' + $p.StandardOutput.ReadToEnd()
        $p.WaitForExit(4000) | Out-Null
        return ($verOut -match 'OpenJ9|Semeru')
    } catch { return $false }
}

function Test-JavaHealthy([string]$javaExe) {
    if (-not $javaExe -or -not (Test-Path $javaExe)) { return $false }
    try {
        $binDir = Split-Path $javaExe -Parent
        $homeDir = Split-Path $binDir -Parent
        $hasJvmDll = (Test-Path (Join-Path $binDir 'server\\jvm.dll')) -or (Test-Path (Join-Path $binDir 'client\\jvm.dll')) -or (Test-Path (Join-Path $binDir 'default\\jvm.dll')) -or (Test-Path (Join-Path $binDir 'j9vm\\jvm.dll')) -or (Test-Path (Join-Path $homeDir 'jre\\bin\\server\\jvm.dll')) -or (Test-Path (Join-Path $homeDir 'jre\\bin\\default\\jvm.dll')) -or (Test-Path (Join-Path $homeDir 'jre\\bin\\j9vm\\jvm.dll'))
        if (-not $hasJvmDll) { return $false }
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $javaExe
        $psi.Arguments = '-version'
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $psi.RedirectStandardError = $true
        $psi.RedirectStandardOutput = $true
        $p = [System.Diagnostics.Process]::Start($psi)
        $err = $p.StandardError.ReadToEnd()
        $out = $p.StandardOutput.ReadToEnd()
        if (-not $p.WaitForExit(6000)) {
            try { $p.Kill() } catch {}
            return $false
        }
        $verOut = "$err $out"
        if ($p.ExitCode -ne 0 -or $verOut -match 'could not open|jvm\\.cfg|Error occurred during initialization') {
            return $false
        }
        return $true
    } catch {
        return $false
    }
}

function Find-JavaPair([string]$basePath, [int]$targetMajor) {
    if (-not (Test-Path $basePath)) { return $null }
    $exes = Get-ChildItem -Path $basePath -Filter 'java.exe' -Recurse -ErrorAction SilentlyContinue
    foreach ($java in $exes) {
        if (-not (Test-JavaHealthy $java.FullName)) { continue }
        $maj = Get-JavaMajor $java.FullName
        if ($maj -eq $targetMajor) {
            $jw = Join-Path $java.DirectoryName 'javaw.exe'
            return @{ Javaw = $(if (Test-Path $jw) { $jw } else { $java.FullName }); Java = $java.FullName }
        }
    }
    return $null
}

function Find-ExistingSystemJava([int]$targetMajor) {
    $searchRoots = @(
        (Join-Path $SkMcDir 'runtime'),
        "$env:ProgramFiles\\Eclipse Adoptium",
        "$env:ProgramFiles\\Java",
        "$env:ProgramFiles\\Microsoft",
        "$env:ProgramFiles\\Zulu",
        "$env:USERPROFILE\\.jdks"
    )
    if ($env:JAVA_HOME) { $searchRoots += $env:JAVA_HOME }
    foreach ($root in $searchRoots) {
        if (-not $root -or -not (Test-Path $root)) { continue }
        $pair = Find-JavaPair $root $targetMajor
        if ($pair) { return $pair }
    }
    try {
        $cmd = Get-Command 'java.exe' -ErrorAction SilentlyContinue
        if ($cmd -and (Test-JavaHealthy $cmd.Source) -and (Get-JavaMajor $cmd.Source) -eq $targetMajor) {
            $jw = Join-Path (Split-Path $cmd.Source -Parent) 'javaw.exe'
            return @{ Javaw = $(if (Test-Path $jw) { $jw } else { $cmd.Source }); Java = $cmd.Source }
        }
    } catch {}
    return $null
}

function Resolve-EngineDownloadUrls([string]$engine, [int]$major) {
    $urls = @()
    $ua = @{ 'User-Agent' = 'TnTxkLauncher/2.3.11' }
    if ($engine -eq 'openj9') {
        try {
            $repo = "semeru$major-binaries"
            $rels = Invoke-RestMethod -Uri "https://api.github.com/repos/ibmruntimes/$repo/releases?per_page=5" -Headers $ua -TimeoutSec 12
            foreach ($r in @($rels)) {
                $asset = @($r.assets) | Where-Object { $_.name -match 'jre_x64_windows.*\\.zip$' } | Select-Object -First 1
                if ($asset -and $asset.browser_download_url) { $urls += $asset.browser_download_url; break }
            }
        } catch {}
    } elseif ($engine -eq 'graalvm') {
        try {
            $rels = Invoke-RestMethod -Uri 'https://api.github.com/repos/graalvm/graalvm-ce-builds/releases?per_page=30' -Headers $ua -TimeoutSec 12
            foreach ($r in @($rels)) {
                $asset = @($r.assets) | Where-Object { $_.name -match "graalvm-community-jdk-$major[i\\._-].*windows-x64_bin\\.zip$" } | Select-Object -First 1
                if ($asset -and $asset.browser_download_url) { $urls += $asset.browser_download_url; break }
            }
        } catch {}
    }
    if ($engine -eq 'zulu' -or $engine -eq 'openj9' -or $engine -eq 'graalvm') {
        try {
            $zList = Invoke-RestMethod -Uri "https://api.azul.com/metadata/v1/zulu/packages/?java_version=$major&os=windows&arch=x86&hw_bitness=64&java_package_type=jre&archive_type=zip&release_status=ga&latest=true" -Headers $ua -TimeoutSec 12
            $zHit = @($zList) | Where-Object { ($_.name -match 'win_x64\\.zip$') -and ($_.name -notmatch '-fx-') } | Select-Object -First 1
            if (-not $zHit) { $zHit = @($zList) | Where-Object { $_.name -match 'win_x64\\.zip$' } | Select-Object -First 1 }
            if ($zHit -and $zHit.download_url) { $urls += $zHit.download_url }
        } catch {}
    }
    $urls += "https://api.adoptium.net/v3/binary/latest/$major/ga/windows/x64/jre/hotspot/normal/eclipse"
    $urls += "https://api.adoptium.net/v3/binary/latest/$major/ga/windows/x64/jdk/hotspot/normal/eclipse"
    $urls += "https://api.adoptium.net/v3/binary/latest/$major/ea/windows/x64/jdk/hotspot/normal/eclipse"
    return $urls
}

$JavaPair = Find-JavaPair $JavaBase $RequiredJava
if (-not $JavaPair -and (Test-Path $JavaBase)) {
    Write-Host "[Motor] Instalacao local de $EngineFolderPrefix-$RequiredJava estava incompleta. Reparando automaticamente..." -ForegroundColor Yellow
    try { Remove-Item -LiteralPath $JavaBase -Recurse -Force -ErrorAction SilentlyContinue } catch {}
}
if (-not $JavaPair -and $ReuseSkOrMcDir -and ($JavaEngine -eq 'temurin' -or $JavaEngine -eq 'mojang')) {
    $JavaPair = Find-ExistingSystemJava $RequiredJava
}
if (-not $JavaPair) {
    if (-not $AutoDownloadJava) {
        $ans = Read-Host "E preciso baixar o motor $JavaEngine ($RequiredJava) para rodar $McVersion. Baixar agora? (S/N)"
        if ($ans -notin @('S', 's', 'Y', 'y', '')) { exit 1 }
    }
    $EngineLabel = switch ($JavaEngine) {
        'openj9'  { "IBM Semeru OpenJ9 JRE $RequiredJava (baixo uso de RAM)" }
        'graalvm' { "GraalVM Community $RequiredJava (alto FPS)" }
        'zulu'    { "Azul Zulu JRE $RequiredJava (leve e estavel)" }
        default   { "Eclipse Temurin $RequiredJava" }
    }
    Write-Host "[Motor] Baixando automaticamente: $EngineLabel (Windows x64)..." -ForegroundColor Yellow
    $JavaZip = Join-Path $env:TEMP "tntxk-$EngineFolderPrefix-$RequiredJava.zip"
    if (Test-Path $JavaZip) { Remove-Item -LiteralPath $JavaZip -Force -ErrorAction SilentlyContinue }
    $CandidateUrls = Resolve-EngineDownloadUrls $JavaEngine $RequiredJava
    $JavaDownloaded = $false
    foreach ($u in $CandidateUrls) {
        try {
            Write-Host "[Motor] Conectando em: $u" -ForegroundColor DarkGray
            Invoke-WebRequest -Uri $u -OutFile $JavaZip -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.11' }
            if ((Test-Path $JavaZip) -and ((Get-Item $JavaZip).Length -gt 10485760)) {
                $JavaDownloaded = $true
                break
            }
        } catch {}
    }
    if (-not $JavaDownloaded) {
        throw "Nao foi possivel baixar o motor $EngineLabel automaticamente. Verifique sua conexao."
    }
    if (Test-Path $JavaBase) { Remove-Item -LiteralPath $JavaBase -Recurse -Force -ErrorAction SilentlyContinue }
    New-Item -ItemType Directory -Path $JavaBase -Force | Out-Null
    try {
        [System.IO.Compression.ZipFile]::ExtractToDirectory($JavaZip, $JavaBase)
    } catch {
        Remove-Item -LiteralPath "$JavaBase\\*" -Recurse -Force -ErrorAction SilentlyContinue
        Expand-Archive -LiteralPath $JavaZip -DestinationPath $JavaBase -Force
    }
    Remove-Item -LiteralPath $JavaZip -Force -ErrorAction SilentlyContinue
    $JavaPair = Find-JavaPair $JavaBase $RequiredJava
    if (-not $JavaPair) {
        throw "O motor $EngineLabel foi baixado mas a instalacao ficou incompleta. Verifique antivirus/espaco em disco e tente novamente."
    }
    Write-Host "[Motor] $EngineLabel pronto em $($JavaPair.Javaw)" -ForegroundColor Green
} else {
    Write-Host "[Motor] Usando $($EngineFolderPrefix.ToUpper()) $($RequiredJava): $($JavaPair.Javaw)" -ForegroundColor Green
}
$IsOpenJ9 = Test-JavaIsOpenJ9 $JavaPair.Java

function Test-ClientJarValid([string]$JarPath, [long]$ExpectedSize, [string]$ExpectedSha1) {
    if (-not (Test-Path -LiteralPath $JarPath)) { return $false }
    try {
        $info = Get-Item -LiteralPath $JarPath -ErrorAction Stop
        if ($info.Length -lt 100000) { return $false }
        if ($ExpectedSize -gt 0 -and $info.Length -ne $ExpectedSize) { return $false }
        if ($ExpectedSha1) {
            $sha1 = [System.Security.Cryptography.SHA1]::Create()
            $fs = [System.IO.File]::OpenRead($JarPath)
            try {
                $hex = (-join ($sha1.ComputeHash($fs) | ForEach-Object { $_.ToString('x2') }))
            } finally {
                $fs.Close()
                $sha1.Dispose()
            }
            if ($hex.ToLowerInvariant() -ne $ExpectedSha1.ToLowerInvariant()) { return $false }
        }
        $zTest = [System.IO.Compression.ZipFile]::OpenRead($JarPath)
        try {
            if ($zTest.Entries.Count -lt 10) { return $false }
        } finally {
            $zTest.Dispose()
        }
        return $true
    } catch {
        return $false
    }
}

$ExpectedClientSize = if ($VerData.downloads.client.size) { [long]$VerData.downloads.client.size } else { 0 }
$ExpectedClientSha1 = if ($VerData.downloads.client.sha1) { [string]$VerData.downloads.client.sha1 } else { '' }
$SkMcJar = Join-Path $SkMcDir "versions\\$McVersion\\$McVersion.jar"
if (-not (Test-ClientJarValid $McJarPath $ExpectedClientSize $ExpectedClientSha1)) {
    if (Test-Path -LiteralPath $McJarPath) {
        Write-Host "[Minecraft] Client $McVersion.jar corrompido ou incompleto detectado — reparando automaticamente..." -ForegroundColor Yellow
        Remove-Item -LiteralPath $McJarPath -Force -ErrorAction SilentlyContinue
    }
    if ($ReuseSkOrMcDir -and (Test-ClientJarValid $SkMcJar $ExpectedClientSize $ExpectedClientSha1)) {
        Write-Host "[Minecraft] Reaproveitando client $McVersion.jar valido do .minecraft..." -ForegroundColor Green
        Copy-Item -LiteralPath $SkMcJar -Destination $McJarPath -Force
    } else {
        $McJarTmp = "$McJarPath.tmp"
        $DownloadedOk = $false
        for ($jarTry = 1; $jarTry -le 3; $jarTry++) {
            try {
                Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
                Write-Host "[Minecraft] Baixando client $McVersion.jar (tentativa $jarTry/3)..." -ForegroundColor Cyan
                Invoke-WebRequest -Uri $VerData.downloads.client.url -OutFile $McJarTmp -UseBasicParsing -TimeoutSec 120
                if (Test-ClientJarValid $McJarTmp $ExpectedClientSize $ExpectedClientSha1) {
                    Move-Item -LiteralPath $McJarTmp -Destination $McJarPath -Force
                    $DownloadedOk = $true
                    Write-Host "[Minecraft] Client $McVersion.jar verificado (SHA1/ZIP OK)!" -ForegroundColor Green
                    break
                } else {
                    Write-Host "[Minecraft] Download veio incompleto na tentativa $jarTry/3. Tentando novamente..." -ForegroundColor Yellow
                    Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
                }
            } catch {
                Write-Host "[Minecraft] Falha no download (tentativa $jarTry/3): $($_.Exception.Message)" -ForegroundColor Yellow
                Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
            }
        }
        if (-not $DownloadedOk) {
            throw "Nao foi possivel baixar um $McVersion.jar integro apos 3 tentativas. Verifique sua internet/antivirus e tente novamente."
        }
    }
}

# 3. Funcoes auxiliares de bibliotecas e downloads paralelos rapidos
function Test-LibRules($rules) {
    if (-not $rules) { return $true }
    $allowed = $false
    foreach ($r in $rules) {
        $match = $true
        if ($r.os -and $r.os.name -and $r.os.name -ne 'windows') { $match = $false }
        if ($r.os -and $r.os.arch -and $r.os.arch -eq 'x86') { $match = $false }
        if ($match) {
            if ($r.action -eq 'allow') { $allowed = $true }
            elseif ($r.action -eq 'disallow') { $allowed = $false }
        }
    }
    return $allowed
}

function Try-CopySkLib([string]$rel, [string]$dest) {
    if (Test-Path $dest) { return $true }
    if ($ReuseSkOrMcDir -and (Test-Path $SkLibsDir)) {
        $skPath = Join-Path $SkLibsDir ($rel -replace '/', '\\')
        if (Test-Path $skPath) {
            $parent = Split-Path $dest -Parent
            if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
            Copy-Item -LiteralPath $skPath -Destination $dest -Force -ErrorAction SilentlyContinue
            if (Test-Path $dest) { return $true }
        }
    }
    return $false
}

function Resolve-MavenCoord([string]$coord) {
    $atSplit = $coord.Split('@')
    $ext = if ($atSplit.Count -gt 1) { $atSplit[1] } else { 'jar' }
    $parts = $atSplit[0].Split(':')
    $group = $parts[0] -replace '\\.', '/'
    $artifact = $parts[1]
    $ver = $parts[2]
    $cls = if ($parts.Count -gt 3) { "-$($parts[3])" } else { '' }
    return "$group/$artifact/$ver/$artifact-$ver$cls.$ext"
}

function Download-BatchFast([array]$items, [string]$label) {
    if (-not $items -or $items.Count -eq 0) { return }
    Write-Host "[$label] Baixando $($items.Count) arquivo(s)..." -ForegroundColor Cyan
    $http = New-Object System.Net.Http.HttpClient
    $http.Timeout = [TimeSpan]::FromSeconds(45)
    try { $http.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1') | Out-Null } catch {}
    $batchSize = 28
    for ($i = 0; $i -lt $items.Count; $i += $batchSize) {
        $end = [Math]::Min($i + $batchSize - 1, $items.Count - 1)
        $chunk = $items[$i..$end]
        $tasks = @()
        foreach ($it in $chunk) {
            $dir = Split-Path $it.Path -Parent
            if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
            $tasks += @{ Item = $it; Task = $http.GetByteArrayAsync($it.Url) }
        }
        foreach ($t in $tasks) {
            try {
                $bytes = $t.Task.GetAwaiter().GetResult()
                [IO.File]::WriteAllBytes($t.Item.Path, $bytes)
            } catch {
                try {
                    Invoke-WebRequest -Uri $t.Item.Url -OutFile $t.Item.Path -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1' }
                } catch {
                    Write-Host "  ! Falha ao baixar $($t.Item.Url)" -ForegroundColor DarkYellow
                }
            }
        }
        if ($items.Count -gt 30) {
            $pct = [Math]::Round((($end + 1) / $items.Count) * 100)
            Write-Progress -Activity "TnTxk: Baixando $label" -Status "$($end + 1) / $($items.Count)" -PercentComplete $pct
        }
    }
    if ($items.Count -gt 30) { Write-Progress -Activity "TnTxk: Baixando $label" -Completed }
    $http.Dispose()
}

# 4. Preparar bibliotecas Vanilla + Natives (somente Windows x64, deduplicado por artifact)
$ClasspathMap = [ordered]@{}
function Get-LibKey([string]$coord, [string]$fallback) {
    if ($coord) {
        $p = ($coord.Split('@')[0]).Split(':')
        if ($p.Count -ge 4) { return "$($p[0]):$($p[1]):$($p[3])" }
        if ($p.Count -ge 2) { return "$($p[0]):$($p[1])" }
    }
    return $fallback
}

$NativesDir = Join-Path $McVerDir 'natives'
if (Test-Path $NativesDir) {
    Remove-Item "$NativesDir\\*" -Force -Recurse -ErrorAction SilentlyContinue
} else {
    New-Item -ItemType Directory -Path $NativesDir -Force | Out-Null
}
foreach ($subNat in @('java', 'jna', 'lwjgl', 'netty')) {
    $subNatPath = Join-Path $NativesDir $subNat
    if (-not (Test-Path $subNatPath)) { New-Item -ItemType Directory -Path $subNatPath -Force | Out-Null }
}

$MissingLibs = @()
$NativeZips = @()

foreach ($lib in $VerData.libraries) {
    if (-not (Test-LibRules $lib.rules)) { continue }
    if ($lib.downloads.artifact) {
        $rel = $lib.downloads.artifact.path
        if ($rel -match 'natives-windows-(x86|arm64)') { continue }
        $dest = Join-Path $LibrariesDir ($rel -replace '/', '\\')
        if (-not (Try-CopySkLib $rel $dest)) {
            $MissingLibs += @{ Url = $lib.downloads.artifact.url; Path = $dest }
        }
        $key = Get-LibKey $lib.name $rel
        $ClasspathMap[$key] = $dest
        if ($rel -match 'natives-windows') {
            $NativeZips += $dest
        }
    }
    if ($lib.natives -and $lib.natives.windows) {
        $nk = $lib.natives.windows -replace '\\$\\{arch\\}', '64'
        $cls = $lib.downloads.classifiers.$nk
        if ($cls) {
            $nDest = Join-Path $LibrariesDir ($cls.path -replace '/', '\\')
            if (-not (Try-CopySkLib $cls.path $nDest)) {
                $MissingLibs += @{ Url = $cls.url; Path = $nDest }
            }
            $NativeZips += $nDest
        }
    }
}

Download-BatchFast $MissingLibs 'Bibliotecas'

foreach ($nz in ($NativeZips | Select-Object -Unique)) {
    if (-not (Test-Path $nz)) { continue }
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($nz)
        foreach ($entry in $zip.Entries) {
            if ($entry.FullName -match '\\.dll$') {
                $leaf = Split-Path $entry.Name -Leaf
                $outFile = Join-Path $NativesDir $leaf
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $outFile, $true)
                Copy-Item -Path $outFile -Destination (Join-Path (Join-Path $NativesDir 'java') $leaf) -Force -ErrorAction SilentlyContinue
            }
        }
        $zip.Dispose()
    } catch {}
}

# 5. Baixar Assets (com download paralelo rapido)
$IndexesDir = Join-Path $AssetsDir 'indexes'
$ObjectsDir = Join-Path $AssetsDir 'objects'
foreach ($d in @($IndexesDir, $ObjectsDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

$AssetIndexId = $VerData.assetIndex.id
$AssetIndexPath = Join-Path $IndexesDir "$AssetIndexId.json"
if (-not (Test-Path $AssetIndexPath)) {
    Invoke-WebRequest -Uri $VerData.assetIndex.url -OutFile $AssetIndexPath -UseBasicParsing
}
$AssetIndex = Get-Content $AssetIndexPath -Raw | ConvertFrom-Json
$MissingAssets = @()
foreach ($prop in $AssetIndex.objects.PSObject.Properties) {
    $assetName = $prop.Name
    if ($LightweightMode -and ($assetName -like 'minecraft/sounds/*')) { continue }
    $hash = $prop.Value.hash
    $sub = $hash.Substring(0, 2)
    $objPath = Join-Path $ObjectsDir "$sub\\$hash"
    if (-not (Test-Path $objPath)) {
        $MissingAssets += @{ Url = "https://resources.download.minecraft.net/$sub/$hash"; Path = $objPath }
    }
}
if ($LightweightMode) {
    Write-Host "[Assets] Modo Economico ativo: baixando apenas assets essenciais ($($MissingAssets.Count) arquivo(s))." -ForegroundColor Gray
}
Download-BatchFast $MissingAssets 'Assets'

# Suporte a versoes classicas (1.0 - 1.6.4) que usam virtual/legacy ou resources
if ($AssetIndex.virtual -eq $true -or $AssetIndex.map_to_resources -eq $true) {
    $LegacyBase = if ($AssetIndex.map_to_resources -eq $true) { Join-Path $InstanceDir 'resources' } else { Join-Path $AssetsDir 'virtual\\legacy' }
    foreach ($prop in $AssetIndex.objects.PSObject.Properties) {
        $assetName = $prop.Name
        if ($LightweightMode -and ($assetName -like 'minecraft/sounds/*')) { continue }
        $hash = $prop.Value.hash
        $sub = $hash.Substring(0, 2)
        $srcObj = Join-Path $ObjectsDir "$sub\\$hash"
        if (Test-Path $srcObj) {
            $dstLegacy = Join-Path $LegacyBase ($assetName -replace '/', '\\')
            if (-not (Test-Path $dstLegacy)) {
                $ldir = Split-Path $dstLegacy -Parent
                if (-not (Test-Path $ldir)) { New-Item -ItemType Directory -Path $ldir -Force | Out-Null }
                Copy-Item -LiteralPath $srcObj -Destination $dstLegacy -Force -ErrorAction SilentlyContinue
            }
        }
    }
}

# 6. Configurar Mod Loader (Vanilla / Fabric / Forge / NeoForge) e Arguments
$MainClass = $VerData.mainClass
$ExtraJvmArgs = New-Object System.Collections.Generic.List[string]
$ExtraGameArgs = New-Object System.Collections.Generic.List[string]

function Collect-Args($argList, [System.Collections.Generic.List[string]]$target) {
    if (-not $argList) { return }
    foreach ($item in $argList) {
        if ($item -is [string]) {
            $target.Add($item)
        } elseif ($item.value) {
            if ($item.rules) {
                $ok = $false
                foreach ($r in $item.rules) {
                    if ($r.features) { $ok = $false; break }
                    if ($r.os -and $r.os.name -and $r.os.name -ne 'windows') { continue }
                    if ($r.os -and $r.os.arch -and $r.os.arch -eq 'x86') { continue }
                    if ($r.action -eq 'allow') { $ok = $true }
                }
                if (-not $ok) { continue }
            }
            if ($item.value -is [array]) {
                foreach ($v in $item.value) { $target.Add([string]$v) }
            } else {
                $target.Add([string]$item.value)
            }
        }
    }
}

if ($VerData.arguments) {
    Collect-Args $VerData.arguments.jvm $ExtraJvmArgs
    Collect-Args $VerData.arguments.game $ExtraGameArgs
} elseif ($VerData.minecraftArguments) {
    foreach ($part in ($VerData.minecraftArguments -split ' ')) {
        if ($part) { $ExtraGameArgs.Add($part) }
    }
}

$VersionNameFinal = $McVersion

if ($LoaderType -eq 'fabric') {
    $FabricLoaders = $null
    try {
        $FabricLoaders = Invoke-RestMethod -Uri "https://meta.fabricmc.net/v2/versions/loader/$McVersion"
    } catch {
        $FabricLoaders = $null
    }
    if (-not $FabricLoaders -or $FabricLoaders.Count -eq 0) {
        Write-Host "[Fabric] A versao $McVersion nao possui suporte ao Fabric (Fabric requer 1.14+). Iniciando em modo Vanilla..." -ForegroundColor Yellow
        $LoaderType = 'vanilla'
    } else {
        $ResolvedLoader = $LoaderVersion
        $ValidVersions = @($FabricLoaders | ForEach-Object { [string]$_.loader.version })
        if (-not $ResolvedLoader -or ($ValidVersions -notcontains $ResolvedLoader)) {
            $ResolvedLoader = $ValidVersions[0]
        }
        Write-Host "[Fabric] Carregando Fabric Loader $ResolvedLoader..." -ForegroundColor Yellow
        $FabricUrl = "https://meta.fabricmc.net/v2/versions/loader/$McVersion/$ResolvedLoader/profile/json"
        $FabricProf = Invoke-RestMethod -Uri $FabricUrl
        $MainClass = $FabricProf.mainClass
        $VersionNameFinal = $FabricProf.id
        $MissingFabric = @()
        foreach ($fl in $FabricProf.libraries) {
            $rel = Resolve-MavenCoord $fl.name
            $dest = Join-Path $LibrariesDir ($rel -replace '/', '\\')
            if (-not (Try-CopySkLib $rel $dest)) {
                $baseUrl = if ($fl.url) { $fl.url.TrimEnd('/') } else { 'https://maven.fabricmc.net' }
                $MissingFabric += @{ Url = "$baseUrl/$rel"; Path = $dest }
            }
            $key = Get-LibKey $fl.name $rel
            $ClasspathMap[$key] = $dest
        }
        Download-BatchFast $MissingFabric 'Fabric'
        if ($FabricProf.arguments) {
            Collect-Args $FabricProf.arguments.jvm $ExtraJvmArgs
            Collect-Args $FabricProf.arguments.game $ExtraGameArgs
        }
    }
} elseif ($LoaderType -eq 'quilt') {
    $QuiltLoaders = $null
    try {
        $QuiltLoaders = Invoke-RestMethod -Uri "https://meta.quiltmc.org/v3/versions/loader/$McVersion"
    } catch {
        $QuiltLoaders = $null
    }
    if (-not $QuiltLoaders -or $QuiltLoaders.Count -eq 0) {
        Write-Host "[Quilt] A versao $McVersion nao possui suporte ao Quilt. Iniciando em modo Vanilla..." -ForegroundColor Yellow
        $LoaderType = 'vanilla'
    } else {
        $ResolvedLoader = $LoaderVersion
        $ValidQ = @($QuiltLoaders | ForEach-Object { [string]$_.loader.version })
        if (-not $ResolvedLoader -or ($ValidQ -notcontains $ResolvedLoader)) {
            $ResolvedLoader = $ValidQ[0]
        }
        Write-Host "[Quilt] Carregando Quilt Loader $ResolvedLoader..." -ForegroundColor Yellow
        $QuiltUrl = "https://meta.quiltmc.org/v3/versions/loader/$McVersion/$ResolvedLoader/profile/json"
        $QuiltProf = Invoke-RestMethod -Uri $QuiltUrl
        $MainClass = $QuiltProf.mainClass
        $VersionNameFinal = $QuiltProf.id
        $MissingQuilt = @()
        foreach ($ql in $QuiltProf.libraries) {
            $rel = Resolve-MavenCoord $ql.name
            $dest = Join-Path $LibrariesDir ($rel -replace '/', '\\')
            if (-not (Try-CopySkLib $rel $dest)) {
                $baseUrl = if ($ql.url) { $ql.url.TrimEnd('/') } else { 'https://maven.quiltmc.org/repository/release' }
                $MissingQuilt += @{ Url = "$baseUrl/$rel"; Path = $dest }
            }
            $key = Get-LibKey $ql.name $rel
            $ClasspathMap[$key] = $dest
        }
        Download-BatchFast $MissingQuilt 'Quilt'
        if ($QuiltProf.arguments) {
            Collect-Args $QuiltProf.arguments.jvm $ExtraJvmArgs
            Collect-Args $QuiltProf.arguments.game $ExtraGameArgs
        }
    }
} elseif ($LoaderType -eq 'neoforge' -or $LoaderType -eq 'forge') {
    $ResolvedLoader = $LoaderVersion
    $ForgeCoord = "$McVersion-$ResolvedLoader"
    if ($LoaderType -eq 'neoforge') {
        try {
            $neoXml = Invoke-RestMethod -Uri 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml'
            $neoList = @($neoXml.metadata.versioning.versions.version | ForEach-Object { [string]$_ })
            $mcParts = $McVersion.Split('.')
            $mcMajor = [int]($mcParts[0])
            $neoPrefix = if ($mcMajor -ge 26) { "$McVersion." } else { "$($mcParts[1]).$(if ($mcParts.Count -ge 3) { $mcParts[2] } else { '0' })." }
            $neoValid = @($neoList | Where-Object { $_.StartsWith($neoPrefix) })
            if ($neoValid.Count -eq 0) {
                Write-Host "[NeoForge] A versao $McVersion nao possui NeoForge publicado. Iniciando em modo Vanilla..." -ForegroundColor Yellow
                $LoaderType = 'vanilla'
            } elseif (-not $ResolvedLoader -or ($neoValid -notcontains $ResolvedLoader)) {
                $ResolvedLoader = $neoValid[$neoValid.Count - 1]
                Write-Host "[NeoForge] Ajustado automaticamente para build real $ResolvedLoader (compativel com $McVersion)..." -ForegroundColor Yellow
            }
        } catch {}
    } else {
        try {
            $fPromos = Invoke-RestMethod -Uri 'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json'
            $fMeta = Invoke-RestMethod -Uri 'https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml'
            $fAll = @($fMeta.metadata.versioning.versions.version | ForEach-Object { [string]$_ })
            $fMatching = @($fAll | Where-Object { $_.StartsWith("$McVersion-") })
            if ($fMatching.Count -eq 0) {
                Write-Host "[Forge] A versao $McVersion nao possui Forge publicado. Iniciando em modo Vanilla..." -ForegroundColor Yellow
                $LoaderType = 'vanilla'
            } else {
                $exactCoord = $fMatching | Where-Object { $_ -eq "$McVersion-$ResolvedLoader" -or $_.StartsWith("$McVersion-$ResolvedLoader-") } | Select-Object -First 1
                if (-not $exactCoord) {
                    $rec = $fPromos.promos."$McVersion-recommended"
                    $lat = $fPromos.promos."$McVersion-latest"
                    $pick = if ($rec) { $rec } elseif ($lat) { $lat } else { '' }
                    if ($pick) {
                        $exactCoord = $fMatching | Where-Object { $_ -eq "$McVersion-$pick" -or $_.StartsWith("$McVersion-$pick-") } | Select-Object -First 1
                    }
                    if (-not $exactCoord) { $exactCoord = $fMatching[$fMatching.Count - 1] }
                    $ResolvedLoader = $exactCoord.Substring($McVersion.Length + 1)
                    Write-Host "[Forge] Ajustado automaticamente para build real $ResolvedLoader (compativel com $McVersion)..." -ForegroundColor Yellow
                }
                $ForgeCoord = $exactCoord
            }
        } catch {}
    }

    if ($LoaderType -ne 'vanilla') {
        Write-Host "[$LoaderType] Configurando $LoaderType $ResolvedLoader..." -ForegroundColor Yellow
        $InstallerDir = Join-Path $RootDir 'installers'
        if (-not (Test-Path $InstallerDir)) { New-Item -ItemType Directory -Path $InstallerDir -Force | Out-Null }
        $ProfilesFile = Join-Path $RootDir 'launcher_profiles.json'
        if (-not (Test-Path $ProfilesFile)) {
            [IO.File]::WriteAllText($ProfilesFile, '{"profiles":{}}', (New-Object System.Text.UTF8Encoding $false))
        } else {
            # Remove eventual UTF-8 BOM antigo para evitar erro Gson nos instaladores Forge/NeoForge 1.21.11+
            try {
                $pfBytes = [IO.File]::ReadAllBytes($ProfilesFile)
                if ($pfBytes.Length -ge 3 -and $pfBytes[0] -eq 0xEF -and $pfBytes[1] -eq 0xBB -and $pfBytes[2] -eq 0xBF) {
                    $cleanPf = [Text.Encoding]::UTF8.GetString($pfBytes, 3, $pfBytes.Length - 3)
                    [IO.File]::WriteAllText($ProfilesFile, $cleanPf, (New-Object System.Text.UTF8Encoding $false))
                }
            } catch {}
        }

        $InstalledLoaderJson = $null
        $AllVerJsons = Get-ChildItem -Path $VersionsDir -Filter '*.json' -Recurse -ErrorAction SilentlyContinue
        foreach ($vf in $AllVerJsons) {
            $dn = $vf.Directory.Name
            if (($LoaderType -eq 'neoforge' -and $dn -eq "neoforge-$ResolvedLoader") -or ($LoaderType -eq 'forge' -and $dn -eq "$McVersion-forge-$ResolvedLoader")) {
                $InstalledLoaderJson = $vf
                break
            }
        }
        if (-not $InstalledLoaderJson) {
            foreach ($vf in $AllVerJsons) {
                $dn = $vf.Directory.Name
                if (($LoaderType -eq 'neoforge' -and $dn -like "*neoforge*$ResolvedLoader*") -or ($LoaderType -eq 'forge' -and $dn -like "*$McVersion*forge*$ResolvedLoader*")) {
                    $InstalledLoaderJson = $vf
                    break
                }
            }
        }

        if (-not $InstalledLoaderJson) {
            $InstUrl = if ($LoaderType -eq 'neoforge') {
                "https://maven.neoforged.net/releases/net/neoforged/neoforge/$ResolvedLoader/neoforge-$ResolvedLoader-installer.jar"
            } else {
                "https://maven.minecraftforge.net/net/minecraftforge/forge/$ForgeCoord/forge-$ForgeCoord-installer.jar"
            }
            $InstJar = Join-Path $InstallerDir "$LoaderType-$McVersion-$ResolvedLoader-installer.jar"
            if (-not (Test-Path $InstJar) -or ((Get-Item $InstJar).Length -lt 50000)) {
                Write-Host "[$LoaderType] Baixando instalador oficial ($InstUrl)..." -ForegroundColor Cyan
                Invoke-WebRequest -Uri $InstUrl -OutFile $InstJar -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1' }
            }
            $instZip = $null
            if ($LoaderType -eq 'forge') {
                try {
                    $instZip = [System.IO.Compression.ZipFile]::OpenRead($InstJar)
                    $profEntry = $instZip.Entries | Where-Object { $_.FullName -eq 'install_profile.json' } | Select-Object -First 1
                    if ($profEntry) {
                        $sr = New-Object System.IO.StreamReader($profEntry.Open(), [System.Text.Encoding]::UTF8)
                        $profText = $sr.ReadToEnd()
                        $sr.Dispose()
                        $profObj = $profText | ConvertFrom-Json
                        if ($profObj.versionInfo -and $profObj.install -and $profObj.install.filePath -and $profObj.install.path) {
                            Write-Host "[$LoaderType] Instalador legado detectado (Minecraft $McVersion). Extraindo perfil e biblioteca universal..." -ForegroundColor Cyan
                            $vId = if ($profObj.install.target) { [string]$profObj.install.target } else { [string]$profObj.versionInfo.id }
                            $uRel = Resolve-MavenCoord ([string]$profObj.install.path)
                            $uDest = Join-Path $LibrariesDir ($uRel -replace '/', '\\')
                            $uDir = Split-Path $uDest -Parent
                            if (-not (Test-Path $uDir)) { New-Item -ItemType Directory -Path $uDir -Force | Out-Null }
                            $uFile = ([string]$profObj.install.filePath).Replace('\\', '/')
                            $uEntry = $instZip.Entries | Where-Object { $_.FullName -eq $uFile -or $_.Name -eq (Split-Path $uFile -Leaf) } | Select-Object -First 1
                            if (-not $uEntry) {
                                throw "Biblioteca universal '$uFile' nao encontrada dentro do instalador Forge."
                            }
                            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($uEntry, $uDest, $true)
                            $vDir = Join-Path $VersionsDir $vId
                            if (-not (Test-Path $vDir)) { New-Item -ItemType Directory -Path $vDir -Force | Out-Null }
                            $vJsonPath = Join-Path $vDir "$vId.json"
                            $vJsonText = $profObj.versionInfo | ConvertTo-Json -Depth 25
                            [IO.File]::WriteAllText($vJsonPath, $vJsonText, (New-Object System.Text.UTF8Encoding $false))
                            $InstalledLoaderJson = Get-Item $vJsonPath
                            Write-Host "[$LoaderType] Perfil legado $vId instalado com sucesso!" -ForegroundColor Green
                        }
                    }
                } catch {
                    Write-Host "[$LoaderType] Aviso ao ler install_profile.json: $($_.Exception.Message)" -ForegroundColor DarkYellow
                } finally {
                    if ($instZip) { try { $instZip.Dispose() } catch {} }
                }
            }
            if (-not $InstalledLoaderJson) {
                Write-Host "[$LoaderType] Instalando cliente (pode levar 15-30s)..." -ForegroundColor Cyan
                $prevEap = $ErrorActionPreference
                $ErrorActionPreference = 'Continue'
                & $JavaPair.Java -jar $InstJar --installClient $RootDir
                $instExit = $LASTEXITCODE
                $ErrorActionPreference = $prevEap
                if ($instExit -ne 0) {
                    Remove-Item $InstJar -Force -ErrorAction SilentlyContinue
                    throw "Instalador do $LoaderType falhou (codigo $instExit) para Minecraft $McVersion."
                }
                $InstalledLoaderJson = Get-ChildItem -Path $VersionsDir -Filter '*.json' -Recurse -ErrorAction SilentlyContinue |
                    Where-Object {
                        $dn = $_.Directory.Name
                        ($LoaderType -eq 'neoforge' -and $dn -like "*neoforge*$ResolvedLoader*") -or
                        ($LoaderType -eq 'forge' -and $dn -like "*$McVersion*forge*$ResolvedLoader*") -or
                        ($LoaderType -eq 'forge' -and $dn -like "*$McVersion*forge*")
                    } |
                    Sort-Object LastWriteTime -Descending |
                    Select-Object -First 1
            }
        }

        if (-not $InstalledLoaderJson) {
            throw "Nao foi possivel localizar o perfil JSON instalado do $LoaderType para $McVersion."
        }

        $LoaderData = Get-Content $InstalledLoaderJson.FullName -Raw | ConvertFrom-Json
        $MainClass = $LoaderData.mainClass
        $VersionNameFinal = $LoaderData.id
        $MissingLoaderLibs = @()
        foreach ($ll in $LoaderData.libraries) {
            if ($ll.rules -and (-not (Test-LibRules $ll.rules))) { continue }
            if ($ll.clientreq -eq $false) { continue }
            if ($ll.downloads -and $ll.downloads.artifact) {
                $rel = $ll.downloads.artifact.path
                $dest = Join-Path $LibrariesDir ($rel -replace '/', '\\')
                if (-not (Try-CopySkLib $rel $dest) -and $ll.downloads.artifact.url) {
                    $MissingLoaderLibs += @{ Url = $ll.downloads.artifact.url; Path = $dest }
                }
                $key = Get-LibKey $ll.name $rel
                $ClasspathMap[$key] = $dest
            } elseif ($ll.name) {
                $rel = Resolve-MavenCoord $ll.name
                $dest = Join-Path $LibrariesDir ($rel -replace '/', '\\')
                if (-not (Try-CopySkLib $rel $dest)) {
                    if ($ll.url) {
                        $libBase = $ll.url.TrimEnd('/').Replace('http://files.minecraftforge.net/maven', 'https://maven.minecraftforge.net')
                        $MissingLoaderLibs += @{ Url = "$libBase/$rel"; Path = $dest }
                    } elseif ($ll.name -notlike 'net.minecraftforge:forge:*') {
                        $MissingLoaderLibs += @{ Url = "https://libraries.minecraft.net/$rel"; Path = $dest }
                    }
                }
                $key = Get-LibKey $ll.name $rel
                $ClasspathMap[$key] = $dest
            }
        }
        Download-BatchFast $MissingLoaderLibs $LoaderType
        if ($LoaderData.arguments) {
            Collect-Args $LoaderData.arguments.jvm $ExtraJvmArgs
            Collect-Args $LoaderData.arguments.game $ExtraGameArgs
        } elseif ($LoaderData.minecraftArguments) {
            $ExtraGameArgs.Clear()
            foreach ($part in ($LoaderData.minecraftArguments -split ' ')) {
                if ($part) { $ExtraGameArgs.Add($part) }
            }
        }
    }
}

# 7. Baixar Mods, Shaders, Modpacks e Resource Packs do Catalogo (Modrinth)
function Save-ContentFileSafe([string]$url, [string]$destPath, [bool]$validateZip) {
    $parent = Split-Path $destPath -Parent
    if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    $tmp = "$destPath.tntxk.tmp"
    for ($try = 1; $try -le 2; $try++) {
        try {
            if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
            Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
            if (-not (Test-Path $tmp) -or (Get-Item $tmp).Length -lt 64) { throw "Arquivo vazio ou incompleto." }
            if ($validateZip) {
                $zCheck = $null
                try {
                    $zCheck = [System.IO.Compression.ZipFile]::OpenRead($tmp)
                    if ($zCheck.Entries.Count -lt 1) { throw "ZIP sem entradas." }
                } finally {
                    if ($zCheck) { try { $zCheck.Dispose() } catch {} }
                }
            }
            Move-Item -LiteralPath $tmp -Destination $destPath -Force
            return $true
        } catch {
            if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
            if ($try -eq 2) {
                Write-Host "  ! Falha ao baixar/validar $(Split-Path $destPath -Leaf): $($_.Exception.Message)" -ForegroundColor DarkYellow
            }
        }
    }
    return $false
}

if ($CatalogMods.Count -gt 0) {
    Write-Host "[Conteudo] Verificando $($CatalogMods.Count) item(ns) (mods/shaders/modpacks/recursos)..." -ForegroundColor Cyan
    foreach ($item in $CatalogMods) {
        $kind = if ($item.Kind) { $item.Kind } else { 'mod' }
        if (($kind -eq 'mod' -or $kind -eq 'modpack') -and $LoaderType -eq 'vanilla') { continue }

        $targetDir = if ($kind -eq 'shader') { $ShaderpacksDir } elseif ($kind -eq 'resourcepack') { $ResourcepacksDir } elseif ($kind -eq 'modpack') { $ModpacksDir } else { $ModsDir }
        $existing = Get-ChildItem -Path $targetDir -Filter "*$($item.Slug)*" -ErrorAction SilentlyContinue
        if ($existing) { continue }

        try {
            $vers = $null
            if ($kind -eq 'mod' -or $kind -eq 'modpack') {
                $api1 = "https://api.modrinth.com/v2/project/$($item.Slug)/version?loaders=%5B%22$LoaderType%22%5D&game_versions=%5B%22$McVersion%22%5D"
                $vers = Invoke-RestMethod -Uri $api1 -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
                if (-not $vers -or $vers.Count -eq 0) {
                    Write-Host "  ! [$kind] $($item.Name) ainda nao possui versao para $McVersion ($LoaderType) - pulando para evitar crash." -ForegroundColor DarkYellow
                    continue
                }
            } else {
                $api1 = "https://api.modrinth.com/v2/project/$($item.Slug)/version?game_versions=%5B%22$McVersion%22%5D"
                $vers = Invoke-RestMethod -Uri $api1 -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
                if (-not $vers -or $vers.Count -eq 0) {
                    $api2 = "https://api.modrinth.com/v2/project/$($item.Slug)/version"
                    $vers = Invoke-RestMethod -Uri $api2 -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
                }
            }

            if ($vers -and $vers.Count -gt 0) {
                $fileObj = ($vers[0].files | Where-Object { $_.primary } | Select-Object -First 1)
                if (-not $fileObj) { $fileObj = $vers[0].files | Select-Object -First 1 }
                if (-not $fileObj) { continue }

                $outPath = Join-Path $targetDir $fileObj.filename
                $isZipKind = ($outPath -match '\\.(jar|zip|mrpack)$')
                Write-Host "  + Baixando [$kind] $($item.Name)..." -ForegroundColor Gray
                [void](Save-ContentFileSafe -url $fileObj.url -destPath $outPath -validateZip $isZipKind)

                if ($kind -eq 'mod' -and $vers[0].dependencies) {
                    foreach ($dep in $vers[0].dependencies) {
                        if ($dep.dependency_type -ne 'required' -or -not $dep.project_id) { continue }
                        try {
                            $depProj = Invoke-RestMethod -Uri "https://api.modrinth.com/v2/project/$($dep.project_id)" -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
                            $depSlug = [string]$depProj.slug
                            if (-not $depSlug) { continue }
                            $depExisting = Get-ChildItem -Path $ModsDir -Filter "*$depSlug*" -ErrorAction SilentlyContinue
                            if ($depExisting) { continue }
                            $depUrl = "https://api.modrinth.com/v2/project/$depSlug/version?loaders=%5B%22$LoaderType%22%5D&game_versions=%5B%22$McVersion%22%5D"
                            $depVers = Invoke-RestMethod -Uri $depUrl -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.16' }
                            if ($depVers -and $depVers.Count -gt 0) {
                                $depFile = ($depVers[0].files | Where-Object { $_.primary } | Select-Object -First 1)
                                if (-not $depFile) { $depFile = $depVers[0].files | Select-Object -First 1 }
                                if ($depFile) {
                                    $depOut = Join-Path $ModsDir $depFile.filename
                                    if (-not (Test-Path $depOut)) {
                                        Write-Host "  + Baixando dependencia obrigatoria $($depProj.title)..." -ForegroundColor Gray
                                        [void](Save-ContentFileSafe -url $depFile.url -destPath $depOut -validateZip ($depOut -match '\\.(jar|zip)$'))
                                    }
                                }
                            }
                        } catch {}
                    }
                }

                if ($kind -eq 'modpack' -and (Test-Path $outPath)) {
                    Write-Host "  + Extraindo modpack $($item.Name) para a instancia..." -ForegroundColor Yellow
                    try {
                        $mrZip = [System.IO.Compression.ZipFile]::OpenRead($outPath)
                        $idxEntry = $mrZip.Entries | Where-Object { $_.FullName -eq 'modrinth.index.json' } | Select-Object -First 1
                        $packDownloads = @()
                        if ($idxEntry) {
                            $sr = New-Object System.IO.StreamReader($idxEntry.Open(), [System.Text.Encoding]::UTF8)
                            $mrIdx = $sr.ReadToEnd() | ConvertFrom-Json
                            $sr.Dispose()
                            foreach ($pf in $mrIdx.files) {
                                if ($pf.env -and $pf.env.client -eq 'unsupported') { continue }
                                if (-not $pf.downloads -or $pf.downloads.Count -eq 0) { continue }
                                $destFile = Join-Path $InstanceDir ($pf.path -replace '/', '\\')
                                if (-not (Test-Path $destFile)) {
                                    $packDownloads += @{ Url = [string]$pf.downloads[0]; Path = $destFile }
                                }
                            }
                        }
                        foreach ($entry in $mrZip.Entries) {
                            if ($entry.FullName -match '^(overrides|client-overrides)/(.+)$' -and -not $entry.FullName.EndsWith('/')) {
                                $relOv = $Matches[2] -replace '/', '\\'
                                $ovDest = Join-Path $InstanceDir $relOv
                                $ovDir = Split-Path $ovDest -Parent
                                if (-not (Test-Path $ovDir)) { New-Item -ItemType Directory -Path $ovDir -Force | Out-Null }
                                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $ovDest, $true)
                            }
                        }
                        $mrZip.Dispose()
                        if ($packDownloads.Count -gt 0) {
                            Download-BatchFast $packDownloads "Modpack ($($item.Name))"
                        }
                    } catch {
                        Write-Host "  ! Nao foi possivel extrair modpack $($item.Name): $($_.Exception.Message)" -ForegroundColor DarkYellow
                    }
                }
            }
        } catch {}
    }
}

# 7b. Verificar integridade profunda de mods .jar (incluindo kotlin-reflect interno no Fabric)
function Test-FlkJarDeep([string]$jarPath) {
    $outerZip = $null
    $innerZip = $null
    $tmpInner = Join-Path ([IO.Path]::GetTempPath()) ("tntxk-kref-" + [Guid]::NewGuid().ToString('N') + ".jar")
    try {
        if (-not (Test-Path $jarPath) -or (Get-Item $jarPath).Length -lt 50000) { return $false }
        $outerZip = [System.IO.Compression.ZipFile]::OpenRead($jarPath)
        $krefEntry = $outerZip.Entries | Where-Object { $_.FullName -like 'META-INF/jars/kotlin-reflect-*.jar' } | Select-Object -First 1
        if (-not $krefEntry) { return $false }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($krefEntry, $tmpInner, $true)
        $innerZip = [System.IO.Compression.ZipFile]::OpenRead($tmpInner)
        $kbEntry = $innerZip.Entries | Where-Object { $_.FullName -eq 'kotlin/reflect/jvm/internal/impl/builtins/KotlinBuiltIns$2.class' } | Select-Object -First 1
        if (-not $kbEntry -or $kbEntry.Length -lt 500) { return $false }
        $s = $kbEntry.Open()
        $hdr = New-Object byte[] 4
        $read = $s.Read($hdr, 0, 4)
        $s.Dispose()
        return ($read -eq 4 -and $hdr[0] -eq 0xCA -and $hdr[1] -eq 0xFE -and $hdr[2] -eq 0xBA -and $hdr[3] -eq 0xBE)
    } catch {
        return $false
    } finally {
        if ($innerZip) { try { $innerZip.Dispose() } catch {} }
        if ($outerZip) { try { $outerZip.Dispose() } catch {} }
        if (Test-Path $tmpInner) { Remove-Item -LiteralPath $tmpInner -Force -ErrorAction SilentlyContinue }
    }
}

function Repair-FabricKotlinAndCache([bool]$clearFabricCache) {
    $didChange = $false
    if ($clearFabricCache) {
        foreach ($sub in @('processedMods', 'remappedJars')) {
            $cacheDir = Join-Path (Join-Path $InstanceDir '.fabric') $sub
            if (Test-Path $cacheDir) {
                Remove-Item -LiteralPath $cacheDir -Recurse -Force -ErrorAction SilentlyContinue
                Write-Host "[Auto-Reparo] Cache .fabric\\$sub limpo." -ForegroundColor Green
                $didChange = $true
            }
        }
    }
    if (-not (Test-Path $ModsDir)) { return $didChange }
    try {
        $flkVers = Invoke-RestMethod -Uri "https://api.modrinth.com/v2/project/fabric-language-kotlin/version?loaders=%5B%22fabric%22%5D&game_versions=%5B%22$McVersion%22%5D" -Headers @{ 'User-Agent' = 'TnTxkLauncher/2.3.17' }
        if ($flkVers -and $flkVers.Count -gt 0) {
            $flkFile = ($flkVers[0].files | Where-Object { $_.primary } | Select-Object -First 1)
            if (-not $flkFile) { $flkFile = $flkVers[0].files | Select-Object -First 1 }
            if ($flkFile) {
                $expectedSha1 = if ($flkFile.hashes -and $flkFile.hashes.sha1) { ([string]$flkFile.hashes.sha1).ToLowerInvariant() } else { '' }
                $flkDest = Join-Path $ModsDir $flkFile.filename
                $oldFlk = @(Get-ChildItem -Path $ModsDir -Filter 'fabric-language-kotlin*.jar' -File -ErrorAction SilentlyContinue)
                $needsDownload = -not (Test-Path $flkDest)
                if (-not $needsDownload) {
                    if (-not (Test-FlkJarDeep $flkDest)) {
                        $needsDownload = $true
                        Write-Host "[Auto-Reparo] kotlin-reflect interno corrompido em $($flkFile.filename). Rebaixando..." -ForegroundColor Yellow
                    } elseif ($expectedSha1) {
                        $actualSha1 = (Get-FileHash -LiteralPath $flkDest -Algorithm SHA1).Hash.ToLowerInvariant()
                        if ($actualSha1 -ne $expectedSha1) {
                            $needsDownload = $true
                            Write-Host "[Auto-Reparo] SHA1 invalido em $($flkFile.filename). Rebaixando copia oficial..." -ForegroundColor Yellow
                        }
                    }
                }
                if ($needsDownload) {
                    if (Save-ContentFileSafe -url $flkFile.url -destPath $flkDest -validateZip $true) {
                        if (Test-FlkJarDeep $flkDest) {
                            foreach ($of in $oldFlk) {
                                if ($of.FullName -ne $flkDest) { Remove-Item -LiteralPath $of.FullName -Force -ErrorAction SilentlyContinue }
                            }
                            Write-Host "[Auto-Reparo] fabric-language-kotlin verificado e pronto: $($flkFile.filename)" -ForegroundColor Green
                            $didChange = $true
                        } else {
                            Write-Host "[Auto-Reparo] Aviso: arquivo baixado de fabric-language-kotlin nao passou na validacao interna." -ForegroundColor DarkYellow
                        }
                    }
                } elseif ($oldFlk.Count -gt 1) {
                    foreach ($of in $oldFlk) {
                        if ($of.FullName -ne $flkDest) {
                            Remove-Item -LiteralPath $of.FullName -Force -ErrorAction SilentlyContinue
                            Write-Host "[Auto-Reparo] Duplicata antiga removida: $($of.Name)" -ForegroundColor Green
                            $didChange = $true
                        }
                    }
                }
            }
        }
    } catch {}
    return $didChange
}

if ($LoaderType -eq 'fabric' -and (Test-Path $ModsDir)) {
    $flkFound = @(Get-ChildItem -Path $ModsDir -Filter 'fabric-language-kotlin*.jar' -File -ErrorAction SilentlyContinue)
    $needFlkPreRepair = ($flkFound.Count -gt 1)
    foreach ($mj in (Get-ChildItem -Path $ModsDir -Filter '*.jar' -File -ErrorAction SilentlyContinue)) {
        $zTest = $null
        try {
            if ($mj.Length -lt 100) { throw "Arquivo muito pequeno ($($mj.Length) bytes)." }
            $zTest = [System.IO.Compression.ZipFile]::OpenRead($mj.FullName)
            if ($zTest.Entries.Count -lt 1) { throw "JAR vazio." }
        } catch {
            Write-Host "  ! [Mods] Arquivo corrompido detectado: $($mj.Name) ($($_.Exception.Message))" -ForegroundColor DarkYellow
            if ($mj.Name -like '*fabric-language-kotlin*') {
                $needFlkPreRepair = $true
                Remove-Item -LiteralPath $mj.FullName -Force -ErrorAction SilentlyContinue
            }
        } finally {
            if ($zTest) { try { $zTest.Dispose() } catch {} }
        }
    }
    if (-not $needFlkPreRepair -and $flkFound.Count -eq 1) {
        if (-not (Test-FlkJarDeep $flkFound[0].FullName)) {
            Write-Host "  ! [Mods] $($flkFound[0].Name) falhou na verificacao interna de kotlin-reflect." -ForegroundColor Yellow
            $needFlkPreRepair = $true
        }
    }
    if ($needFlkPreRepair) {
        [void](Repair-FabricKotlinAndCache $true)
    }
}

# 8. Autenticacao (Offline com UUID padrao Mojang ou Microsoft Real Device Code)
$AccessToken = '0'
$UserType = 'legacy'
$FinalUser = $AccountUser
$FinalUuid = $AccountUuid
try {
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $offBytes = $md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes("OfflinePlayer:$FinalUser"))
    $offBytes[6] = [byte](($offBytes[6] -band 0x0f) -bor 0x30)
    $offBytes[8] = [byte](($offBytes[8] -band 0x3f) -bor 0x80)
    $hexOff = -join ($offBytes | ForEach-Object { $_.ToString('x2') })
    $FinalUuid = "{0}-{1}-{2}-{3}-{4}" -f $hexOff.Substring(0,8), $hexOff.Substring(8,4), $hexOff.Substring(12,4), $hexOff.Substring(16,4), $hexOff.Substring(20,12)
    $md5.Dispose()
} catch {}

if ($AccountType -eq 'microsoft') {
    $TokenCacheFile = Join-Path $RootDir "ms-token-$AccountUser.json"
    $NeedAuth = $true
    if (Test-Path $TokenCacheFile) {
        try {
            $cached = Get-Content $TokenCacheFile -Raw | ConvertFrom-Json
            if ($cached.access_token -and $cached.expires_at -gt ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())) {
                $AccessToken = $cached.access_token
                $FinalUuid = $cached.uuid
                $FinalUser = $cached.username
                $UserType = 'msa'
                $NeedAuth = $false
            }
        } catch {}
    }

    if ($NeedAuth) {
        Write-Host "[Microsoft] Iniciando login Xbox Live / Microsoft..." -ForegroundColor Cyan
        $ClientId = '00000000402b5328'
        try {
            $dc = Invoke-RestMethod -Method Post -Uri 'https://login.live.com/oauth20_devicecode.srf' -Body @{
                client_id = $ClientId
                scope = 'service::user.auth.xboxlive.com::MBI_SSL'
            }
            Write-Host "==========================================================" -ForegroundColor Yellow
            Write-Host "  Entre no link: $($dc.verification_uri)" -ForegroundColor White
            Write-Host "  Digite o codigo: $($dc.user_code)" -ForegroundColor Green
            Write-Host "==========================================================" -ForegroundColor Yellow
            Start-Process $dc.verification_uri | Out-Null

            $deadline = (Get-Date).AddMinutes(3)
            while ((Get-Date) -lt $deadline) {
                Start-Sleep -Seconds ([Math]::Max(3, [int]$dc.interval))
                try {
                    $tok = Invoke-RestMethod -Method Post -Uri 'https://login.live.com/oauth20_token.srf' -Body @{
                        grant_type = 'urn:ietf:params:oauth:grant-type:device_code'
                        client_id = $ClientId
                        device_code = $dc.device_code
                    }
                    if ($tok.access_token) {
                        $xblBody = @{
                            Properties = @{ AuthMethod = 'RPS'; SiteName = 'user.auth.xboxlive.com'; RpsTicket = $tok.access_token }
                            RelyingParty = 'http://auth.xboxlive.com'
                            TokenType = 'JWT'
                        } | ConvertTo-Json -Depth 5
                        $xbl = Invoke-RestMethod -Method Post -Uri 'https://user.auth.xboxlive.com/user/authenticate' -ContentType 'application/json' -Body $xblBody

                        $xstsBody = @{
                            Properties = @{ SandboxId = 'RETAIL'; UserTokens = @($xbl.Token) }
                            RelyingParty = 'rp://api.minecraftservices.com/'
                            TokenType = 'JWT'
                        } | ConvertTo-Json -Depth 5
                        $xsts = Invoke-RestMethod -Method Post -Uri 'https://xsts.auth.xboxlive.com/xsts/authorize' -ContentType 'application/json' -Body $xstsBody

                        $uhs = $xsts.DisplayClaims.xui[0].uhs
                        $mcBody = @{ identityToken = "XBL3.0 x=$uhs;$($xsts.Token)" } | ConvertTo-Json
                        $mcAuth = Invoke-RestMethod -Method Post -Uri 'https://api.minecraftservices.com/authentication/login_with_xbox' -ContentType 'application/json' -Body $mcBody
                        $mcProf = Invoke-RestMethod -Uri 'https://api.minecraftservices.com/minecraft/profile' -Headers @{ Authorization = "Bearer $($mcAuth.access_token)" }

                        $AccessToken = $mcAuth.access_token
                        $FinalUuid = $mcProf.id
                        $FinalUser = $mcProf.name
                        $UserType = 'msa'
                        $tokenJson = @{
                            access_token = $AccessToken
                            uuid = $FinalUuid
                            username = $FinalUser
                            expires_at = ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 72000)
                        } | ConvertTo-Json
                        [IO.File]::WriteAllText($TokenCacheFile, $tokenJson, (New-Object System.Text.UTF8Encoding $false))
                        Write-Host "[Microsoft] Autenticado como $FinalUser!" -ForegroundColor Green
                        break
                    }
                } catch {}
            }
        } catch {
            Write-Host "[Microsoft] Usando modo local pois a autenticacao nao foi concluida." -ForegroundColor DarkYellow
        }
    }
}

# 9. Montar argumentos finais substituindo todos os placeholders Mojang/Forge/Fabric
$IncludeRawClientJar = ($LoaderType -eq 'vanilla') -or ($LoaderType -eq 'fabric') -or ($LoaderType -eq 'quilt') -or ($MainClass -like '*launchwrapper*')
if ($IncludeRawClientJar) {
    $ClasspathMap['minecraft:client'] = $McJarPath
}
$FullClasspath = ($ClasspathMap.Values | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique) -join ';'

function Replace-McTokens([string]$s) {
    $s = $s.Replace('\${natives_directory}', $NativesDir)
    $s = $s.Replace('\${launcher_name}', 'TnTxk')
    $s = $s.Replace('\${launcher_version}', '1.0')
    $s = $s.Replace('\${classpath}', $FullClasspath)
    $s = $s.Replace('\${classpath_separator}', ';')
    $s = $s.Replace('\${library_directory}', $LibrariesDir)
    $s = $s.Replace('\${version_name}', $VersionNameFinal)
    $s = $s.Replace('\${auth_player_name}', $FinalUser)
    $s = $s.Replace('\${game_directory}', $InstanceDir)
    $s = $s.Replace('\${assets_root}', $AssetsDir)
    $s = $s.Replace('\${game_assets}', $AssetsDir)
    $s = $s.Replace('\${assets_index_name}', $AssetIndexId)
    $s = $s.Replace('\${auth_uuid}', $FinalUuid)
    $s = $s.Replace('\${auth_access_token}', $AccessToken)
    $s = $s.Replace('\${auth_session}', $AccessToken)
    $s = $s.Replace('\${user_type}', $UserType)
    $s = $s.Replace('\${version_type}', 'TnTxk')
    $s = $s.Replace('\${user_properties}', '{}')
    $s = $s.Replace('\${clientid}', '0')
    $s = $s.Replace('\${auth_xuid}', '0')
    return $s
}

# 9b. Servidor local de Skin/Capa (authlib-injector + Yggdrasil) compativel com Multiplayer
$SkinRs = $null
$SkinPort = 0
$AuthlibJar = Join-Path $ToolsDir 'authlib-injector-1.2.8.jar'
$IsPreAuthlib = ($McVersion -match '^1\\.(0|1|2|3|4|5|6)(\\.|$)') -or ($McVersion -match '^(b1|a1|rd-|c0)')
$UseLocalSkinServer = ($AccountType -eq 'offline') -and (-not $DisableSkinHook) -and (-not $IsPreAuthlib) -and ($HasSkinFile -or $HasCapeFile)
$RootMetaB64 = ''

if ($UseLocalSkinServer) {
    if ((Test-Path $AuthlibJar) -and ((Get-Item $AuthlibJar).Length -lt 50000)) {
        Remove-Item $AuthlibJar -Force -ErrorAction SilentlyContinue
    }
    if (-not (Test-Path $AuthlibJar)) {
        Write-Host "[Skin] Baixando modulo de skin no jogo (authlib-injector 1.2.8)..." -ForegroundColor Cyan
        $aiUrls = New-Object System.Collections.Generic.List[string]
        try {
            $aiMeta = Invoke-RestMethod -Uri 'https://authlib-injector.yushi.moe/artifact/latest.json' -TimeoutSec 8
            if ($aiMeta -and $aiMeta.download_url) { $aiUrls.Add([string]$aiMeta.download_url) }
        } catch {}
        $aiUrls.Add('https://authlib-injector.yushi.moe/artifact/56/authlib-injector-1.2.8.jar')
        $aiUrls.Add('https://github.com/yushijinhun/authlib-injector/releases/download/v1.2.8/authlib-injector-1.2.8.jar')
        $aiUrls.Add('https://bmclapi2.bangbang93.com/mirrors/authlib-injector/artifact/56/authlib-injector-1.2.8.jar')
        foreach ($u in ($aiUrls | Select-Object -Unique)) {
            try {
                Invoke-WebRequest -Uri $u -OutFile $AuthlibJar -UseBasicParsing -TimeoutSec 20
                if ((Test-Path $AuthlibJar) -and ((Get-Item $AuthlibJar).Length -gt 50000)) { break }
            } catch {}
            Remove-Item $AuthlibJar -Force -ErrorAction SilentlyContinue
        }
    }

    if ((Test-Path $AuthlibJar) -and ((Get-Item $AuthlibJar).Length -gt 50000)) {
        try {
            $tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
            $tcp.Start()
            $SkinPort = $tcp.LocalEndpoint.Port
            $tcp.Stop()

            function ConvertTo-DerLen([int]$len) {
                if ($len -lt 128) { return [byte[]]@([byte]$len) }
                $bytes = New-Object System.Collections.Generic.List[byte]
                $n = $len
                while ($n -gt 0) { $bytes.Insert(0, [byte]($n -band 255)); $n = $n -shr 8 }
                $bytes.Insert(0, [byte](128 -bor $bytes.Count))
                return $bytes.ToArray()
            }
            function ConvertTo-DerInt([byte[]]$raw) {
                $ms = New-Object System.IO.MemoryStream
                $ms.WriteByte(2)
                if ($raw[0] -ge 128) {
                    $lenBytes = ConvertTo-DerLen ($raw.Length + 1)
                    $ms.Write($lenBytes, 0, $lenBytes.Length)
                    $ms.WriteByte(0)
                } else {
                    $lenBytes = ConvertTo-DerLen $raw.Length
                    $ms.Write($lenBytes, 0, $lenBytes.Length)
                }
                $ms.Write($raw, 0, $raw.Length)
                return $ms.ToArray()
            }
            function ConvertTo-DerSeq([byte[]]$inner) {
                $ms = New-Object System.IO.MemoryStream
                $ms.WriteByte(48)
                $lenBytes = ConvertTo-DerLen $inner.Length
                $ms.Write($lenBytes, 0, $lenBytes.Length)
                $ms.Write($inner, 0, $inner.Length)
                return $ms.ToArray()
            }

            $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider(2048)
            $rsaParams = $rsa.ExportParameters($false)
            $modInt = ConvertTo-DerInt $rsaParams.Modulus
            $expInt = ConvertTo-DerInt $rsaParams.Exponent
            $rsaBody = New-Object byte[] ($modInt.Length + $expInt.Length)
            [Array]::Copy($modInt, 0, $rsaBody, 0, $modInt.Length)
            [Array]::Copy($expInt, 0, $rsaBody, $modInt.Length, $expInt.Length)
            $rsaPubSeq = ConvertTo-DerSeq $rsaBody
            $bitMs = New-Object System.IO.MemoryStream
            $bitMs.WriteByte(3)
            $bitLen = ConvertTo-DerLen ($rsaPubSeq.Length + 1)
            $bitMs.Write($bitLen, 0, $bitLen.Length)
            $bitMs.WriteByte(0)
            $bitMs.Write($rsaPubSeq, 0, $rsaPubSeq.Length)
            $bitBytes = $bitMs.ToArray()
            $algId = [byte[]]@(48,13,6,9,42,134,72,134,247,13,1,1,1,5,0)
            $spkiInner = New-Object byte[] ($algId.Length + $bitBytes.Length)
            [Array]::Copy($algId, 0, $spkiInner, 0, $algId.Length)
            [Array]::Copy($bitBytes, 0, $spkiInner, $algId.Length, $bitBytes.Length)
            $spki = ConvertTo-DerSeq $spkiInner
            $spkiB64 = [Convert]::ToBase64String($spki)
            $pemLines = for ($pi = 0; $pi -lt $spkiB64.Length; $pi += 64) { $spkiB64.Substring($pi, [Math]::Min(64, $spkiB64.Length - $pi)) }
            $pubPem = "-----BEGIN PUBLIC KEY-----\`n" + ($pemLines -join "\`n") + "\`n-----END PUBLIC KEY-----\`n"

            $SkinFileBytes = if ($HasSkinFile) { [IO.File]::ReadAllBytes($SkinFile) } else { $null }
            $CapeFileBytes = if ($HasCapeFile) { [IO.File]::ReadAllBytes($CapeFile) } else { $null }
            $sha1 = [System.Security.Cryptography.SHA1]::Create()
            $SkinHash = if ($SkinFileBytes) { (-join ($sha1.ComputeHash($SkinFileBytes) | ForEach-Object { $_.ToString('x2') })) } else { 'default' }
            $CapeHash = if ($CapeFileBytes) { (-join ($sha1.ComputeHash($CapeFileBytes) | ForEach-Object { $_.ToString('x2') })) } else { 'default' }
            $sha1.Dispose()

            $SkinUrl = "http://127.0.0.1:$SkinPort/textures/skin-$SkinHash.png"
            $CapeUrl = "http://127.0.0.1:$SkinPort/textures/cape-$CapeHash.png"

            $UuidClean = ($FinalUuid -replace '-', '').ToLowerInvariant()
            $texInner = [ordered]@{}
            if ($HasSkinFile) {
                $skinEntry = [ordered]@{ url = $SkinUrl }
                if ($SkinModel -eq 'slim') { $skinEntry['metadata'] = @{ model = 'slim' } }
                $texInner['SKIN'] = $skinEntry
            }
            if ($HasCapeFile) {
                $texInner['CAPE'] = @{ url = $CapeUrl }
            }
            $texPayloadJson = ([ordered]@{
                timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                profileId = $UuidClean
                profileName = $FinalUser
                signatureRequired = $true
                textures = $texInner
            } | ConvertTo-Json -Depth 5 -Compress)
            $texValueB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($texPayloadJson))
            $sigBytes = $rsa.SignData([Text.Encoding]::UTF8.GetBytes($texValueB64), [System.Security.Cryptography.CryptoConfig]::MapNameToOID('SHA1'))
            $texSigB64 = [Convert]::ToBase64String($sigBytes)

            $ProfileRespJson = (@{
                id = $UuidClean
                name = $FinalUser
                properties = @(
                    @{ name = 'textures'; value = $texValueB64; signature = $texSigB64 }
                )
            } | ConvertTo-Json -Depth 5 -Compress)

            $SimpleProfileJson = (@{
                id = $UuidClean
                name = $FinalUser
            } | ConvertTo-Json -Compress)

            $mcSkinsArr = if ($HasSkinFile) {
                @(@{
                    id = $FinalUuid
                    state = 'ACTIVE'
                    url = $SkinUrl
                    variant = if ($SkinModel -eq 'slim') { 'SLIM' } else { 'CLASSIC' }
                })
            } else { @() }
            $mcCapesArr = if ($HasCapeFile) {
                @(@{
                    id = $FinalUuid
                    state = 'ACTIVE'
                    url = $CapeUrl
                    alias = 'TnTxk'
                })
            } else { @() }
            $McServicesProfileJson = (@{
                id = $UuidClean
                name = $FinalUser
                skins = $mcSkinsArr
                capes = $mcCapesArr
            } | ConvertTo-Json -Depth 5 -Compress)

            $AuthRefreshJson = (@{
                accessToken = $UuidClean
                clientToken = $UuidClean
                selectedProfile = @{ id = $UuidClean; name = $FinalUser }
                availableProfiles = @(@{ id = $UuidClean; name = $FinalUser })
            } | ConvertTo-Json -Depth 4 -Compress)

            $PrivilegesJson = (@{
                privileges = @{
                    onlineChat = @{ enabled = $true }
                    multiplayerServer = @{ enabled = $true }
                    multiplayerRealms = @{ enabled = $true }
                    telemetry = @{ enabled = $false }
                }
                profanityFilterPreferences = @{ profanityFilterOn = $false }
            } | ConvertTo-Json -Depth 5 -Compress)

            $RootMetaJson = (@{
                meta = @{
                    serverName = 'TnTxk'
                    implementationName = 'TnTxkSkin'
                    implementationVersion = '1.1'
                    'feature.non_email_login' = $true
                }
                skinDomains = @('127.0.0.1', 'localhost')
                signaturePublickey = $pubPem
            } | ConvertTo-Json -Depth 5 -Compress)
            $RootMetaB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($RootMetaJson))

            $SkinRs = [PowerShell]::Create()
            [void]$SkinRs.AddScript({
                param($Port, $UuidCleanParam, $UserParam, $RootJson, $ProfileJson, $SimpleJson, $McProfileJson, $AuthJson, $PrivJson, $SkinBytes, $CapeBytes)
                [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
                function Invoke-MojangGet([string]$Url) {
                    try {
                        $req = [System.Net.HttpWebRequest]::Create($Url)
                        $req.Method = 'GET'
                        $req.Timeout = 3500
                        $req.ReadWriteTimeout = 3500
                        $req.UserAgent = 'TnTxkLauncher/2.3.12'
                        $resp = $req.GetResponse()
                        try {
                            $code = [int]$resp.StatusCode
                            if ($code -eq 204) { return @{ Code = 204; Body = '' } }
                            $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
                            $txt = $sr.ReadToEnd()
                            $sr.Close()
                            return @{ Code = $code; Body = $txt }
                        } finally { $resp.Close() }
                    } catch [System.Net.WebException] {
                        if ($_.Exception.Response) {
                            try {
                                $cCode = [int]$_.Exception.Response.StatusCode
                                $_.Exception.Response.Close()
                                return @{ Code = $cCode; Body = '' }
                            } catch {}
                        }
                        return @{ Code = 204; Body = '' }
                    } catch { return @{ Code = 204; Body = '' } }
                }
                function Invoke-MojangPost([string]$Url, [string]$JsonBody) {
                    try {
                        $req = [System.Net.HttpWebRequest]::Create($Url)
                        $req.Method = 'POST'
                        $req.ContentType = 'application/json'
                        $req.Timeout = 3500
                        $req.ReadWriteTimeout = 3500
                        $req.UserAgent = 'TnTxkLauncher/2.3.12'
                        $rawB = [Text.Encoding]::UTF8.GetBytes($JsonBody)
                        $req.ContentLength = $rawB.Length
                        $os = $req.GetRequestStream()
                        $os.Write($rawB, 0, $rawB.Length)
                        $os.Close()
                        $resp = $req.GetResponse()
                        try {
                            $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
                            $txt = $sr.ReadToEnd()
                            $sr.Close()
                            return $txt
                        } finally { $resp.Close() }
                    } catch { return '[]' }
                }
                $L = New-Object System.Net.HttpListener
                $L.Prefixes.Add("http://127.0.0.1:$Port/")
                $L.Start()
                while ($L.IsListening) {
                    $c = $null
                    try { $c = $L.GetContext() } catch { break }
                    try {
                        $p = $c.Request.Url.AbsolutePath.ToLowerInvariant()
                        $qs = $c.Request.Url.Query
                        $res = $c.Response
                        if ($p -eq '/__stop') {
                            $res.StatusCode = 200
                            try { $res.OutputStream.Close() } catch {}
                            $L.Stop()
                            break
                        } elseif ($p -eq '/' -or $p -eq '') {
                            $b = [Text.Encoding]::UTF8.GetBytes($RootJson)
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '/textures/skin*' -and $SkinBytes) {
                            $res.ContentType = 'image/png'
                            $res.ContentLength64 = $SkinBytes.Length
                            $res.OutputStream.Write($SkinBytes, 0, $SkinBytes.Length)
                        } elseif ($p -like '/textures/cape*' -and $CapeBytes) {
                            $res.ContentType = 'image/png'
                            $res.ContentLength64 = $CapeBytes.Length
                            $res.OutputStream.Write($CapeBytes, 0, $CapeBytes.Length)
                        } elseif ($p -like '*privileges*' -or $p -like '*player/attributes*') {
                            $b = [Text.Encoding]::UTF8.GetBytes($PrivJson)
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '*rollout*') {
                            $b = [Text.Encoding]::UTF8.GetBytes('{"feature":"msamigration","rollout":false}')
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '*player/certificates*') {
                            $errB = [Text.Encoding]::UTF8.GetBytes('{"error":"Unauthorized"}')
                            $res.StatusCode = 401
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $errB.Length
                            $res.OutputStream.Write($errB, 0, $errB.Length)
                        } elseif ($p -eq '/minecraftservices/minecraft/profile' -or $p -eq '/minecraft/profile') {
                            $b = [Text.Encoding]::UTF8.GetBytes($McProfileJson)
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '*blockedservers*') {
                            $res.StatusCode = 200
                            $res.ContentType = 'text/plain; charset=utf-8'
                            $res.ContentLength64 = 0
                        } elseif ($p -like '/authserver/refresh*' -or $p -like '/authserver/authenticate*') {
                            $b = [Text.Encoding]::UTF8.GetBytes($AuthJson)
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '/authserver/validate*' -or $p -like '/sessionserver/session/minecraft/join*') {
                            $res.StatusCode = 204
                        } elseif ($p -like '/sessionserver/session/minecraft/profile/*') {
                            $reqUuid = ($p.Split('/')[-1] -replace '-', '').ToLowerInvariant()
                            if ($reqUuid -eq $UuidCleanParam) {
                                $b = [Text.Encoding]::UTF8.GetBytes($ProfileJson)
                                $res.ContentType = 'application/json; charset=utf-8'
                                $res.ContentLength64 = $b.Length
                                $res.OutputStream.Write($b, 0, $b.Length)
                            } else {
                                $mResp = Invoke-MojangGet ("https://sessionserver.mojang.com/session/minecraft/profile/$reqUuid" + $qs)
                                if ($mResp.Code -eq 200 -and $mResp.Body) {
                                    $b = [Text.Encoding]::UTF8.GetBytes($mResp.Body)
                                    $res.ContentType = 'application/json; charset=utf-8'
                                    $res.ContentLength64 = $b.Length
                                    $res.OutputStream.Write($b, 0, $b.Length)
                                } else {
                                    $res.StatusCode = 204
                                }
                            }
                        } elseif ($p -like '*/users/profiles/minecraft/*') {
                            $reqName = $c.Request.Url.AbsolutePath.Split('/')[-1]
                            if ($reqName -ieq $UserParam) {
                                $b = [Text.Encoding]::UTF8.GetBytes($SimpleJson)
                                $res.ContentType = 'application/json; charset=utf-8'
                                $res.ContentLength64 = $b.Length
                                $res.OutputStream.Write($b, 0, $b.Length)
                            } else {
                                $mResp = Invoke-MojangGet ("https://api.mojang.com/users/profiles/minecraft/" + [Uri]::EscapeDataString($reqName))
                                if ($mResp.Code -eq 200 -and $mResp.Body) {
                                    $b = [Text.Encoding]::UTF8.GetBytes($mResp.Body)
                                    $res.ContentType = 'application/json; charset=utf-8'
                                    $res.ContentLength64 = $b.Length
                                    $res.OutputStream.Write($b, 0, $b.Length)
                                } else {
                                    $res.StatusCode = 204
                                }
                            }
                        } elseif ($p -like '*profiles/minecraft*') {
                            $bodyTxt = ''
                            try {
                                $srIn = New-Object System.IO.StreamReader($c.Request.InputStream, [Text.Encoding]::UTF8)
                                $bodyTxt = $srIn.ReadToEnd()
                                $srIn.Close()
                            } catch {}
                            $reqNames = @()
                            try {
                                if ($bodyTxt) { $reqNames = @(($bodyTxt | ConvertFrom-Json)) }
                            } catch {}
                            $mergedList = New-Object System.Collections.Generic.List[string]
                            $otherNames = New-Object System.Collections.Generic.List[string]
                            $includedHost = $false
                            foreach ($rn in $reqNames) {
                                $rns = [string]$rn
                                if (-not $rns) { continue }
                                if ($rns -ieq $UserParam) {
                                    if (-not $includedHost) {
                                        $mergedList.Add($SimpleJson)
                                        $includedHost = $true
                                    }
                                } else {
                                    $otherNames.Add($rns)
                                }
                            }
                            if ($otherNames.Count -gt 0) {
                                try {
                                    $othersJson = ConvertTo-Json -InputObject @($otherNames.ToArray()) -Compress
                                    $mArrTxt = Invoke-MojangPost 'https://api.mojang.com/profiles/minecraft' $othersJson
                                    if ($mArrTxt -and $mArrTxt.Trim().StartsWith('[')) {
                                        $mItems = @(($mArrTxt | ConvertFrom-Json))
                                        foreach ($mi in $mItems) {
                                            if ($mi -and $mi.id -and $mi.name) {
                                                $mergedList.Add(($mi | ConvertTo-Json -Compress))
                                            }
                                        }
                                    }
                                } catch {}
                            }
                            $outArr = '[' + ($mergedList -join ',') + ']'
                            $b = [Text.Encoding]::UTF8.GetBytes($outArr)
                            $res.ContentType = 'application/json; charset=utf-8'
                            $res.ContentLength64 = $b.Length
                            $res.OutputStream.Write($b, 0, $b.Length)
                        } elseif ($p -like '/sessionserver/session/minecraft/hasjoined*') {
                            $reqJoinUser = [string]$c.Request.QueryString['username']
                            if ($reqJoinUser -and ($reqJoinUser -ieq $UserParam)) {
                                $b = [Text.Encoding]::UTF8.GetBytes($ProfileJson)
                                $res.ContentType = 'application/json; charset=utf-8'
                                $res.ContentLength64 = $b.Length
                                $res.OutputStream.Write($b, 0, $b.Length)
                            } else {
                                # Never return host UUID for friends joining LAN; proxy real Mojang verification cleanly
                                $mResp = Invoke-MojangGet ("https://sessionserver.mojang.com/session/minecraft/hasJoined" + $qs)
                                if ($mResp.Code -eq 200 -and $mResp.Body) {
                                    $b = [Text.Encoding]::UTF8.GetBytes($mResp.Body)
                                    $res.ContentType = 'application/json; charset=utf-8'
                                    $res.ContentLength64 = $b.Length
                                    $res.OutputStream.Write($b, 0, $b.Length)
                                } else {
                                    $res.StatusCode = 204
                                }
                            }
                        } else {
                            $res.StatusCode = 204
                        }
                        try { $res.OutputStream.Close() } catch {}
                    } catch {
                        try { if ($c -and $c.Response) { $c.Response.Abort() } } catch {}
                    }
                }
            }).AddArgument($SkinPort).AddArgument($UuidClean).AddArgument($FinalUser).AddArgument($RootMetaJson).AddArgument($ProfileRespJson).AddArgument($SimpleProfileJson).AddArgument($McServicesProfileJson).AddArgument($AuthRefreshJson).AddArgument($PrivilegesJson).AddArgument($SkinFileBytes).AddArgument($CapeFileBytes)
            $null = $SkinRs.BeginInvoke()
            $AccessToken = $UuidClean
            $UserType = 'mojang'
            Write-Host "[Skin] Skin ($SkinModel) e capa prontas para carregar no jogo!" -ForegroundColor Green
        } catch {
            $SkinPort = 0
            Write-Host "[Skin] Nao foi possivel iniciar servidor local de skin: $($_.Exception.Message)" -ForegroundColor DarkYellow
        }
    }
}

# 9c. Rede IPv4, skipMultiplayerWarning e regra silenciosa de Firewall (quando Administrador) para LAN
try {
    $optsPath = Join-Path $InstanceDir 'options.txt'
    if (Test-Path $optsPath) {
        $optsRaw = [IO.File]::ReadAllText($optsPath, [Text.Encoding]::UTF8)
        if ($optsRaw -notmatch 'skipMultiplayerWarning:') {
            [IO.File]::AppendAllText($optsPath, ([Environment]::NewLine + 'skipMultiplayerWarning:true' + [Environment]::NewLine), (New-Object System.Text.UTF8Encoding $false))
        }
    } else {
        [IO.File]::WriteAllText($optsPath, ('skipMultiplayerWarning:true' + [Environment]::NewLine), (New-Object System.Text.UTF8Encoding $false))
    }
} catch {}
try {
    $isWinAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($isWinAdmin) {
        $fwRuleName = "TnTxk-Java-$RequiredJava"
        if (-not (Get-NetFirewallRule -DisplayName $fwRuleName -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -DisplayName $fwRuleName -Direction Inbound -Program $JavaPair.Java -Action Allow -Profile Any -ErrorAction SilentlyContinue | Out-Null
            New-NetFirewallRule -DisplayName "$fwRuleName-w" -Direction Inbound -Program $JavaPair.Javaw -Action Allow -Profile Any -ErrorAction SilentlyContinue | Out-Null
        }
    }
} catch {}

# Limite seguro de RAM para evitar travamento ou crash por falta de memoria no Windows
try {
    $osMem = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
    if ($osMem -and $osMem.TotalVisibleMemorySize -gt 0) {
        $totalPcMb = [math]::Floor($osMem.TotalVisibleMemorySize / 1024)
        $safeMaxMb = [math]::Max(1024, $totalPcMb - 1536)
        if ($RamMb -gt $safeMaxMb) {
            Write-Host "[RAM] Ajustando limite de $($RamMb)MB para $($safeMaxMb)MB para evitar crash no Windows." -ForegroundColor Yellow
            $RamMb = $safeMaxMb
        }
    }
} catch {}

$FinalJvmArgs = New-Object System.Collections.Generic.List[string]
$FinalJvmArgs.Add("-Xmx$($RamMb)M")
$HasPreferIpv4 = ($JvmExtraArgs -like '*preferIPv4Stack*')
$HasCustomGc = $false
if ($IsOpenJ9) {
    Write-Host "[Motor] Aplicando flags leves e anti-crash para IBM Semeru OpenJ9..." -ForegroundColor Cyan
    $FinalJvmArgs.Add("-Xgcpolicy:gencon")
    $FinalJvmArgs.Add("-Xshareclasses:none")
    $FinalJvmArgs.Add("-Xtune:virtualized")
    foreach ($extra in ($JvmExtraArgs -split ' ')) {
        if (-not $extra) { continue }
        # Remove flags exclusivas de HotSpot que causam erro/aviso no OpenJ9
        if ($extra -match '^-XX:(\\+UseG1GC|\\+UseZGC|\\+UseShenandoahGC|\\+ParallelRefProcEnabled|\\+UnlockExperimentalVMOptions|\\+DisableExplicitGC|\\+PerfDisableSharedMem|G1|MaxGCPauseMillis=)') { continue }
        $FinalJvmArgs.Add($extra)
    }
} else {
    foreach ($extra in ($JvmExtraArgs -split ' ')) {
        if (-not $extra) { continue }
        if ($extra -match '^-XX:\\+Use.*GC$') { $HasCustomGc = $true }
        $FinalJvmArgs.Add($extra)
    }
    if (-not $HasCustomGc) {
        $FinalJvmArgs.Add("-XX:+UseG1GC")
    }
    $AntiCrashHotSpot = @(
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:G1NewSizePercent=20',
        '-XX:G1ReservePercent=20',
        '-XX:MaxGCPauseMillis=50',
        '-XX:G1HeapRegionSize=32M',
        '-XX:+DisableExplicitGC',
        '-XX:+PerfDisableSharedMem'
    )
    foreach ($flag in $AntiCrashHotSpot) {
        $flagKey = ($flag -split '=')[0]
        if (-not ($FinalJvmArgs | Where-Object { $_ -like "$flagKey*" })) {
            $FinalJvmArgs.Add($flag)
        }
    }
}
if (-not $HasPreferIpv4) {
    $FinalJvmArgs.Add("-Djava.net.preferIPv4Stack=true")
}
if ($SkinPort -gt 0 -and (Test-Path $AuthlibJar)) {
    $FinalJvmArgs.Add("-javaagent:$AuthlibJar=http://127.0.0.1:$SkinPort")
    if ($RootMetaB64) { $FinalJvmArgs.Add("-Dauthlibinjector.yggdrasil.prefetched=$RootMetaB64") }
    $FinalJvmArgs.Add("-Dauthlibinjector.noShowServerName")
    $FinalJvmArgs.Add("-Dauthlibinjector.side=client")
}

$HasCp = $false
foreach ($a in $ExtraJvmArgs) {
    $resolved = Replace-McTokens $a
    if ($resolved -eq '-cp' -or $resolved -eq '-classpath') { $HasCp = $true }
    $FinalJvmArgs.Add($resolved)
}
if (-not $HasCp) {
    $FinalJvmArgs.Add("-Djava.library.path=$NativesDir")
    $FinalJvmArgs.Add("-cp")
    $FinalJvmArgs.Add($FullClasspath)
}
$FinalJvmArgs.Add($MainClass)

foreach ($g in $ExtraGameArgs) {
    $FinalJvmArgs.Add((Replace-McTokens $g))
}

if ($DirectServerAddr) {
    $srvClean = $DirectServerAddr.Trim()
    $srvHost = $srvClean
    $srvPort = '25565'
    if ($srvClean -match '^([^:]+):([0-9]+)$') {
        $srvHost = $Matches[1]
        $srvPort = $Matches[2]
    }
    $IsModernQuickPlay = ($McVersion -match '^(2[6-9]|3[0-9])\\.') -or ($McVersion -match '^1\\.(2[0-9])\\.')
    if ($IsModernQuickPlay) {
        $FinalJvmArgs.Add("--quickPlayMultiplayer")
        $FinalJvmArgs.Add("$($srvHost):$($srvPort)")
    } else {
        $FinalJvmArgs.Add("--server")
        $FinalJvmArgs.Add($srvHost)
        $FinalJvmArgs.Add("--port")
        $FinalJvmArgs.Add($srvPort)
    }
    Write-Host "[Multiplayer] Conectando direto no amigo/servidor: $($srvHost):$($srvPort)" -ForegroundColor Cyan
}

$UsedAuthlibAgent = ($SkinPort -gt 0 -and (Test-Path $AuthlibJar))
Write-Host "[TnTxk] Abrindo janela do Minecraft ($McVersion - $LoaderType)..." -ForegroundColor Green
$JvmArgsArray = $FinalJvmArgs.ToArray()
function Get-LatestCrashSummary {
    $resObj = @{ Text = ''; Lines = @(); IsModKotlinCrash = $false; Source = '' }
    try {
        $crashDir = Join-Path $InstanceDir 'crash-reports'
        $latestCrash = if (Test-Path $crashDir) { Get-ChildItem -Path $crashDir -Filter '*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 } else { $null }
        if ($latestCrash -and $latestCrash.LastWriteTime -gt (Get-Date).AddMinutes(-5)) {
            $lines = @(Get-Content -LiteralPath $latestCrash.FullName -ErrorAction SilentlyContinue)
            $resObj.Lines = $lines
            $resObj.Text = ($lines -join [Environment]::NewLine)
            $resObj.Source = "Crash Report: $($latestCrash.Name)"
        } else {
            $logFile = Join-Path (Join-Path $InstanceDir 'logs') 'latest.log'
            if (Test-Path $logFile) {
                $lines = @(Get-Content -LiteralPath $logFile -Tail 160 -ErrorAction SilentlyContinue)
                $resObj.Lines = $lines
                $resObj.Text = ($lines -join [Environment]::NewLine)
                $resObj.Source = 'latest.log'
            }
        }
        $dt = $resObj.Text
        if ($LoaderType -eq 'fabric' -and $dt -and ($dt -match 'Failed to load class file' -or $dt -match 'KotlinBuiltIns' -or $dt -match 'silk-core') -and ($dt -match 'kotlin' -or $dt -match 'fabric-language-kotlin' -or $dt -match 'silk-core')) {
            $resObj.IsModKotlinCrash = $true
        }
    } catch {}
    return $resObj
}

$DidKotlinRepairRetry = $false
Push-Location $InstanceDir
$prevEapGame = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    & $JavaPair.Java @JvmArgsArray
    $ExitCode = $LASTEXITCODE
    $crashInfo = if ($ExitCode -ne 0) { Get-LatestCrashSummary } else { $null }
    if ($ExitCode -ne 0 -and $crashInfo -and $crashInfo.IsModKotlinCrash) {
        Write-Host ""
        Write-Host "[Auto-Reparo] Erro de carregamento Kotlin / silk-core detectado no Fabric!" -ForegroundColor Cyan
        $repaired = Repair-FabricKotlinAndCache $true
        if ($repaired -and -not $DidKotlinRepairRetry) {
            $DidKotlinRepairRetry = $true
            Write-Host "[Auto-Reparo] Reabrindo $McVersion ($LoaderType) apos reparar cache/Kotlin..." -ForegroundColor Cyan
            & $JavaPair.Java @JvmArgsArray
            $ExitCode = $LASTEXITCODE
            $crashInfo = if ($ExitCode -ne 0) { Get-LatestCrashSummary } else { $null }
        }
    } elseif ($ExitCode -ne 0 -and $UsedAuthlibAgent -and (-not ($crashInfo -and $crashInfo.Text -match 'EntrypointException'))) {
        Write-Host ""
        Write-Host "[Skin] O jogo fechou (codigo $ExitCode) com o injetor de skin local ativo." -ForegroundColor Yellow
        Write-Host "[Skin] Tentando abrir $McVersion ($LoaderType) novamente sem o injetor de skin..." -ForegroundColor Cyan
        $RetryArgs = @($FinalJvmArgs | Where-Object { $_ -notlike '-javaagent:*authlib-injector*' -and $_ -notlike '-Dauthlibinjector.*' })
        & $JavaPair.Java @RetryArgs
        $ExitCode = $LASTEXITCODE
        $crashInfo = if ($ExitCode -ne 0) { Get-LatestCrashSummary } else { $null }
    }
} finally {
    $ErrorActionPreference = $prevEapGame
    Pop-Location
    if ($SkinPort -gt 0) {
        try { Invoke-WebRequest -Uri "http://127.0.0.1:$SkinPort/__stop" -UseBasicParsing -TimeoutSec 2 | Out-Null } catch {}
    }
    if ($SkinRs) {
        try { $SkinRs.Stop(); $SkinRs.Dispose() } catch {}
    }
}
if ($ExitCode -ne 0) {
    Write-Host "[TnTxk] O jogo encerrou com codigo $ExitCode. Resumo do erro:" -ForegroundColor Red
    try {
        if (-not $crashInfo) { $crashInfo = Get-LatestCrashSummary }
        $diagText = $crashInfo.Text
        if ($crashInfo.Lines.Count -gt 0) {
            Write-Host "[$($crashInfo.Source)] Causa raiz:" -ForegroundColor Yellow
            $lastCausedIdx = -1
            for ($ci = 0; $ci -lt $crashInfo.Lines.Count; $ci++) {
                if ($crashInfo.Lines[$ci] -match '^\\s*Caused by:') {
                    Write-Host $crashInfo.Lines[$ci] -ForegroundColor Red
                    $lastCausedIdx = $ci
                }
            }
            if ($lastCausedIdx -ge 0) {
                $endIdx = [Math]::Min($crashInfo.Lines.Count - 1, $lastCausedIdx + 6)
                for ($ci = $lastCausedIdx + 1; $ci -le $endIdx; $ci++) {
                    Write-Host $crashInfo.Lines[$ci] -ForegroundColor DarkYellow
                }
            } else {
                $crashInfo.Lines | Select-Object -Last 20 | ForEach-Object { Write-Host $_ -ForegroundColor DarkYellow }
            }
        }
        if ($crashInfo.IsModKotlinCrash) {
            Write-Host "[Diagnostico] O erro vem da dupla silk-core + fabric-language-kotlin (veja as linhas 'Caused by:' vermelhas acima)." -ForegroundColor Yellow
            Write-Host "[Diagnostico] Se mesmo apos o auto-reparo continuar fechando, teste atualizar ou remover o mod que usa Silk (ex: silk-all / veinminer) ou enviar a ultima linha 'Caused by:'." -ForegroundColor Yellow
        }
        if ($diagText -match 'Unsupported class file major version') {
            Write-Host "[Dica] Incompatibilidade de versao de bytecode/Java detectada. Tente atualizar o Fabric Loader e os mods (ou trocar o motor Java nas Configuracoes)." -ForegroundColor Yellow
        }
    } catch {}
    if (-not $IsEmbedded) { Read-Host "Pressione ENTER para sair" }
    exit $ExitCode
}
Write-Host "[TnTxk] Minecraft encerrado normalmente." -ForegroundColor Gray
} catch {
    Write-Host ""
    Write-Host "[ERRO TNTXK] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host $_.ScriptStackTrace -ForegroundColor DarkGray
    if (-not $IsEmbedded) { Read-Host "Pressione ENTER para sair" }
    exit 1
}
`;
}

export function generateTnTxkDesktopGuiScript(): string {
  return `<#
  TnTxk Desktop Launcher (Windows PowerShell + WinForms GUI)
  Interface grafica nativa no Windows inspirada no SKlauncher.
  Cria/Lista/Apaga instancias, seleciona conta Offline/Microsoft,
  verifica e baixa Java automaticamente e inicia o Minecraft de verdade.
#>

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Net.Http

$RootDir = Join-Path $env:APPDATA '.tntxk'
$InstRoot = Join-Path $RootDir 'instances'
$RuntimeRoot = Join-Path $RootDir 'runtime'
$ConfigFile = Join-Path $RootDir 'tntxk-desktop-config.json'

foreach ($d in @($RootDir, $InstRoot, $RuntimeRoot)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

function Load-Config {
    if (Test-Path $ConfigFile) {
        try { return (Get-Content $ConfigFile -Raw | ConvertFrom-Json) } catch {}
    }
    return [PSCustomObject]@{
        username = 'TnTxkPlayer'
        accountType = 'offline'
        ramMb = 4096
        instances = @(
            [PSCustomObject]@{ name = 'Survival TnTxk'; mcVersion = '1.21.4'; loader = 'fabric'; loaderVersion = '0.16.10' },
            [PSCustomObject]@{ name = 'Vanilla 1.21.5'; mcVersion = '1.21.5'; loader = 'vanilla'; loaderVersion = 'Oficial' }
        )
    }
}

function Save-Config($cfg) {
    [IO.File]::WriteAllText($ConfigFile, ($cfg | ConvertTo-Json -Depth 10), (New-Object System.Text.UTF8Encoding $false))
}

function Get-ReqJava([string]$ver) {
    if ($ver -match '^([2-9][6-9]|[3-9]\\d)w') { return 25 }
    if ($ver -match '^2[45]w') { return 21 }
    $parts = $ver.Split('.')
    $major = if ($parts.Count -gt 0 -and ($parts[0] -replace '[^0-9]', '')) { [int]($parts[0] -replace '[^0-9]', '') } else { 1 }
    $minor = if ($parts.Count -gt 1 -and ($parts[1] -replace '[^0-9]', '')) { [int]($parts[1] -replace '[^0-9]', '') } else { 0 }
    $patch = if ($parts.Count -gt 2 -and ($parts[2] -replace '[^0-9]', '')) { [int]($parts[2] -replace '[^0-9]', '') } else { 0 }
    if ($major -ge 26 -or ($major -eq 1 -and $minor -ge 22)) { return 25 }
    if ($minor -ge 21 -or ($minor -eq 20 -and $patch -ge 5)) { return 21 }
    if ($minor -ge 18) { return 17 }
    if ($minor -eq 17) { return 16 }
    return 8
}

$Cfg = Load-Config

$InstallDir = Join-Path $env:LOCALAPPDATA 'TnTxkLauncher'
$IconFile = Join-Path $InstallDir 'tntxk.ico'
$LauncherScriptPath = Join-Path $InstallDir 'TnTxkLauncher.ps1'

$Form = New-Object System.Windows.Forms.Form
$Form.Text = 'TnTxk Launcher - Criador: luigifgiko'
$Form.Size = New-Object System.Drawing.Size(780, 520)
$Form.FormBorderStyle = 'FixedSingle'
$Form.MaximizeBox = $false
$Form.StartPosition = 'CenterScreen'
$Form.BackColor = [System.Drawing.Color]::FromArgb(13, 15, 22)
$Form.ForeColor = [System.Drawing.Color]::White
$Form.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)

if (Test-Path $IconFile) {
    try {
        $Form.Icon = New-Object System.Drawing.Icon($IconFile)
        $LogoBox = New-Object System.Windows.Forms.PictureBox
        $LogoBox.Location = New-Object System.Drawing.Point(24, 16)
        $LogoBox.Size = New-Object System.Drawing.Size(38, 38)
        $LogoBox.SizeMode = 'Zoom'
        $LogoBox.Image = ([System.Drawing.Icon]::new($IconFile, 48, 48)).ToBitmap()
        $Form.Controls.Add($LogoBox)
    } catch {}
}

$TitleLbl = New-Object System.Windows.Forms.Label
$TitleLbl.Text = 'TnTxk Launcher'
$TitleLbl.Font = New-Object System.Drawing.Font('Segoe UI', 16, [System.Drawing.FontStyle]::Bold)
$TitleLbl.Location = New-Object System.Drawing.Point(70, 14)
$TitleLbl.AutoSize = $true
$Form.Controls.Add($TitleLbl)

$SubLbl = New-Object System.Windows.Forms.Label
$SubLbl.Text = 'Aplicativo Desktop Windows · Criador: luigifgiko'
$SubLbl.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
$SubLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
$SubLbl.Location = New-Object System.Drawing.Point(72, 42)
$SubLbl.AutoSize = $true
$Form.Controls.Add($SubLbl)

$NickLbl = New-Object System.Windows.Forms.Label
$NickLbl.Text = 'Nick:'
$NickLbl.Location = New-Object System.Drawing.Point(24, 76)
$NickLbl.AutoSize = $true
$Form.Controls.Add($NickLbl)

$NickBox = New-Object System.Windows.Forms.TextBox
$NickBox.Text = $Cfg.username
$NickBox.Location = New-Object System.Drawing.Point(64, 73)
$NickBox.Size = New-Object System.Drawing.Size(175, 26)
$NickBox.BackColor = [System.Drawing.Color]::FromArgb(22, 26, 38)
$NickBox.ForeColor = [System.Drawing.Color]::White
$NickBox.BorderStyle = 'FixedSingle'
$Form.Controls.Add($NickBox)

$AccCombo = New-Object System.Windows.Forms.ComboBox
$AccCombo.Location = New-Object System.Drawing.Point(248, 73)
$AccCombo.Size = New-Object System.Drawing.Size(115, 26)
$AccCombo.DropDownStyle = 'DropDownList'
$AccCombo.BackColor = [System.Drawing.Color]::FromArgb(22, 26, 38)
$AccCombo.ForeColor = [System.Drawing.Color]::White
[void]$AccCombo.Items.Add('offline')
[void]$AccCombo.Items.Add('microsoft')
$AccCombo.SelectedItem = if ($Cfg.accountType -eq 'microsoft') { 'microsoft' } else { 'offline' }
$Form.Controls.Add($AccCombo)

$RamLbl = New-Object System.Windows.Forms.Label
$RamLbl.Text = 'RAM:'
$RamLbl.Location = New-Object System.Drawing.Point(374, 76)
$RamLbl.AutoSize = $true
$Form.Controls.Add($RamLbl)

$RamCombo = New-Object System.Windows.Forms.ComboBox
$RamCombo.Location = New-Object System.Drawing.Point(416, 73)
$RamCombo.Size = New-Object System.Drawing.Size(92, 26)
$RamCombo.DropDownStyle = 'DropDownList'
$RamCombo.BackColor = [System.Drawing.Color]::FromArgb(22, 26, 38)
$RamCombo.ForeColor = [System.Drawing.Color]::White
foreach ($rv in @('2048', '3072', '4096', '6144', '8192')) { [void]$RamCombo.Items.Add($rv) }
$curRamStr = [string]$Cfg.ramMb
if ($RamCombo.Items.Contains($curRamStr)) { $RamCombo.SelectedItem = $curRamStr } else { $RamCombo.SelectedItem = '4096' }
$RamCombo.Add_SelectedIndexChanged({
    $Cfg.ramMb = [int]$RamCombo.SelectedItem
    Save-Config $Cfg
})
$Form.Controls.Add($RamCombo)

$InstList = New-Object System.Windows.Forms.ListBox
$InstList.Location = New-Object System.Drawing.Point(24, 114)
$InstList.Size = New-Object System.Drawing.Size(484, 275)
$InstList.BackColor = [System.Drawing.Color]::FromArgb(19, 22, 33)
$InstList.ForeColor = [System.Drawing.Color]::White
$InstList.BorderStyle = 'FixedSingle'
$InstList.ItemHeight = 24
$Form.Controls.Add($InstList)

function Refresh-List {
    $InstList.Items.Clear()
    foreach ($i in $Cfg.instances) {
        [void]$InstList.Items.Add("$($i.name)   |   MC $($i.mcVersion) ($($i.loader))")
    }
    if ($InstList.Items.Count -gt 0) { $InstList.SelectedIndex = 0 }
}
Refresh-List

# Painel Nova Instancia
$PanelLbl = New-Object System.Windows.Forms.Label
$PanelLbl.Text = 'Gerenciar Instancias'
$PanelLbl.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$PanelLbl.ForeColor = [System.Drawing.Color]::FromArgb(229, 72, 77)
$PanelLbl.Location = New-Object System.Drawing.Point(524, 88)
$PanelLbl.AutoSize = $true
$Form.Controls.Add($PanelLbl)

$NameBox = New-Object System.Windows.Forms.TextBox
$NameBox.Text = 'Nova Instancia'
$NameBox.Location = New-Object System.Drawing.Point(524, 114)
$NameBox.Size = New-Object System.Drawing.Size(220, 26)
$NameBox.BackColor = [System.Drawing.Color]::FromArgb(22, 26, 38)
$NameBox.ForeColor = [System.Drawing.Color]::White
$NameBox.BorderStyle = 'FixedSingle'
$Form.Controls.Add($NameBox)

$VerBox = New-Object System.Windows.Forms.TextBox
$VerBox.Text = '1.21.4'
$VerBox.Location = New-Object System.Drawing.Point(524, 148)
$VerBox.Size = New-Object System.Drawing.Size(104, 26)
$VerBox.BackColor = [System.Drawing.Color]::FromArgb(24, 31, 46)
$VerBox.ForeColor = [System.Drawing.Color]::White
$Form.Controls.Add($VerBox)

$LoaderCombo = New-Object System.Windows.Forms.ComboBox
$LoaderCombo.Location = New-Object System.Drawing.Point(636, 148)
$LoaderCombo.Size = New-Object System.Drawing.Size(108, 26)
$LoaderCombo.DropDownStyle = 'DropDownList'
$LoaderCombo.BackColor = [System.Drawing.Color]::FromArgb(22, 26, 38)
$LoaderCombo.ForeColor = [System.Drawing.Color]::White
foreach ($l in @('vanilla', 'fabric', 'forge', 'neoforge')) { [void]$LoaderCombo.Items.Add($l) }
$LoaderCombo.SelectedIndex = 1
$Form.Controls.Add($LoaderCombo)

$AddBtn = New-Object System.Windows.Forms.Button
$AddBtn.Text = '+ Adicionar Instancia'
$AddBtn.Location = New-Object System.Drawing.Point(524, 186)
$AddBtn.Size = New-Object System.Drawing.Size(220, 34)
$AddBtn.BackColor = [System.Drawing.Color]::FromArgb(30, 41, 59)
$AddBtn.ForeColor = [System.Drawing.Color]::White
$AddBtn.FlatStyle = 'Flat'
$AddBtn.Add_Click({
    $verTxt = $VerBox.Text.Trim()
    $ldr = [string]$LoaderCombo.SelectedItem
    $lVer = 'Oficial'
    if ($ldr -eq 'fabric') {
        $lVer = '0.20.1'
        try {
            $fls = Invoke-RestMethod -Uri "https://meta.fabricmc.net/v2/versions/loader/$verTxt"
            if ($fls -and $fls.Count -gt 0 -and $fls[0].loader -and $fls[0].loader.version) {
                $lVer = [string]$fls[0].loader.version
            }
        } catch {}
    } elseif ($ldr -eq 'neoforge') {
        $lVer = '21.11.48'
        try {
            $neoXml = Invoke-RestMethod -Uri 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml'
            $neoList = @($neoXml.metadata.versioning.versions.version | ForEach-Object { [string]$_ })
            $vp = $verTxt.Split('.')
            $pref = if ([int]$vp[0] -ge 26) { "$verTxt." } else { "$($vp[1]).$(if ($vp.Count -ge 3) { $vp[2] } else { '0' })." }
            $neoMatch = @($neoList | Where-Object { $_.StartsWith($pref) })
            if ($neoMatch.Count -gt 0) { $lVer = $neoMatch[$neoMatch.Count - 1] }
        } catch {}
    } elseif ($ldr -eq 'forge') {
        $lVer = ''
    }
    $newList = @($Cfg.instances) + @([PSCustomObject]@{
        name = $NameBox.Text.Trim()
        mcVersion = $verTxt
        loader = $ldr
        loaderVersion = $lVer
    })
    $Cfg.instances = $newList
    Save-Config $Cfg
    Refresh-List
})
$Form.Controls.Add($AddBtn)

$DelBtn = New-Object System.Windows.Forms.Button
$DelBtn.Text = 'Apagar Instancia'
$DelBtn.Location = New-Object System.Drawing.Point(524, 228)
$DelBtn.Size = New-Object System.Drawing.Size(220, 34)
$DelBtn.BackColor = [System.Drawing.Color]::FromArgb(127, 29, 29)
$DelBtn.ForeColor = [System.Drawing.Color]::White
$DelBtn.FlatStyle = 'Flat'
$DelBtn.Add_Click({
    $idx = $InstList.SelectedIndex
    if ($idx -lt 0) { return }
    $arr = New-Object System.Collections.ArrayList
    foreach ($x in $Cfg.instances) { [void]$arr.Add($x) }
    $arr.RemoveAt($idx)
    $Cfg.instances = @($arr)
    Save-Config $Cfg
    Refresh-List
})
$Form.Controls.Add($DelBtn)

$SkImportBtn = New-Object System.Windows.Forms.Button
$SkImportBtn.Text = 'Importar SKlauncher (Opcional)'
$SkImportBtn.Location = New-Object System.Drawing.Point(524, 270)
$SkImportBtn.Size = New-Object System.Drawing.Size(220, 34)
$SkImportBtn.BackColor = [System.Drawing.Color]::FromArgb(30, 58, 138)
$SkImportBtn.ForeColor = [System.Drawing.Color]::White
$SkImportBtn.FlatStyle = 'Flat'
$SkImportBtn.Add_Click({
    $mcDir = Join-Path $env:APPDATA '.minecraft'
    if (-not (Test-Path $mcDir)) {
        [System.Windows.Forms.MessageBox]::Show("SKlauncher/.minecraft nao encontrado. Nao precisa baixar SKlauncher: voce pode jogar normalmente criando instancias aqui!", 'TnTxk - SKlauncher') | Out-Null
        return
    }
    $added = 0
    $curList = @($Cfg.instances)
    $verDir = Join-Path $mcDir 'versions'
    $covered = New-Object 'System.Collections.Generic.HashSet[string]'
    $profFile = Join-Path $mcDir 'launcher_profiles.json'
    if (Test-Path $profFile) {
        try {
            $pj = Get-Content $profFile -Raw | ConvertFrom-Json
            if ($pj.profiles) {
                foreach ($prop in $pj.profiles.PSObject.Properties) {
                    $p = $prop.Value
                    $vid = [string]$p.lastVersionId
                    if (-not $vid -or $vid -eq 'latest-release' -or $vid -eq 'latest-snapshot') { continue }
                    [void]$covered.Add($vid.ToLowerInvariant())
                    $pname = if ($p.name) { ([string]$p.name).Trim() } else { $vid }
                    $ldr = 'vanilla'; $lver = 'Oficial'; $mcv = $vid
                    $vj = Join-Path $verDir "$vid\\$vid.json"
                    if (Test-Path $vj) {
                        try {
                            $vdata = Get-Content $vj -Raw | ConvertFrom-Json
                            if ($vdata.inheritsFrom) { $mcv = [string]$vdata.inheritsFrom }
                        } catch {}
                    }
                    if ($vid -match 'fabric-loader-([^-]+)-(.+)') { $ldr = 'fabric'; $lver = $Matches[1]; if ($mcv -eq $vid) { $mcv = $Matches[2] } }
                    elseif ($vid -match 'neoforge-(.+)') { $ldr = 'neoforge'; $lver = $Matches[1] }
                    elseif ($vid -match '^([0-9.]+)-forge-(.+)') { $ldr = 'forge'; $lver = $Matches[2]; if ($mcv -eq $vid) { $mcv = $Matches[1] } }
                    if (-not ($curList | Where-Object { $_.name -eq $pname -and $_.mcVersion -eq $mcv -and $_.loader -eq $ldr })) {
                        $curList += [PSCustomObject]@{ name = $pname; mcVersion = $mcv; loader = $ldr; loaderVersion = $lver }
                        $added++
                    }
                }
            }
        } catch {}
    }
    if (Test-Path $verDir) {
        Get-ChildItem -Path $verDir -Directory -ErrorAction SilentlyContinue | ForEach-Object {
            $vid = $_.Name
            if ($covered.Contains($vid.ToLowerInvariant())) { return }
            $ldr = 'vanilla'; $lver = 'Oficial'; $mcv = $vid
            $vj = Join-Path $_.FullName "$vid.json"
            if (Test-Path $vj) {
                try { $vd = Get-Content $vj -Raw | ConvertFrom-Json; if ($vd.inheritsFrom) { $mcv = [string]$vd.inheritsFrom } } catch {}
            }
            if ($vid -match 'fabric-loader-([^-]+)-(.+)') { $ldr = 'fabric'; $lver = $Matches[1]; if ($mcv -eq $vid) { $mcv = $Matches[2] } }
            elseif ($vid -match 'neoforge-(.+)') { $ldr = 'neoforge'; $lver = $Matches[1] }
            elseif ($vid -match '^([0-9.]+)-forge-(.+)') { $ldr = 'forge'; $lver = $Matches[2]; if ($mcv -eq $vid) { $mcv = $Matches[1] } }
            $pname = if ($ldr -eq 'vanilla') { "SKlauncher $mcv" } else { "SKlauncher $mcv ($ldr)" }
            if (-not ($curList | Where-Object { $_.mcVersion -eq $mcv -and $_.loader -eq $ldr })) {
                $curList += [PSCustomObject]@{ name = $pname; mcVersion = $mcv; loader = $ldr; loaderVersion = $lver }
                $added++
            }
        }
    }
    $Cfg.instances = $curList
    Save-Config $Cfg
    Refresh-List
    $StatusLbl.Text = "$added versao(oes) do SKlauncher importada(s) e salva(s)!"
})
$Form.Controls.Add($SkImportBtn)

$ShortcutBtn = New-Object System.Windows.Forms.Button
$ShortcutBtn.Text = 'Criar Atalho Area de Trabalho'
$ShortcutBtn.Location = New-Object System.Drawing.Point(524, 312)
$ShortcutBtn.Size = New-Object System.Drawing.Size(220, 32)
$ShortcutBtn.BackColor = [System.Drawing.Color]::FromArgb(24, 29, 43)
$ShortcutBtn.ForeColor = [System.Drawing.Color]::FromArgb(203, 213, 225)
$ShortcutBtn.FlatStyle = 'Flat'
$ShortcutBtn.Add_Click({
    try {
        if (-not (Test-Path $InstallDir)) { New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null }
        $vbs = Join-Path $InstallDir 'Abrir-TnTxk.vbs'
        if (-not (Test-Path $vbs)) {
            $vbsText = 'CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + $LauncherScriptPath + '""", 0, False'
            Set-Content -Path $vbs -Value $vbsText -Encoding ASCII
        }
        $wsh = New-Object -ComObject WScript.Shell
        $desk = [Environment]::GetFolderPath('Desktop')
        $lnk = $wsh.CreateShortcut((Join-Path $desk 'TnTxk Launcher.lnk'))
        $lnk.TargetPath = 'wscript.exe'
        $lnk.Arguments = '"' + $vbs + '"'
        $lnk.WorkingDirectory = $InstallDir
        if (Test-Path $IconFile) { $lnk.IconLocation = "$IconFile,0" }
        $lnk.Description = 'TnTxk Launcher - Minecraft Java (luigifgiko)'
        $lnk.Save()
        $StatusLbl.Text = 'Atalho criado na sua Area de Trabalho!'
    } catch {
        $StatusLbl.Text = 'Erro ao criar atalho na Area de Trabalho.'
    }
})
$Form.Controls.Add($ShortcutBtn)

$FolderBtn = New-Object System.Windows.Forms.Button
$FolderBtn.Text = 'Abrir Pasta .tntxk'
$FolderBtn.Location = New-Object System.Drawing.Point(524, 352)
$FolderBtn.Size = New-Object System.Drawing.Size(220, 32)
$FolderBtn.BackColor = [System.Drawing.Color]::FromArgb(24, 29, 43)
$FolderBtn.ForeColor = [System.Drawing.Color]::FromArgb(203, 213, 225)
$FolderBtn.FlatStyle = 'Flat'
$FolderBtn.Add_Click({
    try { Start-Process explorer.exe -ArgumentList "\`"$RootDir\`"" } catch {}
})
$Form.Controls.Add($FolderBtn)

$StatusLbl = New-Object System.Windows.Forms.Label
$StatusLbl.Text = 'Pronto! Escolha uma instancia e clique em Jogar Agora.'
$StatusLbl.Location = New-Object System.Drawing.Point(24, 408)
$StatusLbl.Size = New-Object System.Drawing.Size(484, 48)
$StatusLbl.ForeColor = [System.Drawing.Color]::Silver
$Form.Controls.Add($StatusLbl)

$PlayBtn = New-Object System.Windows.Forms.Button
$PlayBtn.Text = 'JOGAR AGORA'
$PlayBtn.Location = New-Object System.Drawing.Point(524, 404)
$PlayBtn.Size = New-Object System.Drawing.Size(220, 48)
$PlayBtn.BackColor = [System.Drawing.Color]::FromArgb(229, 72, 77)
$PlayBtn.ForeColor = [System.Drawing.Color]::White
$PlayBtn.Font = New-Object System.Drawing.Font('Segoe UI', 11, [System.Drawing.FontStyle]::Bold)
$PlayBtn.FlatStyle = 'Flat'
$PlayBtn.Add_Click({
    $idx = $InstList.SelectedIndex
    if ($idx -lt 0) { return }
    $inst = $Cfg.instances[$idx]
    $Cfg.username = $NickBox.Text.Trim()
    $Cfg.accountType = [string]$AccCombo.SelectedItem
    Save-Config $Cfg

    $mcVerClean = ([string]$inst.mcVersion).Trim() -replace '[\\r\\n"<>|?*]', ''
    $loaderClean = ([string]$inst.loader).Trim().ToLowerInvariant()
    $loaderVerClean = ([string]$inst.loaderVersion).Trim() -replace '[\\r\\n"<>|?*]', ''
    $userClean = if ($Cfg.username) { ([string]$Cfg.username).Trim() -replace '[\\r\\n"<>|?*]', '' } else { 'TnTxkPlayer' }

    function Get-JavaMaj([string]$jExe) {
        try {
            $relF = Join-Path (Split-Path (Split-Path $jExe -Parent) -Parent) 'release'
            if (Test-Path $relF) {
                $rt = Get-Content $relF -Raw -ErrorAction SilentlyContinue
                if ($rt -match 'JAVA_VERSION="1\\.([0-9]+)') { return [int]$Matches[1] }
                if ($rt -match 'JAVA_VERSION="([0-9]+)') { return [int]$Matches[1] }
            }
            $psi = New-Object System.Diagnostics.ProcessStartInfo($jExe, '-version')
            $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardOutput = $true
            $p = [System.Diagnostics.Process]::Start($psi)
            $vo = $p.StandardError.ReadToEnd() + ' ' + $p.StandardOutput.ReadToEnd()
            $p.WaitForExit(4000) | Out-Null
            if ($vo -match 'version "1\\.([0-9]+)') { return [int]$Matches[1] }
            if ($vo -match 'version "([0-9]+)') { return [int]$Matches[1] }
        } catch {}
        return 0
    }

    function Test-JavaOk([string]$jExe) {
        if (-not $jExe -or -not (Test-Path $jExe)) { return $false }
        try {
            $bDir = Split-Path $jExe -Parent
            $hDir = Split-Path $bDir -Parent
            $hasCfg = (Test-Path (Join-Path $hDir 'lib\\jvm.cfg')) -or (Test-Path (Join-Path $hDir 'jre\\lib\\amd64\\jvm.cfg')) -or (Test-Path (Join-Path $hDir 'lib\\amd64\\jvm.cfg'))
            $hasDll = (Test-Path (Join-Path $bDir 'server\\jvm.dll')) -or (Test-Path (Join-Path $bDir 'client\\jvm.dll')) -or (Test-Path (Join-Path $hDir 'jre\\bin\\server\\jvm.dll'))
            if (-not $hasCfg -or -not $hasDll) { return $false }
            $psi = New-Object System.Diagnostics.ProcessStartInfo($jExe, '-version')
            $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardOutput = $true
            $p = [System.Diagnostics.Process]::Start($psi)
            $vo = $p.StandardError.ReadToEnd() + ' ' + $p.StandardOutput.ReadToEnd()
            if (-not $p.WaitForExit(5000)) { try { $p.Kill() } catch {}; return $false }
            return ($p.ExitCode -eq 0 -and ($vo -notmatch 'could not open|jvm\\.cfg'))
        } catch { return $false }
    }

    function Find-JavaForMajor([int]$maj, [string]$localDir, [string]$skDir) {
        if (Test-Path $localDir) {
            $j = Get-ChildItem -Path $localDir -Filter 'java.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($j -and (Test-JavaOk $j.FullName)) { return $j.FullName }
            try { Remove-Item -LiteralPath $localDir -Recurse -Force -ErrorAction SilentlyContinue } catch {}
        }
        $roots = @(
            (Join-Path $skDir 'runtime'),
            "$env:ProgramFiles\\Eclipse Adoptium",
            "$env:ProgramFiles\\Java",
            "$env:ProgramFiles\\Microsoft",
            "$env:ProgramFiles\\Zulu",
            "$env:USERPROFILE\\.jdks"
        )
        if ($env:JAVA_HOME) { $roots += $env:JAVA_HOME }
        foreach ($r in $roots) {
            if (-not $r -or -not (Test-Path $r)) { continue }
            $exes = Get-ChildItem -Path $r -Filter 'java.exe' -Recurse -ErrorAction SilentlyContinue
            foreach ($ex in $exes) {
                if ((Test-JavaOk $ex.FullName) -and (Get-JavaMaj $ex.FullName) -eq $maj) { return $ex.FullName }
            }
        }
        try {
            $cmd = Get-Command 'java.exe' -ErrorAction SilentlyContinue
            if ($cmd -and (Test-JavaOk $cmd.Source) -and (Get-JavaMaj $cmd.Source) -eq $maj) { return $cmd.Source }
        } catch {}
        return $null
    }

    $reqJava = Get-ReqJava $mcVerClean
    try {
        $StatusLbl.Text = "Verificando manifesto oficial da versao $mcVerClean..."
        $Form.Refresh()
        $m = Invoke-RestMethod -Uri 'https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'
        $e = $m.versions | Where-Object { $_.id -eq $mcVerClean } | Select-Object -First 1
        if ($e) {
            $vd = Invoke-RestMethod -Uri $e.url
            if ($vd.javaVersion -and $vd.javaVersion.majorVersion) {
                $reqJava = [int]$vd.javaVersion.majorVersion
            }
        }
    } catch {}

    $McDir = Join-Path $env:APPDATA '.minecraft'
    $javaDir = Join-Path $RuntimeRoot "java-$reqJava"
    $JavaPath = Find-JavaForMajor $reqJava $javaDir $McDir
    if (-not $JavaPath) {
        $res = [System.Windows.Forms.MessageBox]::Show(
            "E preciso do Java $reqJava para funcionar a versao $mcVerClean. Deseja baixar automaticamente agora?",
            'TnTxk - Java Necessario',
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question
        )
        if ($res -ne [System.Windows.Forms.DialogResult]::Yes) { return }
    }

    $StatusLbl.Text = "Iniciando $($inst.name) ($mcVerClean) no PowerShell..."
    $Form.Refresh()

    $SafeName = ($inst.name -replace '[^a-zA-Z0-9_-]+', '_')
    if (-not $SafeName) { $SafeName = 'Instancia' }
    $InstDir = Join-Path $InstRoot $SafeName
    $ModsDir = Join-Path $InstDir 'mods'
    $AssetsDir = if (Test-Path (Join-Path $McDir 'assets\\objects')) { Join-Path $McDir 'assets' } else { Join-Path $RootDir 'assets' }
    $LibsDir = if (Test-Path (Join-Path $McDir 'libraries')) { Join-Path $McDir 'libraries' } else { Join-Path $RootDir 'libraries' }
    $VerDir = Join-Path $RootDir "versions\\$mcVerClean"
    foreach ($d in @($InstDir, $ModsDir, $AssetsDir, $LibsDir, $VerDir)) {
        if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
    }

    # Baixa Java se nao existir
    if (-not $JavaPath) {
        $StatusLbl.Text = "Baixando Java $reqJava (Adoptium)..."
        $Form.Refresh()
        $zip = Join-Path $env:TEMP "tntxk-java-$reqJava.zip"
        $urls = @(
            "https://api.adoptium.net/v3/binary/latest/$reqJava/ga/windows/x64/jre/hotspot/normal/eclipse",
            "https://api.adoptium.net/v3/binary/latest/$reqJava/ga/windows/x64/jdk/hotspot/normal/eclipse",
            "https://api.adoptium.net/v3/binary/latest/$reqJava/ea/windows/x64/jdk/hotspot/normal/eclipse"
        )
        $dlOk = $false
        foreach ($u in $urls) {
            try {
                Invoke-WebRequest -Uri $u -OutFile $zip -UseBasicParsing
                if ((Test-Path $zip) -and ((Get-Item $zip).Length -gt 1048576)) { $dlOk = $true; break }
            } catch {}
        }
        if (-not $dlOk) {
            [System.Windows.Forms.MessageBox]::Show("Nao foi possivel baixar o Java $reqJava automaticamente.", 'TnTxk - Erro Java') | Out-Null
            return
        }
        if (Test-Path $javaDir) { Remove-Item -LiteralPath $javaDir -Recurse -Force -ErrorAction SilentlyContinue }
        New-Item -ItemType Directory -Path $javaDir -Force | Out-Null
        try {
            [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $javaDir)
        } catch {
            Remove-Item -LiteralPath "$javaDir\\*" -Recurse -Force -ErrorAction SilentlyContinue
            Expand-Archive -LiteralPath $zip -DestinationPath $javaDir -Force
        }
        Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
        $JavaObj = Get-ChildItem -Path $javaDir -Filter 'java.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $JavaObj -or (-not (Test-JavaOk $JavaObj.FullName))) {
            [System.Windows.Forms.MessageBox]::Show("O Java $reqJava foi baixado mas ficou incompleto (falta lib\\jvm.cfg). Verifique antivirus ou espaco em disco e tente novamente.", 'TnTxk - Erro Java') | Out-Null
            return
        }
        $JavaPath = $JavaObj.FullName
    }

    $StatusLbl.Text = "Preparando Minecraft $mcVerClean..."
    $Form.Refresh()
    $runnerScript = Join-Path $InstDir 'run-instance.ps1'
    $runnerTemplate = @'
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 64
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Net.Http
try {
Write-Host "[TnTxk] Preparando __MC_VER__ (__LOADER__)..." -ForegroundColor Cyan
$Manifest = Invoke-RestMethod -Uri 'https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'
$Entry = $Manifest.versions | Where-Object { $_.id -eq '__MC_VER__' } | Select-Object -First 1
if (-not $Entry) { throw "Versao __MC_VER__ nao encontrada no manifesto da Mojang." }
$VerData = Invoke-RestMethod -Uri $Entry.url
function Test-ClientJarValid([string]$JarPath, [long]$ExpectedSize, [string]$ExpectedSha1) {
    if (-not (Test-Path -LiteralPath $JarPath)) { return $false }
    try {
        $info = Get-Item -LiteralPath $JarPath -ErrorAction Stop
        if ($info.Length -lt 100000) { return $false }
        if ($ExpectedSize -gt 0 -and $info.Length -ne $ExpectedSize) { return $false }
        if ($ExpectedSha1) {
            $sha1 = [System.Security.Cryptography.SHA1]::Create()
            $fs = [System.IO.File]::OpenRead($JarPath)
            try {
                $hex = (-join ($sha1.ComputeHash($fs) | ForEach-Object { $_.ToString('x2') }))
            } finally {
                $fs.Close()
                $sha1.Dispose()
            }
            if ($hex.ToLowerInvariant() -ne $ExpectedSha1.ToLowerInvariant()) { return $false }
        }
        $zTest = [System.IO.Compression.ZipFile]::OpenRead($JarPath)
        try {
            if ($zTest.Entries.Count -lt 10) { return $false }
        } finally {
            $zTest.Dispose()
        }
        return $true
    } catch {
        return $false
    }
}
$ExpectedClientSize = if ($VerData.downloads.client.size) { [long]$VerData.downloads.client.size } else { 0 }
$ExpectedClientSha1 = if ($VerData.downloads.client.sha1) { [string]$VerData.downloads.client.sha1 } else { '' }
$McJar = '__VER_DIR__\\__MC_VER__.jar'
$SkJar = '__SK_JAR__'
if (-not (Test-ClientJarValid $McJar $ExpectedClientSize $ExpectedClientSha1)) {
    if (Test-Path -LiteralPath $McJar) {
        Write-Host "[Minecraft] Client __MC_VER__.jar corrompido ou incompleto — reparando..." -ForegroundColor Yellow
        Remove-Item -LiteralPath $McJar -Force -ErrorAction SilentlyContinue
    }
    if ($SkJar -and (Test-ClientJarValid $SkJar $ExpectedClientSize $ExpectedClientSha1)) {
        Write-Host "[Minecraft] Reaproveitando client __MC_VER__.jar valido do .minecraft..." -ForegroundColor Green
        Copy-Item -LiteralPath $SkJar -Destination $McJar -Force
    } else {
        $McJarTmp = "$McJar.tmp"
        $DownloadedOk = $false
        for ($jarTry = 1; $jarTry -le 3; $jarTry++) {
            try {
                Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
                Write-Host "[Minecraft] Baixando client __MC_VER__.jar (tentativa $jarTry/3)..." -ForegroundColor Cyan
                Invoke-WebRequest -Uri $VerData.downloads.client.url -OutFile $McJarTmp -UseBasicParsing -TimeoutSec 120
                if (Test-ClientJarValid $McJarTmp $ExpectedClientSize $ExpectedClientSha1) {
                    Move-Item -LiteralPath $McJarTmp -Destination $McJar -Force
                    $DownloadedOk = $true
                    Write-Host "[Minecraft] Client __MC_VER__.jar verificado!" -ForegroundColor Green
                    break
                }
                Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
            } catch {
                Remove-Item -LiteralPath $McJarTmp -Force -ErrorAction SilentlyContinue
            }
        }
        if (-not $DownloadedOk) {
            throw "Nao foi possivel baixar um __MC_VER__.jar integro apos 3 tentativas."
        }
    }
}
$CpMap = [ordered]@{}
function Get-Key([string]$coord, [string]$fb) {
    if ($coord) {
        $p = ($coord.Split('@')[0]).Split(':')
        if ($p.Count -ge 4) { return "$($p[0]):$($p[1]):$($p[3])" }
        if ($p.Count -ge 2) { return "$($p[0]):$($p[1])" }
    }
    return $fb
}
function Resolve-Coord([string]$coord) {
    $at = $coord.Split('@')
    $ext = if ($at.Count -gt 1) { $at[1] } else { 'jar' }
    $pts = $at[0].Split(':')
    $grp = $pts[0] -replace '\\.', '/'
    $art = $pts[1]
    $ver = $pts[2]
    $cls = if ($pts.Count -gt 3) { "-$($pts[3])" } else { '' }
    return "$grp/$art/$ver/$art-$ver$cls.$ext"
}
function Download-Fast([array]$items, [string]$label) {
    if (-not $items -or $items.Count -eq 0) { return }
    Write-Host "[$label] Baixando $($items.Count) arquivo(s)..." -ForegroundColor Cyan
    $http = New-Object System.Net.Http.HttpClient
    $http.Timeout = [TimeSpan]::FromSeconds(45)
    try { $http.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1') | Out-Null } catch {}
    $bs = 28
    for ($i = 0; $i -lt $items.Count; $i += $bs) {
        $end = [Math]::Min($i + $bs - 1, $items.Count - 1)
        $chunk = $items[$i..$end]
        $tasks = @()
        foreach ($it in $chunk) {
            $dir = Split-Path $it.Path -Parent
            if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
            $tasks += @{ Item = $it; Task = $http.GetByteArrayAsync($it.Url) }
        }
        foreach ($t in $tasks) {
            try {
                $bytes = $t.Task.GetAwaiter().GetResult()
                [IO.File]::WriteAllBytes($t.Item.Path, $bytes)
            } catch {
                try { Invoke-WebRequest -Uri $t.Item.Url -OutFile $t.Item.Path -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1' } } catch {}
            }
        }
    }
    $http.Dispose()
}
$Natives = '__VER_DIR__\\natives'
if (Test-Path $Natives) { Remove-Item "$Natives\\*" -Force -Recurse -ErrorAction SilentlyContinue } else { New-Item -ItemType Directory -Path $Natives -Force | Out-Null }
foreach ($sn in @('java', 'jna', 'lwjgl', 'netty')) {
    $snp = Join-Path $Natives $sn
    if (-not (Test-Path $snp)) { New-Item -ItemType Directory -Path $snp -Force | Out-Null }
}
$MissingLibs = @()
$NatZips = @()
foreach ($lib in $VerData.libraries) {
    $ok = $true
    if ($lib.rules) {
        $ok = $false
        foreach ($r in $lib.rules) {
            if ($r.os -and $r.os.name -and $r.os.name -ne 'windows') { continue }
            if ($r.os -and $r.os.arch -and $r.os.arch -eq 'x86') { continue }
            if ($r.action -eq 'allow') { $ok = $true } elseif ($r.action -eq 'disallow') { $ok = $false }
        }
    }
    if (-not $ok) { continue }
    if ($lib.downloads -and $lib.downloads.artifact) {
        $relPath = $lib.downloads.artifact.path
        if ($relPath -match 'natives-windows-(x86|arm64)') { continue }
        $p = '__LIBS_DIR__\\' + ($relPath -replace '/', '\\')
        if (-not (Test-Path $p)) { $MissingLibs += @{ Url = $lib.downloads.artifact.url; Path = $p } }
        $CpMap[(Get-Key $lib.name $relPath)] = $p
        if ($relPath -match 'natives-windows') { $NatZips += $p }
    }
    if ($lib.natives -and $lib.natives.windows) {
        $nk = $lib.natives.windows -replace '\\$\\{arch\\}', '64'
        $cls = $lib.downloads.classifiers.$nk
        if ($cls) {
            $np = '__LIBS_DIR__\\' + ($cls.path -replace '/', '\\')
            if (-not (Test-Path $np)) { $MissingLibs += @{ Url = $cls.url; Path = $np } }
            $NatZips += $np
        }
    }
}
Download-Fast $MissingLibs 'Bibliotecas'
foreach ($nz in ($NatZips | Select-Object -Unique)) {
    if (-not (Test-Path $nz)) { continue }
    try {
        $z = [System.IO.Compression.ZipFile]::OpenRead($nz)
        foreach ($e in $z.Entries) {
            if ($e.FullName -match '\\.dll$') {
                $leaf = Split-Path $e.Name -Leaf
                $outF = Join-Path $Natives $leaf
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($e, $outF, $true)
                Copy-Item -Path $outF -Destination (Join-Path (Join-Path $Natives 'java') $leaf) -Force -ErrorAction SilentlyContinue
            }
        }
        $z.Dispose()
    } catch {}
}
$CpMap['minecraft:client'] = $McJar
$MainClass = $VerData.mainClass
$ExtraJvm = New-Object System.Collections.Generic.List[string]
$ExtraGame = New-Object System.Collections.Generic.List[string]
function Add-Args($list, [System.Collections.Generic.List[string]]$dst) {
    if (-not $list) { return }
    foreach ($it in $list) {
        if ($it -is [string]) { $dst.Add($it) }
        elseif ($it.value) {
            if ($it.rules) {
                $allow = $false
                foreach ($r in $it.rules) {
                    if ($r.features) { $allow = $false; break }
                    if ($r.os -and $r.os.name -and $r.os.name -ne 'windows') { continue }
                    if ($r.os -and $r.os.arch -and $r.os.arch -eq 'x86') { continue }
                    if ($r.action -eq 'allow') { $allow = $true }
                }
                if (-not $allow) { continue }
            }
            if ($it.value -is [array]) { foreach ($v in $it.value) { $dst.Add([string]$v) } }
            else { $dst.Add([string]$it.value) }
        }
    }
}
if ($VerData.arguments) {
    Add-Args $VerData.arguments.jvm $ExtraJvm
    Add-Args $VerData.arguments.game $ExtraGame
} elseif ($VerData.minecraftArguments) {
    foreach ($part in ($VerData.minecraftArguments -split ' ')) {
        if ($part) { $ExtraGame.Add($part) }
    }
}
$VerFinal = '__MC_VER__'
if ('__LOADER__' -eq 'fabric') {
    $fls = $null
    try { $fls = Invoke-RestMethod -Uri 'https://meta.fabricmc.net/v2/versions/loader/__MC_VER__' } catch { $fls = $null }
    if (-not $fls -or $fls.Count -eq 0) {
        Write-Host "[Fabric] A versao __MC_VER__ nao suporta Fabric. Iniciando em modo Vanilla..." -ForegroundColor Yellow
    } else {
        $lVer = '__LOADER_VER__'
        $validL = @($fls | ForEach-Object { [string]$_.loader.version })
        if (-not $lVer -or ($validL -notcontains $lVer)) { $lVer = $validL[0] }
        Write-Host "[Fabric] Carregando Fabric Loader $lVer..." -ForegroundColor Yellow
        $fp = Invoke-RestMethod -Uri "https://meta.fabricmc.net/v2/versions/loader/__MC_VER__/$lVer/profile/json"
        $MainClass = $fp.mainClass
        if ($fp.id) { $VerFinal = $fp.id }
        $MissingFab = @()
        foreach ($fl in $fp.libraries) {
            $rel = Resolve-Coord $fl.name
            $dest = '__LIBS_DIR__\\' + ($rel -replace '/', '\\')
            $repoUrl = if ($fl.url) { $fl.url.TrimEnd('/') } else { 'https://maven.fabricmc.net' }
            if (-not (Test-Path $dest)) { $MissingFab += @{ Url = ($repoUrl + '/' + $rel); Path = $dest } }
            $CpMap[(Get-Key $fl.name $rel)] = $dest
        }
        Download-Fast $MissingFab 'Fabric'
        if ($fp.arguments) {
            Add-Args $fp.arguments.jvm $ExtraJvm
            Add-Args $fp.arguments.game $ExtraGame
        }
    }
} elseif ('__LOADER__' -eq 'neoforge' -or '__LOADER__' -eq 'forge') {
    $ldrType = '__LOADER__'
    $lVer = '__LOADER_VER__'
    $RootBase = Split-Path (Split-Path '__VER_DIR__' -Parent) -Parent
    $VerRoot = Join-Path $RootBase 'versions'
    $InstDirNeo = Join-Path $RootBase 'installers'
    if (-not (Test-Path $InstDirNeo)) { New-Item -ItemType Directory -Path $InstDirNeo -Force | Out-Null }
    $ProfJson = Join-Path $RootBase 'launcher_profiles.json'
    if (-not (Test-Path $ProfJson)) {
        [IO.File]::WriteAllText($ProfJson, '{"profiles":{}}', (New-Object System.Text.UTF8Encoding $false))
    }
    $McJsonDest = '__VER_DIR__\\__MC_VER__.json'
    if (-not (Test-Path $McJsonDest)) {
        [IO.File]::WriteAllText($McJsonDest, ($VerData | ConvertTo-Json -Depth 25), (New-Object System.Text.UTF8Encoding $false))
    }
    $ForgeCoord = "__MC_VER__-$lVer"
    if ($ldrType -eq 'neoforge') {
        try {
            $nx = Invoke-RestMethod -Uri 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml'
            $nl = @($nx.metadata.versioning.versions.version | ForEach-Object { [string]$_ })
            $vp = '__MC_VER__'.Split('.')
            $pref = if ([int]$vp[0] -ge 26) { '__MC_VER__.' } else { "$($vp[1]).$(if ($vp.Count -ge 3) { $vp[2] } else { '0' })." }
            $nv = @($nl | Where-Object { $_.StartsWith($pref) })
            if ($nv.Count -gt 0 -and (-not $lVer -or ($nv -notcontains $lVer))) { $lVer = $nv[$nv.Count - 1] }
        } catch {}
    } else {
        try {
            $fProm = Invoke-RestMethod -Uri 'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json'
            $fMeta = Invoke-RestMethod -Uri 'https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml'
            $fAll = @($fMeta.metadata.versioning.versions.version | ForEach-Object { [string]$_ })
            $fM = @($fAll | Where-Object { $_.StartsWith('__MC_VER__-') })
            if ($fM.Count -gt 0) {
                $ec = $fM | Where-Object { $_ -eq "__MC_VER__-$lVer" -or $_.StartsWith("__MC_VER__-$lVer-") } | Select-Object -First 1
                if (-not $ec) {
                    $pick = if ($fProm.promos.'__MC_VER__-recommended') { $fProm.promos.'__MC_VER__-recommended' } else { $fProm.promos.'__MC_VER__-latest' }
                    if ($pick) { $ec = $fM | Where-Object { $_ -eq "__MC_VER__-$pick" -or $_.StartsWith("__MC_VER__-$pick-") } | Select-Object -First 1 }
                    if (-not $ec) { $ec = $fM[$fM.Count - 1] }
                    $lVer = $ec.Substring('__MC_VER__'.Length + 1)
                }
                $ForgeCoord = $ec
            }
        } catch {}
    }
    $InstProf = Get-ChildItem -Path $VerRoot -Filter '*.json' -Recurse -ErrorAction SilentlyContinue | Where-Object {
        $dn = $_.Directory.Name
        ($ldrType -eq 'neoforge' -and $dn -like "*neoforge*$lVer*") -or ($ldrType -eq 'forge' -and $dn -like "*__MC_VER__*forge*$lVer*")
    } | Select-Object -First 1
    if (-not $InstProf) {
        $iUrl = if ($ldrType -eq 'neoforge') { "https://maven.neoforged.net/releases/net/neoforged/neoforge/$lVer/neoforge-$lVer-installer.jar" } else { "https://maven.minecraftforge.net/net/minecraftforge/forge/$ForgeCoord/forge-$ForgeCoord-installer.jar" }
        $iJar = Join-Path $InstDirNeo "$ldrType-__MC_VER__-$lVer-installer.jar"
        if (-not (Test-Path $iJar) -or ((Get-Item $iJar).Length -lt 50000)) {
            Write-Host "[$ldrType] Baixando instalador oficial..." -ForegroundColor Cyan
            Invoke-WebRequest -Uri $iUrl -OutFile $iJar -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TnTxkLauncher/2.3.1' }
        }
        $iz = $null
        if ($ldrType -eq 'forge') {
            try {
                $iz = [System.IO.Compression.ZipFile]::OpenRead($iJar)
                $pe = $iz.Entries | Where-Object { $_.FullName -eq 'install_profile.json' } | Select-Object -First 1
                if ($pe) {
                    $sr2 = New-Object System.IO.StreamReader($pe.Open(), [System.Text.Encoding]::UTF8)
                    $po = ($sr2.ReadToEnd()) | ConvertFrom-Json
                    $sr2.Dispose()
                    if ($po.versionInfo -and $po.install -and $po.install.filePath -and $po.install.path) {
                        Write-Host "[$ldrType] Instalador legado detectado. Extraindo perfil e biblioteca universal..." -ForegroundColor Cyan
                        $vid = if ($po.install.target) { [string]$po.install.target } else { [string]$po.versionInfo.id }
                        $urel = Resolve-Coord ([string]$po.install.path)
                        $udest = '__LIBS_DIR__\\' + ($urel -replace '/', '\\')
                        $udir = Split-Path $udest -Parent
                        if (-not (Test-Path $udir)) { New-Item -ItemType Directory -Path $udir -Force | Out-Null }
                        $ufile = ([string]$po.install.filePath).Replace('\\', '/')
                        $uent = $iz.Entries | Where-Object { $_.FullName -eq $ufile -or $_.Name -eq (Split-Path $ufile -Leaf) } | Select-Object -First 1
                        if (-not $uent) { throw "Biblioteca universal '$ufile' nao encontrada no instalador Forge." }
                        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($uent, $udest, $true)
                        $vdir = Join-Path $VerRoot $vid
                        if (-not (Test-Path $vdir)) { New-Item -ItemType Directory -Path $vdir -Force | Out-Null }
                        $vjpath = Join-Path $vdir "$vid.json"
                        [IO.File]::WriteAllText($vjpath, ($po.versionInfo | ConvertTo-Json -Depth 25), (New-Object System.Text.UTF8Encoding $false))
                        $InstProf = Get-Item $vjpath
                    }
                }
            } catch {
                Write-Host "[$ldrType] Aviso ao ler install_profile.json: $($_.Exception.Message)" -ForegroundColor DarkYellow
            } finally {
                if ($iz) { try { $iz.Dispose() } catch {} }
            }
        }
        if (-not $InstProf) {
            Write-Host "[$ldrType] Instalando cliente..." -ForegroundColor Cyan
            & '__JAVA_EXE__' -jar $iJar --installClient $RootBase
            if ($LASTEXITCODE -ne 0) { throw "Instalador $ldrType falhou (codigo $LASTEXITCODE)." }
            $InstProf = Get-ChildItem -Path $VerRoot -Filter '*.json' -Recurse -ErrorAction SilentlyContinue | Where-Object {
                $dn = $_.Directory.Name
                ($ldrType -eq 'neoforge' -and $dn -like "*neoforge*$lVer*") -or ($ldrType -eq 'forge' -and $dn -like "*__MC_VER__*forge*")
            } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        }
    }
    if ($InstProf) {
        $ld = Get-Content $InstProf.FullName -Raw | ConvertFrom-Json
        $MainClass = $ld.mainClass
        if ($ld.id) { $VerFinal = $ld.id }
        if ($MainClass -like '*launchwrapper*') {
            $CpMap['minecraft:client'] = $McJar
        } else {
            $CpMap.Remove('minecraft:client')
        }
        $MissL = @()
        foreach ($ll in $ld.libraries) {
            if ($ll.clientreq -eq $false) { continue }
            if ($ll.downloads -and $ll.downloads.artifact) {
                $rl = $ll.downloads.artifact.path
                $dp = '__LIBS_DIR__\\' + ($rl -replace '/', '\\')
                if (-not (Test-Path $dp) -and $ll.downloads.artifact.url) { $MissL += @{ Url = $ll.downloads.artifact.url; Path = $dp } }
                $CpMap[(Get-Key $ll.name $rl)] = $dp
            } elseif ($ll.name) {
                $rl = Resolve-Coord $ll.name
                $dp = '__LIBS_DIR__\\' + ($rl -replace '/', '\\')
                if (-not (Test-Path $dp)) {
                    if ($ll.url) {
                        $lb = $ll.url.TrimEnd('/').Replace('http://files.minecraftforge.net/maven', 'https://maven.minecraftforge.net')
                        $MissL += @{ Url = "$lb/$rl"; Path = $dp }
                    } elseif ($ll.name -notlike 'net.minecraftforge:forge:*') {
                        $MissL += @{ Url = "https://libraries.minecraft.net/$rl"; Path = $dp }
                    }
                }
                $CpMap[(Get-Key $ll.name $rl)] = $dp
            }
        }
        Download-Fast $MissL $ldrType
        if ($ld.arguments) {
            Add-Args $ld.arguments.jvm $ExtraJvm
            Add-Args $ld.arguments.game $ExtraGame
        } elseif ($ld.minecraftArguments) {
            $ExtraGame.Clear()
            foreach ($part in ($ld.minecraftArguments -split ' ')) {
                if ($part) { $ExtraGame.Add($part) }
            }
        }
    }
}
$IdxDir = '__ASSETS_DIR__\\indexes'
$ObjDir = '__ASSETS_DIR__\\objects'
if (-not (Test-Path $IdxDir)) { New-Item -ItemType Directory -Path $IdxDir -Force | Out-Null }
if (-not (Test-Path $ObjDir)) { New-Item -ItemType Directory -Path $ObjDir -Force | Out-Null }
$IdxPath = "$IdxDir\\$($VerData.assetIndex.id).json"
if (-not (Test-Path $IdxPath)) { Invoke-WebRequest -Uri $VerData.assetIndex.url -OutFile $IdxPath -UseBasicParsing }
$IdxJson = Get-Content $IdxPath -Raw | ConvertFrom-Json
$MissingAssets = @()
foreach ($prop in $IdxJson.objects.PSObject.Properties) {
    if ($prop.Name -like 'minecraft/sounds/*') { continue }
    $h = $prop.Value.hash
    $sub = $h.Substring(0, 2)
    $ap = Join-Path $ObjDir "$sub\\$h"
    if (-not (Test-Path $ap)) { $MissingAssets += @{ Url = "https://resources.download.minecraft.net/$sub/$h"; Path = $ap } }
}
Download-Fast $MissingAssets 'Assets'
$FullCp = ($CpMap.Values | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique) -join ';'
function Rep-Tok([string]$s) {
    $s = $s.Replace('\${natives_directory}', $Natives)
    $s = $s.Replace('\${launcher_name}', 'TnTxk')
    $s = $s.Replace('\${launcher_version}', '1.0')
    $s = $s.Replace('\${classpath}', $FullCp)
    $s = $s.Replace('\${classpath_separator}', ';')
    $s = $s.Replace('\${library_directory}', '__LIBS_DIR__')
    $s = $s.Replace('\${version_name}', $VerFinal)
    $s = $s.Replace('\${auth_player_name}', '__USER__')
    $s = $s.Replace('\${game_directory}', '__INST_DIR__')
    $s = $s.Replace('\${assets_root}', '__ASSETS_DIR__')
    $s = $s.Replace('\${game_assets}', '__ASSETS_DIR__')
    $s = $s.Replace('\${assets_index_name}', $VerData.assetIndex.id)
    $s = $s.Replace('\${auth_uuid}', '3f8b2c1a-7e44-3d91-9b12-88401e72c901')
    $s = $s.Replace('\${auth_access_token}', '0')
    $s = $s.Replace('\${auth_session}', '0')
    $s = $s.Replace('\${user_type}', 'legacy')
    $s = $s.Replace('\${version_type}', 'TnTxk')
    $s = $s.Replace('\${user_properties}', '{}')
    $s = $s.Replace('\${clientid}', '0')
    $s = $s.Replace('\${auth_xuid}', '0')
    return $s
}
$FinalArgs = New-Object System.Collections.Generic.List[string]
$FinalArgs.Add('-Xmx__RAM_MB__M')
$HasCp = $false
foreach ($a in $ExtraJvm) {
    $rv = Rep-Tok $a
    if ($rv -eq '-cp' -or $rv -eq '-classpath') { $HasCp = $true }
    $FinalArgs.Add($rv)
}
if (-not $HasCp) {
    $FinalArgs.Add("-Djava.library.path=$Natives")
    $FinalArgs.Add('-cp')
    $FinalArgs.Add($FullCp)
}
$FinalArgs.Add($MainClass)
foreach ($g in $ExtraGame) { $FinalArgs.Add((Rep-Tok $g)) }
$JvmArr = $FinalArgs.ToArray()
Write-Host "[TnTxk] Abrindo Minecraft __MC_VER__..." -ForegroundColor Green
Push-Location '__INST_DIR__'
try {
    & '__JAVA_EXE__' @JvmArr
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
if ($code -ne 0) {
    Write-Host "[TnTxk] O jogo encerrou com codigo $code." -ForegroundColor Red
    Read-Host "Pressione ENTER para sair"
}
} catch {
    Write-Host "[ERRO TNTXK] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Linha $($_.InvocationInfo.ScriptLineNumber): $($_.InvocationInfo.Line)" -ForegroundColor DarkYellow
    Write-Host $_.ScriptStackTrace -ForegroundColor DarkGray
    Read-Host "Pressione ENTER para sair"
}
'@
    $SkJarPath = Join-Path $McDir "versions\\$mcVerClean\\$mcVerClean.jar"
    $runnerCode = $runnerTemplate.Replace('__MC_VER__', $mcVerClean).Replace('__VER_DIR__', $VerDir).Replace('__SK_JAR__', $SkJarPath).Replace('__LIBS_DIR__', $LibsDir).Replace('__LOADER__', $loaderClean).Replace('__LOADER_VER__', $loaderVerClean).Replace('__ASSETS_DIR__', $AssetsDir).Replace('__JAVA_EXE__', $JavaPath).Replace('__RAM_MB__', [string]$Cfg.ramMb).Replace('__USER__', $userClean).Replace('__INST_DIR__', $InstDir)
    [IO.File]::WriteAllText($runnerScript, $runnerCode, (New-Object System.Text.UTF8Encoding $true))
    Start-Process powershell.exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "\`"$runnerScript\`"") -WorkingDirectory $InstDir
    $StatusLbl.Text = "Minecraft $mcVerClean iniciado!"
})
$Form.Controls.Add($PlayBtn)

[void]$Form.ShowDialog()
`;
}

export function generateSelfContainedBatchLauncher(ps1Script: string): string {
  const normalizedPs1 = ps1Script.replace(/\r?\n/g, '\r\n');
  const header = [
    '@echo off',
    'chcp 65001 >nul 2>&1',
    'title TnTxk Launcher - Windows PowerShell',
    'echo [TnTxk] Iniciando motor PowerShell...',
    'set "TNTXK_BAT=%~f0"',
    'set "PS_EXE=powershell.exe"',
    'if exist "%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" set "PS_EXE=%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"',
    'set "TNTXK_PS1=%TEMP%\\tntxk-run-%RANDOM%-%RANDOM%.ps1"',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -Command "try { $lines = Get-Content -LiteralPath $env:TNTXK_BAT -Encoding UTF8; $idx = -1; for ($i = 0; $i -lt $lines.Length; $i++) { if ($lines[$i].Trim() -eq \'###TNTXK_PS1_START###\') { $idx = $i; break } }; if ($idx -lt 0 -or $idx -ge ($lines.Length - 1)) { throw \'Script interno nao encontrado no arquivo .bat.\' }; $code = ($lines[($idx+1)..($lines.Length-1)]) -join [Environment]::NewLine; [IO.File]::WriteAllText($env:TNTXK_PS1, $code, (New-Object System.Text.UTF8Encoding $true)); exit 0 } catch { Write-Host (\'[ERRO TNTXK] \' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"',
    'if errorlevel 1 (',
    '  echo [ERRO TNTXK] Falha ao preparar o script PowerShell.',
    '  pause',
    '  exit /b 1',
    ')',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -File "%TNTXK_PS1%"',
    'set "EXIT_CODE=%errorlevel%"',
    'del /f /q "%TNTXK_PS1%" >nul 2>&1',
    'if not "%EXIT_CODE%"=="0" (',
    '  echo.',
    '  echo [ERRO TNTXK] O script encerrou com codigo %EXIT_CODE%.',
    '  pause',
    ')',
    'exit /b %EXIT_CODE%',
    '###TNTXK_PS1_START###',
  ].join('\r\n');
  return `${header}\r\n${normalizedPs1}\r\n`;
}

export function generateWindowsDesktopInstallerBatch(
  appOrigin: string,
  edition: 'modern' | 'classic' = 'modern'
): string {
  const isClassic = edition === 'classic';
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const appLaunchUrl = isClassic
    ? `${cleanOrigin}/classico?desktop=1&v=${CURRENT_APP_VERSION}`
    : `${cleanOrigin}/?desktop=1&v=${CURRENT_APP_VERSION}`;
  const safeAppUrl = escapePsSingle(appLaunchUrl);
  const profileFolderName = isClassic ? 'app-profile-classic' : 'app-profile';
  const openPs1Name = isClassic ? 'Abrir-TnTxk-Classico.ps1' : 'Abrir-TnTxk.ps1';
  const openVbsName = isClassic ? 'Abrir-TnTxk-Classico.vbs' : 'Abrir-TnTxk.vbs';
  const shortcutName = isClassic ? 'TnTxk Classico.lnk' : 'TnTxk Launcher.lnk';
  const shortcutDesc = isClassic
    ? 'TnTxk Launcher Classico - Edicao Leve Minecraft Java (luigifgiko)'
    : 'TnTxk Launcher - Modrinth, CurseForge e Minecraft Java (luigifgiko)';
  const displayLabel = isClassic ? 'TnTxk Launcher Classico' : 'TnTxk Launcher';
  const executorPs1 = generateWindowsExecutorBridgeScript(cleanOrigin).replace(/\r?\n/g, '\r\n');
  const wrappedIcoB64 = TNTXK_ICON_ICO_BASE64.match(/.{1,120}/g)?.join('\r\n') || TNTXK_ICON_ICO_BASE64;
  const setupBat = [
    '@echo off',
    'chcp 65001 >nul 2>&1',
    `title Instalador ${displayLabel} (Windows Desktop)`,
    'echo =========================================================',
    `echo     Instalando ${displayLabel} no seu Windows...`,
    'echo     Criador: luigifgiko                                  ',
    'echo =========================================================',
    'echo.',
    'set "TNTXK_SETUP_BAT=%~f0"',
    'set "PS_EXE=powershell.exe"',
    'if exist "%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" set "PS_EXE=%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:TNTXK_SETUP_BAT,[Text.Encoding]::UTF8);$m=\'###TNTXK_\'+\'SETUP_PS1###\';$i=$t.IndexOf($m);if($i -lt 0){exit 1};$s=$t.Substring($i+$m.Length);$e=$s.IndexOf(\'###TNTXK_\'+\'ICO_B64###\');if($e -gt 0){$s=$s.Substring(0,$e)};$p=Join-Path $env:TEMP \'tntxk-setup-run.ps1\';[IO.File]::WriteAllText($p,$s,(New-Object Text.UTF8Encoding $true));& $p;Remove-Item $p -Force -ErrorAction SilentlyContinue"',
    'if errorlevel 1 (',
    '  echo.',
    '  echo [ERRO] Nao foi possivel concluir a instalacao.',
    '  pause',
    '  exit /b 1',
    ')',
    'echo.',
    `echo [PRONTO] ${displayLabel} instalado com icone TNT na sua Area de Trabalho!`,
    'timeout /t 2 >nul',
    'exit /b 0',
    '###TNTXK_SETUP_PS1###',
    '$ErrorActionPreference = \'Stop\'',
    '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12',
    '$inst = Join-Path $env:LOCALAPPDATA \'TnTxkLauncher\'',
    `$profileDir = Join-Path $inst '${profileFolderName}'`,
    'if (-not (Test-Path $inst)) { New-Item -ItemType Directory -Path $inst -Force | Out-Null }',
    'if (-not (Test-Path $profileDir)) { New-Item -ItemType Directory -Path $profileDir -Force | Out-Null }',
    '# Fecha apenas a janela antiga desta edicao (sem tocar no navegador normal) e limpa cache/Service Worker antigo',
    'try {',
    `  $oldBrowsers = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { ($_.Name -match '^(msedge|chrome)\\.exe$') -and ($_.CommandLine -like '*TnTxkLauncher*${profileFolderName}*') }`,
    '  foreach ($bp in $oldBrowsers) { try { Stop-Process -Id $bp.ProcessId -Force -ErrorAction SilentlyContinue } catch {} }',
    '  if ($oldBrowsers) { Start-Sleep -Milliseconds 600 }',
    '} catch {}',
    'foreach ($cacheSub in @(\'Service Worker\', \'Cache\', \'Code Cache\', \'GPUCache\')) {',
    '  $cp = Join-Path (Join-Path $profileDir \'Default\') $cacheSub',
    '  if (Test-Path $cp) { try { Remove-Item -LiteralPath $cp -Recurse -Force -ErrorAction SilentlyContinue } catch {} }',
    '}',
    '$raw = [IO.File]::ReadAllText($env:TNTXK_SETUP_BAT, [Text.Encoding]::UTF8)',
    '$icoMarker = \'###TNTXK_\' + \'ICO_B64###\'',
    '$execMarker = \'###TNTXK_\' + \'EXEC_PS1###\'',
    '$icoIdx = $raw.IndexOf($icoMarker)',
    '$execIdx = $raw.IndexOf($execMarker)',
    'if ($execIdx -lt 0) { throw \'Motor executor nao encontrado no instalador.\' }',
    '$icoPath = Join-Path $inst \'tntxk.ico\'',
    'if ($icoIdx -ge 0 -and $icoIdx -lt $execIdx) {',
    '  $icoB64 = $raw.Substring($icoIdx + $icoMarker.Length, $execIdx - ($icoIdx + $icoMarker.Length)) -replace \'\\s+\', \'\'',
    '  if ($icoB64.Length -gt 100) {',
    '    $icoBytes = [Convert]::FromBase64String($icoB64)',
    '    [IO.File]::WriteAllBytes($icoPath, $icoBytes)',
    '  }',
    '}',
    '$execCode = $raw.Substring($execIdx + $execMarker.Length).TrimStart("`r", "`n")',
    '$execPs1 = Join-Path $inst \'TnTxk-Executor.ps1\'',
    '[IO.File]::WriteAllText($execPs1, $execCode, (New-Object System.Text.UTF8Encoding $true))',
    '# Encerra qualquer conector antigo (v1/v2) que esteja rodando em segundo plano na porta 25595',
    'try { Invoke-WebRequest -Uri \'http://127.0.0.1:25595/__shutdown\' -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Sleep -Milliseconds 450 } catch {}',
    'try {',
    '  if (Get-Command \'Get-NetTCPConnection\' -ErrorAction SilentlyContinue) {',
    '    Get-NetTCPConnection -LocalPort 25595 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {',
    '      if ($_.OwningProcess) { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }',
    '    }',
    '  }',
    '} catch {}',
    'try {',
    '  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { ($_.Name -match \'^powershell\\.exe$\') -and ($_.CommandLine -like \'*TnTxk-Executor*\') } | ForEach-Object {',
    '    try { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } catch {}',
    '  }',
    '  Start-Sleep -Milliseconds 350',
    '} catch {}',
    `$openPs1 = Join-Path $inst '${openPs1Name}'`,
    '$openLines = @(',
    '  \'$ErrorActionPreference = "SilentlyContinue"\',',
    '  \'$inst = Join-Path $env:LOCALAPPDATA "TnTxkLauncher"\',',
    '  \'$execPs1 = Join-Path $inst "TnTxk-Executor.ps1"\',',
    `  '$profileDir = Join-Path $inst "${profileFolderName}"',`,
    `  '$appUrl = "${safeAppUrl}&t=" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()',`,
    '  \'$alive = $false\',',
    '  \'$needRestart = $false\',',
    '  \'try {\',',
    '  \'  $st = Invoke-RestMethod -Uri "http://127.0.0.1:25595/status" -TimeoutSec 2\',',
    '  \'  if ($st -and $st.ok) {\',',
    '  \'    if ($st.supportsInstanceContentScan -eq $true -and [int]$st.executorVersion -ge 5) { $alive = $true } else { $needRestart = $true }\',',
    '  \'  }\',',
    '  \'} catch {}\',',
    '  \'if ($needRestart) {\',',
    '  \'  try { Invoke-WebRequest -Uri "http://127.0.0.1:25595/__shutdown" -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Sleep -Milliseconds 450 } catch {}\',',
    '  \'  try { Get-NetTCPConnection -LocalPort 25595 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { if ($_.OwningProcess) { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } } } catch {}\',',
    '  \'  try { Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { ($_.Name -match "^powershell\\.exe$") -and ($_.CommandLine -like "*TnTxk-Executor*") } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } } catch {}\',',
    '  \'  Start-Sleep -Milliseconds 350\',',
    '  \'}\',',
    '  \'if (-not $alive -and (Test-Path $execPs1)) {\',',
    '  \'  $env:TNTXK_NO_OPEN_APP = "1"\',',
    '  \'  $env:TNTXK_HIDDEN = "1"\',',
    '  \'  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", ("`"" + $execPs1 + "`"")) -WorkingDirectory $inst | Out-Null\',',
    '  \'  for ($w = 0; $w -lt 16; $w++) {\',',
    '  \'    Start-Sleep -Milliseconds 250\',',
    '  \'    try { $r = Invoke-WebRequest -Uri "http://127.0.0.1:25595/ping" -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { break } } catch {}\',',
    '  \'  }\',',
    '  \'}\',',
    '  \'$browserExe = $null\',',
    '  \'foreach ($cand in @("$env:ProgramFiles (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe", "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe", "$env:ProgramFiles (x86)\\Google\\Chrome\\Application\\chrome.exe", "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe")) {\',',
    '  \'  if (Test-Path $cand) { $browserExe = $cand; break }\',',
    '  \'}\',',
    '  \'if ($browserExe) {\',',
    `  '  Start-Process $browserExe -ArgumentList @("--app=$appUrl", ("--user-data-dir=\`"\" + $profileDir + "\`""), "--window-size=${isClassic ? '1080,680' : '1360,840'}", "--disable-features=Translate", "--no-first-run") | Out-Null',`,
    '  \'} else {\',',
    '  \'  Start-Process $appUrl | Out-Null\',',
    '  \'}\'',
    ')',
    '[IO.File]::WriteAllText($openPs1, ($openLines -join [Environment]::NewLine), (New-Object System.Text.UTF8Encoding $true))',
    `$vbsPath = Join-Path $inst '${openVbsName}'`,
    '$vbsLine = \'CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""\' + $openPs1 + \'""", 0, False\'',
    '[IO.File]::WriteAllText($vbsPath, $vbsLine, [Text.Encoding]::ASCII)',
    '$wsh = New-Object -ComObject WScript.Shell',
    '$deskDir = [Environment]::GetFolderPath(\'Desktop\')',
    `$deskLnk = $wsh.CreateShortcut((Join-Path $deskDir '${shortcutName}'))`,
    '$deskLnk.TargetPath = \'wscript.exe\'',
    '$deskLnk.Arguments = \'"\' + $vbsPath + \'"\'',
    '$deskLnk.WorkingDirectory = $inst',
    'if (Test-Path $icoPath) { $deskLnk.IconLocation = "$icoPath,0" }',
    `$deskLnk.Description = '${shortcutDesc}'`,
    '$deskLnk.Save()',
    '$progDir = [Environment]::GetFolderPath(\'Programs\')',
    `$menuLnk = $wsh.CreateShortcut((Join-Path $progDir '${shortcutName}'))`,
    '$menuLnk.TargetPath = \'wscript.exe\'',
    '$menuLnk.Arguments = \'"\' + $vbsPath + \'"\'',
    '$menuLnk.WorkingDirectory = $inst',
    'if (Test-Path $icoPath) { $menuLnk.IconLocation = "$icoPath,0" }',
    `$menuLnk.Description = '${shortcutDesc}'`,
    '$menuLnk.Save()',
    'try { & ie4uinit.exe -show | Out-Null } catch {}',
    `Write-Host '[OK] ${displayLabel} instalado com icone TNT na Area de Trabalho!' -ForegroundColor Green`,
    'Start-Process wscript.exe -ArgumentList (\'"\' + $vbsPath + \'"\')',
    '###TNTXK_ICO_B64###',
    wrappedIcoB64,
    '###TNTXK_EXEC_PS1###',
  ].join('\r\n');
  return `${setupBat}\r\n${executorPs1}\r\n`;
}

export function generateWindowsExecutorBridgeScript(appUrl: string): string {
  const safeAppUrl = escapePsSingle(appUrl);
  return `<#
  TnTxk Executor Local (Windows Bridge)
  Mantem uma ponte leve em http://127.0.0.1:25595 para o TnTxk Web Launcher
  abrir o Minecraft no seu PC com apenas 1 clique em "Jogar Agora".
#>

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

try {

$RootDir = Join-Path $env:APPDATA '.tntxk'
$ScriptsDir = Join-Path $RootDir 'scripts'
$LogsDir = Join-Path $RootDir 'logs'
$RuntimeDir = Join-Path $RootDir 'runtime'
$SkMcDir = Join-Path $env:APPDATA '.minecraft'
$InstalledBat = Join-Path $RootDir 'TnTxk-Executor.bat'
$AppUrl = '${safeAppUrl}'
$Global:Jobs = @{}

foreach ($d in @($RootDir, $ScriptsDir, $LogsDir, $RuntimeDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

$LaunchedFromInstalled = ($env:TNTXK_BAT -and ($env:TNTXK_BAT -ieq $InstalledBat))
if ($env:TNTXK_BAT -and (Test-Path $env:TNTXK_BAT) -and (-not $LaunchedFromInstalled)) {
    try { Copy-Item -LiteralPath $env:TNTXK_BAT -Destination $InstalledBat -Force } catch {}
}

# Cria atalho TnTxk Launcher na Area de Trabalho se ainda nao existir (preserva atalho com icone TNT do instalador)
try {
    $Desktop = [Environment]::GetFolderPath('Desktop')
    $LnkPath = Join-Path $Desktop 'TnTxk Launcher.lnk'
    $TntIco = Join-Path (Join-Path $env:LOCALAPPDATA 'TnTxkLauncher') 'tntxk.ico'
    if (-not (Test-Path $LnkPath) -and (Test-Path $InstalledBat)) {
        $ws = New-Object -ComObject WScript.Shell
        $sc = $ws.CreateShortcut($LnkPath)
        $sc.TargetPath = $InstalledBat
        $sc.WorkingDirectory = $RootDir
        $sc.Description = 'TnTxk Minecraft Launcher (Executor Windows)'
        if (Test-Path $TntIco) { $sc.IconLocation = "$TntIco,0" } else { $sc.IconLocation = 'shell32.dll,13' }
        $sc.Save()
    }
} catch {}

# Encerra Executor antigo na porta 25595 (se houver) para assumir imediatamente sem fechar
try {
    Invoke-WebRequest -Uri 'http://127.0.0.1:25595/__shutdown' -UseBasicParsing -TimeoutSec 1 | Out-Null
    Start-Sleep -Milliseconds 350
} catch {}
try {
    if (Get-Command 'Get-NetTCPConnection' -ErrorAction SilentlyContinue) {
        $oldConns = Get-NetTCPConnection -LocalPort 25595 -State Listen -ErrorAction SilentlyContinue
        foreach ($oc in $oldConns) {
            if ($oc.OwningProcess -and $oc.OwningProcess -ne $PID) {
                Stop-Process -Id $oc.OwningProcess -Force -ErrorAction SilentlyContinue
            }
        }
    }
} catch {}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add('http://127.0.0.1:25595/')
try {
    $Listener.Start()
} catch {
    Start-Sleep -Milliseconds 600
    $Listener.Start()
}

Write-Host "==========================================================" -ForegroundColor DarkRed
Write-Host "  TnTxk Executor Local ATIVO (http://127.0.0.1:25595)" -ForegroundColor Green
Write-Host "  TnTxk Launcher - Criador: luigifgiko" -ForegroundColor White
Write-Host "  Abrindo o aplicativo TnTxk Launcher..." -ForegroundColor White
Write-Host "  Nao feche esta janela enquanto estiver jogando." -ForegroundColor Yellow
Write-Host "  Atalho criado na Area de Trabalho: TnTxk Launcher" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor DarkRed

# Sempre abre o aplicativo TnTxk Launcher em janela limpa (Edge/Chrome --app) ou navegador padrao
if ($AppUrl -and ($env:TNTXK_NO_OPEN_APP -ne '1')) {
    try {
        $browserExe = $null
        $edge = Get-Command 'msedge.exe' -ErrorAction SilentlyContinue
        if ($edge) { $browserExe = $edge.Source }
        if (-not $browserExe) {
            foreach ($pCand in @(
                "$env:ProgramFiles (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",
                "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
                "$env:ProgramFiles (x86)\\Google\\Chrome\\Application\\chrome.exe",
                "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe"
            )) {
                if (Test-Path $pCand) { $browserExe = $pCand; break }
            }
        }
        if ($browserExe) {
            Start-Process $browserExe -ArgumentList @("--app=$AppUrl", "--window-size=1360,840", "--disable-features=Translate") | Out-Null
        } else {
            Start-Process $AppUrl | Out-Null
        }
    } catch {
        try { Start-Process $AppUrl | Out-Null } catch {}
    }
}

function Send-JsonResp($resp, [int]$code, $obj) {
    $resp.StatusCode = $code
    $resp.Headers['Access-Control-Allow-Origin'] = '*'
    $resp.Headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    $resp.Headers['Access-Control-Allow-Headers'] = 'Content-Type, Access-Control-Request-Private-Network'
    $resp.Headers['Access-Control-Allow-Private-Network'] = 'true'
    $resp.ContentType = 'application/json; charset=utf-8'
    $bytes = [System.Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 6 -Compress))
    $resp.ContentLength64 = $bytes.Length
    $resp.OutputStream.Write($bytes, 0, $bytes.Length)
    $resp.OutputStream.Close()
}

while ($Listener.IsListening) {
    try {
        $ctx = $Listener.GetContext()
        $req = $ctx.Request
        $resp = $ctx.Response

        if ($req.HttpMethod -eq 'OPTIONS') {
            $resp.StatusCode = 204
            $resp.Headers['Access-Control-Allow-Origin'] = '*'
            $resp.Headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
            $resp.Headers['Access-Control-Allow-Headers'] = 'Content-Type, Access-Control-Request-Private-Network'
            $resp.Headers['Access-Control-Allow-Private-Network'] = 'true'
            $resp.Close()
            continue
        }

        $path = $req.Url.AbsolutePath.ToLowerInvariant()
        if ($path -eq '/__shutdown') {
            Send-JsonResp $resp 200 @{ ok = $true; shuttingDown = $true }
            $Listener.Stop()
            break
        }
        if ($path -eq '/ping') {
            Send-JsonResp $resp 200 @{ ok = $true; platform = 'windows'; app = 'TnTxk Executor'; executorVersion = 5; supportsInstanceContentScan = $true; supportsInstanceFolderDelete = $true }
            continue
        }

        if ($path -eq '/status') {
            $javas = @()
            foreach ($v in @(8, 16, 17, 21, 25)) {
                if (Test-Path (Join-Path $RuntimeDir "java-$v")) { $javas += $v }
            }
            try {
                $cmd = Get-Command 'java.exe' -ErrorAction SilentlyContinue
                if ($cmd) {
                    $psiJ = New-Object System.Diagnostics.ProcessStartInfo($cmd.Source, '-version')
                    $psiJ.UseShellExecute = $false; $psiJ.CreateNoWindow = $true; $psiJ.RedirectStandardError = $true; $psiJ.RedirectStandardOutput = $true
                    $pj = [System.Diagnostics.Process]::Start($psiJ)
                    $vo = $pj.StandardError.ReadToEnd() + ' ' + $pj.StandardOutput.ReadToEnd()
                    $pj.WaitForExit(4000) | Out-Null
                    if ($vo -match 'version "1\\.([0-9]+)') { $maj = [int]$Matches[1]; if ($javas -notcontains $maj) { $javas += $maj } }
                    elseif ($vo -match 'version "([0-9]+)') { $maj = [int]$Matches[1]; if ($javas -notcontains $maj) { $javas += $maj } }
                }
            } catch {}
            Send-JsonResp $resp 200 @{
                ok = $true
                executorVersion = 5
                supportsEmbeddedLogs = $true
                supportsInstanceContentScan = $true
                supportsInstanceFolderDelete = $true
                installedJavaVersions = $javas
                hasSkMinecraft = (Test-Path (Join-Path $SkMcDir 'assets\\objects'))
            }
            continue
        }

        if ($path -eq '/sklauncher/scan') {
            $found = Test-Path $SkMcDir
            $hasSk = (Test-Path (Join-Path $SkMcDir 'sklauncher')) -or (Test-Path (Join-Path $env:APPDATA '.sklauncher'))
            $items = @()
            if ($found) {
                $verDir = Join-Path $SkMcDir 'versions'
                $verJsonMap = @{}
                if (Test-Path $verDir) {
                    Get-ChildItem -Path $verDir -Directory -ErrorAction SilentlyContinue | ForEach-Object {
                        $vn = $_.Name
                        $jp = Join-Path $_.FullName "$vn.json"
                        if (Test-Path $jp) {
                            try { $verJsonMap[$vn] = (Get-Content $jp -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { $verJsonMap[$vn] = @{ id = $vn } }
                        } elseif (Test-Path (Join-Path $_.FullName "$vn.jar")) {
                            $verJsonMap[$vn] = @{ id = $vn }
                        }
                    }
                }
                function Parse-SkVer([string]$rawId, $vj) {
                    $id = if ($vj -and $vj.id) { ([string]$vj.id).Trim() } else { $rawId.Trim() }
                    $low = $id.ToLowerInvariant()
                    $mc = if ($vj -and $vj.mainClass) { ([string]$vj.mainClass).ToLowerInvariant() } else { '' }
                    $inh = if ($vj -and $vj.inheritsFrom) { ([string]$vj.inheritsFrom).Trim() } else { '' }
                    if ($low -like '*fabric*' -or $mc -like '*fabricmc*') {
                        $lv = '0.20.1'; $mcv = if ($inh) { $inh } else { '1.21.4' }
                        if ($id -match 'fabric-loader-([^-]+)-(.+)$') { $lv = $Matches[1]; if (-not $inh) { $mcv = $Matches[2] } }
                        return @{ mcVersion = $mcv; loader = 'fabric'; loaderVersion = $lv }
                    }
                    if ($low -like '*neoforge*' -or $mc -like '*neoforged*') {
                        $lv = '21.1.124-beta'; $mcv = if ($inh) { $inh } else { '1.21.1' }
                        if ($id -match 'neoforge-([0-9a-zA-Z._-]+)') { $lv = $Matches[1] }
                        return @{ mcVersion = $mcv; loader = 'neoforge'; loaderVersion = $lv }
                    }
                    if ($low -like '*forge*' -or $mc -like '*minecraftforge*' -or $mc -like '*cpw.mods*') {
                        $lv = '47.2.0'; $mcv = if ($inh) { $inh } else { '1.20.1' }
                        if ($id -match '^([0-9]+\\.[0-9]+(?:\\.[0-9]+)?)-forge-([0-9.]+)') { if (-not $inh) { $mcv = $Matches[1] }; $lv = $Matches[2] }
                        return @{ mcVersion = $mcv; loader = 'forge'; loaderVersion = $lv }
                    }
                    return @{ mcVersion = $(if ($inh) { $inh } elseif ($id) { $id } else { '1.21.4' }); loader = 'vanilla'; loaderVersion = 'Oficial' }
                }
                function Read-ModsList([string]$md) {
                    $list = @()
                    if ($md -and (Test-Path $md)) {
                        Get-ChildItem -Path $md -Filter '*.jar' -ErrorAction SilentlyContinue | ForEach-Object {
                            $list += @{ name = ($_.BaseName); fileName = $_.Name; sizeKb = [Math]::Max(1, [int][Math]::Round($_.Length / 1024)) }
                        }
                    }
                    return $list
                }
                $globalMods = Read-ModsList (Join-Path $SkMcDir 'mods')
                $covered = New-Object 'System.Collections.Generic.HashSet[string]'
                foreach ($pf in @((Join-Path $SkMcDir 'launcher_profiles.json'), (Join-Path $SkMcDir 'sklauncher\\profiles.json'))) {
                    if (-not (Test-Path $pf)) { continue }
                    try {
                        $pdata = Get-Content $pf -Raw -Encoding UTF8 | ConvertFrom-Json
                        if ($pf -like '*sklauncher*' -or $pdata.selectedProfile) { $hasSk = $true }
                        if ($pdata.profiles) {
                            foreach ($prop in $pdata.profiles.PSObject.Properties) {
                                $p = $prop.Value
                                $vid = ([string]$p.lastVersionId).Trim()
                                if (-not $vid -or $vid -eq 'latest-release' -or $vid -eq 'latest-snapshot') { continue }
                                [void]$covered.Add($vid.ToLowerInvariant())
                                $vj = if ($verJsonMap.ContainsKey($vid)) { $verJsonMap[$vid] } else { $null }
                                $pv = Parse-SkVer $vid $vj
                                $pname = if ($p.name) { ([string]$p.name).Trim() } else { $vid }
                                $gd = if ($p.gameDir) { ([string]$p.gameDir).Trim() } else { '' }
                                $ml = if ($gd) { Read-ModsList (Join-Path $gd 'mods') } elseif ($pv.loader -ne 'vanilla') { $globalMods } else { @() }
                                $items += @{
                                    skId = "profile:$($prop.Name)"
                                    name = $pname
                                    versionId = $vid
                                    mcVersion = $pv.mcVersion
                                    loader = $pv.loader
                                    loaderVersion = $pv.loaderVersion
                                    jvmArgs = $(if ($p.javaArgs) { [string]$p.javaArgs } else { '' })
                                    gameDir = $gd
                                    mods = @($ml)
                                    kind = 'profile'
                                }
                            }
                        }
                    } catch {}
                }
                foreach ($kv in $verJsonMap.GetEnumerator()) {
                    $vid = [string]$kv.Key
                    if ($covered.Contains($vid.ToLowerInvariant())) { continue }
                    $pv = Parse-SkVer $vid $kv.Value
                    $pname = if ($pv.loader -eq 'vanilla') { "SKlauncher $($pv.mcVersion)" } else { "SKlauncher $($pv.mcVersion) ($($pv.loader))" }
                    $ml = if ($pv.loader -ne 'vanilla') { $globalMods } else { @() }
                    $items += @{
                        skId = "version:$vid"
                        name = $pname
                        versionId = $vid
                        mcVersion = $pv.mcVersion
                        loader = $pv.loader
                        loaderVersion = $pv.loaderVersion
                        mods = @($ml)
                        kind = 'version'
                    }
                }
            }
            Send-JsonResp $resp 200 @{
                ok = $true
                found = ($items.Count -gt 0)
                hasSklauncher = $hasSk
                mcPath = $SkMcDir
                items = @($items)
            }
            continue
        }

        if ($path -eq '/launch' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $bodyText = $reader.ReadToEnd()
            $payload = $bodyText | ConvertFrom-Json
            $safeName = ([string]$payload.scriptName -replace '[^a-zA-Z0-9_-]', '')
            if (-not $safeName) { $safeName = 'tntxk-launch' }
            $psPath = Join-Path $ScriptsDir "$safeName.ps1"
            [IO.File]::WriteAllText($psPath, [string]$payload.scriptContent, (New-Object System.Text.UTF8Encoding $true))
            $jobId = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds().ToString() + '-' + (Get-Random -Minimum 100 -Maximum 999)
            $logPath = Join-Path $LogsDir "$jobId.log"
            '' | Set-Content -Path $logPath -Encoding UTF8
            $psi = New-Object System.Diagnostics.ProcessStartInfo
            $psi.FileName = 'cmd.exe'
            $psi.Arguments = "/c chcp 65001>nul && powershell.exe -NoProfile -ExecutionPolicy Bypass -File \`"$psPath\`" >> \`"$logPath\`" 2>&1"
            $psi.WorkingDirectory = $RootDir
            $psi.UseShellExecute = $false
            $psi.CreateNoWindow = $true
            $psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
            $psi.EnvironmentVariables['TNTXK_EMBEDDED'] = '1'
            $proc = [System.Diagnostics.Process]::Start($psi)
            $Global:Jobs[$jobId] = @{ id = $jobId; logPath = $logPath; proc = $proc; scriptName = $safeName }
            Write-Host "[TnTxk] Executando $safeName em segundo plano (Console no App)..." -ForegroundColor Cyan
            Send-JsonResp $resp 200 @{ ok = $true; jobId = $jobId; scriptPath = $psPath; hidden = $true }
            continue
        }

        if ($path -eq '/logs') {
            $jid = $req.QueryString['jobId']
            $sinceStr = $req.QueryString['since']
            $since = 0
            if ($sinceStr) { [void][int]::TryParse($sinceStr, [ref]$since) }
            if (-not $jid -or -not $Global:Jobs.ContainsKey($jid)) {
                Send-JsonResp $resp 404 @{ ok = $false; error = 'Job nao encontrado' }
                continue
            }
            $job = $Global:Jobs[$jid]
            $allLines = @()
            if (Test-Path $job.logPath) {
                try {
                    $fs = New-Object System.IO.FileStream($job.logPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                    $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8)
                    $rawText = $sr.ReadToEnd()
                    $sr.Dispose()
                    $fs.Dispose()
                    if ($rawText) {
                        $allLines = @($rawText -split '\\r?\\n' | Where-Object { $_ -ne '' })
                    }
                } catch {}
            }
            $total = $allLines.Count
            $newLines = if ($since -lt $total) { @($allLines[$since..($total - 1)]) } else { @() }
            $hasExited = $false
            $exitCode = $null
            try {
                if ($job.proc -and $job.proc.HasExited) {
                    $hasExited = $true
                    $exitCode = $job.proc.ExitCode
                }
            } catch {}
            Send-JsonResp $resp 200 @{
                ok = $true
                status = $(if ($hasExited) { 'exited' } else { 'running' })
                exitCode = $exitCode
                totalLines = $total
                lines = @($newLines)
            }
            continue
        }

        if ($path -eq '/stop' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $bodyText = $reader.ReadToEnd()
            $payload = $bodyText | ConvertFrom-Json
            $jid = [string]$payload.jobId
            if ($jid -and $Global:Jobs.ContainsKey($jid)) {
                $job = $Global:Jobs[$jid]
                try {
                    if ($job.proc -and -not $job.proc.HasExited) {
                        $prevEapStop = $ErrorActionPreference
                        $ErrorActionPreference = 'Continue'
                        & taskkill.exe /PID $job.proc.Id /T /F | Out-Null
                        $ErrorActionPreference = $prevEapStop
                    }
                } catch {}
            }
            Send-JsonResp $resp 200 @{ ok = $true }
            continue
        }

        if ($path -eq '/instance/content/scan') {
            Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction SilentlyContinue
            $rawInst = [string]$req.QueryString['instanceName']
            $safeInst = ($rawInst -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            if (-not $safeInst) { $safeInst = 'Instancia' }
            $skGd = ([string]$req.QueryString['skGameDir']).Trim()
            $instDir = Join-Path $RootDir "instances\\$safeInst"
            $mcModsDir = Join-Path $SkMcDir 'mods'

            function Get-ModJarMeta([string]$fullPath, [string]$fileName) {
                $cleanBase = ($fileName -replace '\\.disabled$', '') -replace '\\.(jar|zip|mrpack)$', ''
                $resMeta = @{ name = $cleanBase; version = ''; author = ''; description = ''; iconUrl = ''; modId = ''; sha1 = '' }
                $lowFile = ($fileName -replace '\\.disabled$', '').ToLowerInvariant()
                if (-not $lowFile.EndsWith('.jar')) { return $resMeta }
                try {
                    $sha = [System.Security.Cryptography.SHA1]::Create()
                    $fStream = [System.IO.File]::OpenRead($fullPath)
                    $hashBytes = $sha.ComputeHash($fStream)
                    $fStream.Dispose()
                    $sha.Dispose()
                    $resMeta.sha1 = ([System.BitConverter]::ToString($hashBytes) -replace '-', '').ToLowerInvariant()
                } catch {}
                $zip = $null
                try {
                    $zip = [System.IO.Compression.ZipFile]::OpenRead($fullPath)
                    $candidates = @('fabric.mod.json', 'quilt.mod.json', 'META-INF/neoforge.mods.toml', 'META-INF/mods.toml')
                    $entry = $null
                    foreach ($c in $candidates) {
                        $e = $zip.Entries | Where-Object { $_.FullName -ieq $c } | Select-Object -First 1
                        if ($e) { $entry = $e; break }
                    }
                    $iconRel = ''
                    if ($entry -and $entry.Length -lt 524288) {
                        $sr = New-Object System.IO.StreamReader($entry.Open(), [System.Text.Encoding]::UTF8)
                        $txt = $sr.ReadToEnd()
                        $sr.Dispose()
                        $enLow = $entry.FullName.ToLowerInvariant()
                        if ($enLow -eq 'fabric.mod.json') {
                            $j = $txt | ConvertFrom-Json
                            if ($j.id) { $resMeta.modId = ([string]$j.id).Trim() }
                            if ($j.name) { $resMeta.name = ([string]$j.name).Trim() }
                            if ($j.version) { $resMeta.version = ([string]$j.version).Trim() }
                            if ($j.description) { $resMeta.description = ([string]$j.description).Trim() }
                            if ($j.icon) {
                                if ($j.icon -is [string]) { $iconRel = ([string]$j.icon).Trim() }
                                else {
                                    $pBest = $j.icon.PSObject.Properties | Sort-Object { [int]($_.Name -replace '[^0-9]', '') } -Descending | Select-Object -First 1
                                    if ($pBest -and $pBest.Value) { $iconRel = ([string]$pBest.Value).Trim() }
                                }
                            }
                            if ($j.authors) {
                                $aList = @()
                                foreach ($a in $j.authors) {
                                    if ($a -is [string]) { $aList += $a }
                                    elseif ($a.name) { $aList += [string]$a.name }
                                }
                                $resMeta.author = ($aList | Select-Object -First 2) -join ', '
                            }
                        } elseif ($enLow -eq 'quilt.mod.json') {
                            $j = $txt | ConvertFrom-Json
                            if ($j.quilt_loader -and $j.quilt_loader.id) { $resMeta.modId = ([string]$j.quilt_loader.id).Trim() }
                            if ($j.quilt_loader -and $j.quilt_loader.metadata) {
                                $qm = $j.quilt_loader.metadata
                                if ($qm.name) { $resMeta.name = ([string]$qm.name).Trim() }
                                if ($qm.description) { $resMeta.description = ([string]$qm.description).Trim() }
                                if ($qm.icon) {
                                    if ($qm.icon -is [string]) { $iconRel = ([string]$qm.icon).Trim() }
                                    else {
                                        $pBest = $qm.icon.PSObject.Properties | Sort-Object { [int]($_.Name -replace '[^0-9]', '') } -Descending | Select-Object -First 1
                                        if ($pBest -and $pBest.Value) { $iconRel = ([string]$pBest.Value).Trim() }
                                    }
                                }
                            }
                            if ($j.quilt_loader -and $j.quilt_loader.version) {
                                $resMeta.version = ([string]$j.quilt_loader.version).Trim()
                            }
                        } else {
                            if ($txt -match '(?m)^\\s*modId\\s*=\\s*"([^"]+)"') { $resMeta.modId = $Matches[1].Trim() }
                            if ($txt -match '(?m)^\\s*displayName\\s*=\\s*"([^"]+)"') { $resMeta.name = $Matches[1].Trim() }
                            if ($txt -match '(?m)^\\s*logoFile\\s*=\\s*"([^"]+)"') { $iconRel = $Matches[1].Trim() }
                            if ($txt -match '(?m)^\\s*version\\s*=\\s*"([^"]+)"') {
                                $rv = $Matches[1].Trim()
                                if ($rv -ne '\${file.jarVersion}') { $resMeta.version = $rv }
                            }
                            if ($txt -match '(?m)^\\s*authors\\s*=\\s*"([^"]+)"') { $resMeta.author = $Matches[1].Trim() }
                            if ($txt -match "(?ms)^\\s*description\\s*=\\s*'''(.*?)'''") {
                                $resMeta.description = ($Matches[1] -replace '\\s+', ' ').Trim()
                            } elseif ($txt -match '(?m)^\\s*description\\s*=\\s*"([^"]*)"') {
                                $resMeta.description = ($Matches[1] -replace '\\s+', ' ').Trim()
                            }
                        }
                    }
                    if ($iconRel) {
                        $iconClean = $iconRel.TrimStart('/', '\\') -replace '\\\\', '/'
                        $iEntry = $zip.Entries | Where-Object { $_.FullName -ieq $iconClean } | Select-Object -First 1
                        if (-not $iEntry) {
                            $iNameOnly = [System.IO.Path]::GetFileName($iconClean)
                            if ($iNameOnly) {
                                $iEntry = $zip.Entries | Where-Object { $_.Name -ieq $iNameOnly -and $_.Length -gt 64 } | Select-Object -First 1
                            }
                        }
                        if ($iEntry -and $iEntry.Length -gt 0 -and $iEntry.Length -le 65536) {
                            $ms = New-Object System.IO.MemoryStream
                            $iStream = $iEntry.Open()
                            $iStream.CopyTo($ms)
                            $iStream.Dispose()
                            $extLow = [System.IO.Path]::GetExtension($iEntry.FullName).ToLowerInvariant()
                            $mime = if ($extLow -eq '.jpg' -or $extLow -eq '.jpeg') { 'image/jpeg' } elseif ($extLow -eq '.webp') { 'image/webp' } else { 'image/png' }
                            $resMeta.iconUrl = "data:$mime;base64," + [Convert]::ToBase64String($ms.ToArray())
                            $ms.Dispose()
                        }
                    }
                } catch {} finally {
                    if ($zip) { $zip.Dispose() }
                }
                return $resMeta
            }

            function Read-InstanceContentDir([string]$dirPath, [string]$kind, [string]$origin) {
                $out = @()
                if (-not $dirPath -or -not (Test-Path -LiteralPath $dirPath)) { return $out }
                Get-ChildItem -LiteralPath $dirPath -File -ErrorAction SilentlyContinue | ForEach-Object {
                    $fn = $_.Name
                    $low = $fn.ToLowerInvariant()
                    $dis = $low.EndsWith('.disabled')
                    $act = if ($dis) { $low.Substring(0, $low.Length - 9) } else { $low }
                    $okExt = if ($kind -eq 'mod') { $act.EndsWith('.jar') } else { $act.EndsWith('.zip') -or $act.EndsWith('.jar') }
                    if (-not $okExt) { return }
                    $m = Get-ModJarMeta $_.FullName $fn
                    $out += @{
                        name = $m.name
                        fileName = $fn
                        kind = $kind
                        enabled = (-not $dis)
                        sizeKb = [Math]::Max(1, [int][Math]::Round($_.Length / 1024))
                        version = $m.version
                        author = $m.author
                        description = $m.description
                        iconUrl = $m.iconUrl
                        modId = $m.modId
                        sha1 = $m.sha1
                        originDir = $origin
                    }
                }
                return $out
            }

            $allItems = @()
            $seenKeys = New-Object 'System.Collections.Generic.HashSet[string]'
            $defs = @(
                @{ kind = 'mod'; folder = 'mods' },
                @{ kind = 'resourcepack'; folder = 'resourcepacks' },
                @{ kind = 'shader'; folder = 'shaderpacks' },
                @{ kind = 'datapack'; folder = 'datapacks' }
            )
            foreach ($df in $defs) {
                $instSub = @(Read-InstanceContentDir (Join-Path $instDir $df.folder) $df.kind 'instance')
                foreach ($it in $instSub) {
                    if ($null -eq $it) { continue }
                    $k = "$($df.kind)::$(([string]$it.fileName).ToLowerInvariant() -replace '\\.disabled$', '')"
                    if ($seenKeys.Add($k)) { $allItems += $it }
                }
                if ($skGd -and (Test-Path $skGd)) {
                    $skSub = @(Read-InstanceContentDir (Join-Path $skGd $df.folder) $df.kind 'skGameDir')
                    foreach ($it in $skSub) {
                        if ($null -eq $it) { continue }
                        $k = "$($df.kind)::$(([string]$it.fileName).ToLowerInvariant() -replace '\\.disabled$', '')"
                        if ($seenKeys.Add($k)) { $allItems += $it }
                    }
                }
            }

            $mcFallback = @()
            $mcRaw = @(Read-InstanceContentDir $mcModsDir 'mod' 'minecraft')
            foreach ($it in $mcRaw) {
                if ($null -eq $it) { continue }
                $k = "mod::$(([string]$it.fileName).ToLowerInvariant() -replace '\\.disabled$', '')"
                if (-not $seenKeys.Contains($k)) { $mcFallback += $it }
            }

            Send-JsonResp $resp 200 @{
                ok = $true
                instanceDir = $instDir
                modsDir = (Join-Path $instDir 'mods')
                items = @($allItems)
                mcFallbackItems = @($mcFallback)
            }
            continue
        }

        if ($path -eq '/instance/content/toggle' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $payload = ($reader.ReadToEnd() | ConvertFrom-Json)
            $safeInst = (([string]$payload.instanceName) -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            if (-not $safeInst) { $safeInst = 'Instancia' }
            $safeFile = [System.IO.Path]::GetFileName(([string]$payload.fileName).Trim())
            $baseNoDis = $safeFile -replace '\\.disabled$', ''
            $wantEn = [bool]$payload.enabled
            $dstName = if ($wantEn) { $baseNoDis } else { "$baseNoDis.disabled" }
            $allSubs = @('mods', 'resourcepacks', 'shaderpacks', 'datapacks')
            $roots = @()
            foreach ($s in $allSubs) { $roots += (Join-Path $RootDir "instances\\$safeInst\\$s") }
            if ($payload.skGameDir) { foreach ($s in $allSubs) { $roots += (Join-Path ([string]$payload.skGameDir) $s) } }
            $okT = $false
            foreach ($rd in $roots) {
                if (-not (Test-Path -LiteralPath $rd)) { continue }
                $foundOne = Get-ChildItem -LiteralPath $rd -File -ErrorAction SilentlyContinue | Where-Object {
                    ($_.Name -ieq $safeFile) -or ($_.Name -ieq $baseNoDis) -or ($_.Name -ieq "$baseNoDis.disabled")
                } | Select-Object -First 1
                if ($foundOne) {
                    $dst = Join-Path $rd $dstName
                    if ($foundOne.FullName -ine $dst) {
                        Move-Item -LiteralPath $foundOne.FullName -Destination $dst -Force -ErrorAction SilentlyContinue
                    }
                    $okT = $true
                    break
                }
            }
            Send-JsonResp $resp 200 @{ ok = $okT; fileName = $dstName }
            continue
        }

        if ($path -eq '/instance/content/delete' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $payload = ($reader.ReadToEnd() | ConvertFrom-Json)
            $safeInst = (([string]$payload.instanceName) -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            if (-not $safeInst) { $safeInst = 'Instancia' }
            $rawInst = ([string]$payload.rawInstanceName).Trim()
            $safeFile = [System.IO.Path]::GetFileName(([string]$payload.fileName).Trim())
            $baseNoDis = $safeFile -replace '\\.disabled$', ''
            $allSubs = @('mods', 'resourcepacks', 'shaderpacks', 'datapacks')
            $baseRoots = @((Join-Path $RootDir "instances\\$safeInst"))
            if ($rawInst -and ($rawInst -ne $safeInst)) {
                $altName = ($rawInst -replace '[\\\\/:*?"<>|]+', '_').Trim()
                if ($altName -and ($altName -ne '.') -and ($altName -ne '..')) { $baseRoots += (Join-Path $RootDir "instances\\$altName") }
            }
            if ($payload.skGameDir) { $baseRoots += ([string]$payload.skGameDir) }
            $deletedPaths = @()
            $errors = @()
            foreach ($br in $baseRoots) {
                if (-not (Test-Path -LiteralPath $br)) { continue }
                foreach ($s in $allSubs) {
                    $rd = Join-Path $br $s
                    if (-not (Test-Path -LiteralPath $rd)) { continue }
                    $foundFiles = @(Get-ChildItem -LiteralPath $rd -File -ErrorAction SilentlyContinue | Where-Object {
                        ($_.Name -ieq $safeFile) -or ($_.Name -ieq $baseNoDis) -or ($_.Name -ieq "$baseNoDis.disabled")
                    })
                    foreach ($mf in $foundFiles) {
                        try {
                            if ($mf.IsReadOnly) { $mf.IsReadOnly = $false }
                            [System.IO.File]::Delete($mf.FullName)
                            $deletedPaths += $mf.FullName
                        } catch {
                            $errors += $_.Exception.Message
                        }
                    }
                }
            }
            $delOk = ($deletedPaths.Count -gt 0)
            $errMsg = if (-not $delOk -and $errors.Count -gt 0) { "Nao foi possivel apagar (feche o Minecraft se estiver aberto): $($errors[0])" } elseif (-not $delOk) { 'Arquivo nao encontrado na pasta da instancia.' } else { '' }
            Send-JsonResp $resp 200 @{ ok = $delOk; deleted = $delOk; deletedPaths = @($deletedPaths); error = $errMsg }
            continue
        }

        if ($path -eq '/instance/content/import-from-mc' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $payload = ($reader.ReadToEnd() | ConvertFrom-Json)
            $safeInst = (([string]$payload.instanceName) -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            if (-not $safeInst) { $safeInst = 'Instancia' }
            $dstDir = Join-Path $RootDir "instances\\$safeInst\\mods"
            if (-not (Test-Path -LiteralPath $dstDir)) { New-Item -ItemType Directory -Path $dstDir -Force | Out-Null }
            $mcModsDir = Join-Path $SkMcDir 'mods'
            $copied = 0
            foreach ($rawFn in @($payload.fileNames)) {
                $sf = [System.IO.Path]::GetFileName(([string]$rawFn).Trim())
                if (-not $sf) { continue }
                $src = Join-Path $mcModsDir $sf
                $dst = Join-Path $dstDir $sf
                if (Test-Path -LiteralPath $src) {
                    Copy-Item -LiteralPath $src -Destination $dst -Force -ErrorAction SilentlyContinue
                    $copied++
                }
            }
            Send-JsonResp $resp 200 @{ ok = ($copied -gt 0); copied = $copied }
            continue
        }

        if ($path -eq '/instance/content/open-folder' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $payload = ($reader.ReadToEnd() | ConvertFrom-Json)
            $safeInst = (([string]$payload.instanceName) -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            if (-not $safeInst) { $safeInst = 'Instancia' }
            $sub = ([string]$payload.subfolder).Trim().ToLowerInvariant()
            $allowed = @('mods', 'resourcepacks', 'shaderpacks', 'datapacks', 'saves', 'screenshots')
            $baseDir = if ($payload.skGameDir -and (Test-Path ([string]$payload.skGameDir))) { [string]$payload.skGameDir } else { Join-Path $RootDir "instances\\$safeInst" }
            $targetDir = if ($allowed -contains $sub) { Join-Path $baseDir $sub } else { $baseDir }
            try {
                if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Path $targetDir -Force | Out-Null }
                Start-Process 'explorer.exe' -ArgumentList $targetDir | Out-Null
                Send-JsonResp $resp 200 @{ ok = $true; path = $targetDir }
            } catch {
                Send-JsonResp $resp 200 @{ ok = $false }
            }
            continue
        }

        if ($path -eq '/instance/delete-folder' -and $req.HttpMethod -eq 'POST') {
            $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
            $payload = ($reader.ReadToEnd() | ConvertFrom-Json)
            $safeInst = (([string]$payload.instanceName) -replace '[^a-zA-Z0-9_-]+', '_').Trim('_')
            $rawInst = ([string]$payload.rawInstanceName).Trim()
            $instancesRoot = [System.IO.Path]::GetFullPath((Join-Path $RootDir 'instances'))
            $candidates = New-Object System.Collections.Generic.List[string]
            if ($safeInst -and ($safeInst -ne '.') -and ($safeInst -ne '..')) { $candidates.Add($safeInst) }
            if ($rawInst) {
                $altName = ($rawInst -replace '[\\\\/:*?"<>|]+', '_').Trim()
                if ($altName -and ($altName -ne '.') -and ($altName -ne '..') -and (-not $candidates.Contains($altName))) {
                    $candidates.Add($altName)
                }
            }
            $deletedPaths = @()
            $errors = @()
            foreach ($cand in $candidates) {
                $targetPath = [System.IO.Path]::GetFullPath((Join-Path $instancesRoot $cand))
                $parentPath = [System.IO.Path]::GetDirectoryName($targetPath)
                if ((-not $parentPath) -or ($parentPath -ine $instancesRoot) -or ($targetPath -ieq $instancesRoot)) { continue }
                if (-not (Test-Path -LiteralPath $targetPath)) { continue }
                try {
                    Get-ChildItem -LiteralPath $targetPath -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object {
                        try { if ($_.Attributes -band [System.IO.FileAttributes]::ReadOnly) { $_.Attributes = $_.Attributes -bxor [System.IO.FileAttributes]::ReadOnly } } catch {}
                    }
                    [System.IO.Directory]::Delete($targetPath, $true)
                    $deletedPaths += $targetPath
                } catch {
                    $errors += $_.Exception.Message
                }
            }
            $delOk = ($deletedPaths.Count -gt 0)
            $errMsg = if (-not $delOk -and $errors.Count -gt 0) { "Nao foi possivel apagar a pasta (feche o Minecraft se estiver aberto): $($errors[0])" } elseif (-not $delOk) { 'Pasta da instancia nao encontrada.' } else { '' }
            Send-JsonResp $resp 200 @{ ok = $delOk; deleted = $delOk; deletedPaths = @($deletedPaths); error = $errMsg }
            continue
        }

        Send-JsonResp $resp 404 @{ ok = $false; error = 'Endpoint nao encontrado' }
    } catch {
        Write-Host "[Executor] $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
}
} catch {
    if ($env:TNTXK_HIDDEN -ne '1') {
        Write-Host ""
        Write-Host "[ERRO EXECUTOR] $($_.Exception.Message)" -ForegroundColor Red
        Write-Host $_.ScriptStackTrace -ForegroundColor DarkGray
        Read-Host "Pressione ENTER para sair"
    }
    exit 1
}
`;
}

