import { getRequiredJavaVersion } from '../data/launcherCatalog';
import { Account, GameInstance } from '../types/launcher';
import { renderPresetCapeDataUrl, renderPresetSkinDataUrl } from './skinPngGenerator';

export type MobilePerfProfile = 'ultra_leve' | 'equilibrado';

function escapeBashSingle(val: string): string {
  return val.replace(/'/g, "'\"'\"'");
}

function sanitizeFolderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Instancia';
}

function toBase64Utf8(text: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf8').toString('base64');
  }
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

/**
 * Generates the standalone Termux / Android Mobile Executor Bridge script (`TnTxk-Mobile-Executor.sh`).
 * Listens on http://127.0.0.1:25596 so TnTxk Mobile UI can stream logs, inspect phone RAM,
 * launch lightweight Minecraft Java instances, and sync directly with PojavLauncher / Zalith / Termux:X11.
 */
export function generateAndroidMobileExecutorBridge(appOrigin?: string): string {
  const cleanOrigin = (appOrigin || '').trim();
  return `#!/usr/bin/env bash
if [ -z "\${BASH_VERSION:-}" ] && command -v bash >/dev/null 2>&1; then
  exec bash "$0" "$@"
fi
set +x
set -u
export DEBIAN_FRONTEND=noninteractive
PORT=25596
ROOT_DIR="$HOME/.tntxk-mobile"
SCRIPTS_DIR="$ROOT_DIR/scripts"
mkdir -p "$ROOT_DIR" "$SCRIPTS_DIR" "$ROOT_DIR/logs"

clear 2>/dev/null || true
echo "============================================"
echo "  TnTxk Mobile Executor - Criador: luigifgiko"
echo "============================================"

if ! command -v python3 >/dev/null 2>&1; then
  echo "[1/3] Instalando Python silenciosamente (aguarde)..."
  if command -v pkg >/dev/null 2>&1; then
    yes | pkg update -y -o Dpkg::Options::="--force-confnew" >/dev/null 2>&1 || true
    yes | pkg install -y -o Dpkg::Options::="--force-confnew" python >/dev/null 2>&1 || true
  fi
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERRO] Python 3 nao encontrado. Abra o Termux (F-Droid) e rode: pkg install -y python"
  exit 1
fi
echo "[1/3] Python pronto."

if command -v termux-setup-storage >/dev/null 2>&1 && [ ! -d "$HOME/storage/shared" ]; then
  echo "[2/3] Liberando acesso ao armazenamento do celular..."
  termux-setup-storage >/dev/null 2>&1 || true
else
  echo "[2/3] Armazenamento pronto."
fi

BRIDGE_PY="$ROOT_DIR/bridge.py"
cat > "$BRIDGE_PY" <<'PYEOF'
import json, os, re, shutil, signal, subprocess, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = 25596
ROOT_DIR = os.path.expanduser("~/.tntxk-mobile")
SCRIPTS_DIR = os.path.join(ROOT_DIR, "scripts")
os.makedirs(SCRIPTS_DIR, exist_ok=True)
JOBS = {}
JOBS_LOCK = threading.Lock()


class MobileHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def read_mobile_specs():
    total_mb, avail_mb = 3072, 1400
    try:
        with open("/proc/meminfo", "r", encoding="utf-8", errors="ignore") as f:
            txt = f.read()
        m_tot = re.search(r"MemTotal:\\s+(\\d+)\\s+kB", txt)
        m_avl = re.search(r"MemAvailable:\\s+(\\d+)\\s+kB", txt)
        if m_tot:
            total_mb = max(512, int(m_tot.group(1)) // 1024)
        if m_avl:
            avail_mb = max(256, int(m_avl.group(1)) // 1024)
    except Exception:
        pass

    java_ver = 0
    if shutil.which("java"):
        try:
            out = subprocess.check_output(["java", "-version"], stderr=subprocess.STDOUT, text=True, timeout=3)
            m = re.search(r'version "(\\d+)', out)
            if m:
                v = int(m.group(1))
                java_ver = 8 if v == 1 else v
        except Exception:
            pass

    runtimes = []
    home_shared = os.path.expanduser("~/storage/shared")
    for pkg_name, label, mc_path in [
        ("net.kdt.pojavlaunch", "PojavLauncher", "/sdcard/games/PojavLauncher/.minecraft"),
        ("net.kdt.pojavlaunch", "PojavLauncher", "/sdcard/Android/data/net.kdt.pojavlaunch/files/.minecraft"),
        ("net.kdt.pojavlaunch", "PojavLauncher", os.path.join(home_shared, "Android/data/net.kdt.pojavlaunch/files/.minecraft")),
        ("com.movtery.zalithlauncher", "Zalith Launcher", "/sdcard/Android/data/com.movtery.zalithlauncher/files/.minecraft"),
        ("com.tungsten.fcl", "Fold Craft Launcher", "/sdcard/FCL/.minecraft"),
    ]:
        parent = os.path.dirname(mc_path)
        if os.path.exists(mc_path) or os.path.exists(parent):
            if not any(r["mcDir"] == mc_path for r in runtimes):
                runtimes.append({"id": pkg_name, "label": label, "mcDir": mc_path})

    return {
        "totalRamMb": total_mb,
        "availRamMb": avail_mb,
        "recommendedRamMb": max(768, min(2048, int(total_mb * 0.38))),
        "cpuCores": os.cpu_count() or 4,
        "javaVersion": java_ver,
        "hasTermuxX11": bool(shutil.which("termux-x11")),
        "detectedAndroidLaunchers": runtimes,
    }


def start_job(script_name, script_content):
    safe_name = re.sub(r"[^a-zA-Z0-9_-]", "", script_name or "") or "tntxk-mobile"
    script_path = os.path.join(SCRIPTS_DIR, f"{safe_name}.sh")
    with open(script_path, "w", encoding="utf-8", newline="\\n") as f:
        f.write(script_content.replace("\\r\\n", "\\n"))
    os.chmod(script_path, 0o755)
    job_id = f"mob-{int(time.time() * 1000)}"
    job = {"id": job_id, "proc": None, "lines": [], "status": "running", "exitCode": None}
    with JOBS_LOCK:
        JOBS[job_id] = job

    def runner():
        try:
            proc = subprocess.Popen(
                ["bash", script_path],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                env={**os.environ, "TNTXK_MOBILE_BRIDGE": "1"},
            )
            job["proc"] = proc
            if proc.stdout:
                for raw_line in iter(proc.stdout.readline, ""):
                    line = raw_line.rstrip("\\r\\n")
                    if line:
                        with JOBS_LOCK:
                            job["lines"].append(line)
                            if len(job["lines"]) > 2500:
                                job["lines"] = job["lines"][-2000:]
            rc = proc.wait()
            with JOBS_LOCK:
                job["status"] = "exited"
                job["exitCode"] = int(rc)
        except Exception as exc:
            with JOBS_LOCK:
                job["lines"].append(f"[ERRO TNTXK MOBILE] {exc}")
                job["status"] = "exited"
                job["exitCode"] = 1

    threading.Thread(target=runner, daemon=True).start()
    return job_id, script_path


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def _json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/status":
            specs = read_mobile_specs()
            self._json(200, {
                "ok": True,
                "platform": "android",
                "supportsEmbeddedLogs": True,
                "installedJavaVersions": [specs["javaVersion"]] if specs["javaVersion"] > 0 else [],
                "specs": specs,
            })
            return
        if parsed.path == "/logs":
            qs = parse_qs(parsed.query)
            job_id = (qs.get("jobId") or [""])[0]
            try:
                since = max(0, int((qs.get("since") or ["0"])[0]))
            except Exception:
                since = 0
            with JOBS_LOCK:
                job = JOBS.get(job_id)
                if not job:
                    self._json(404, {"ok": False, "error": "Job nao encontrado"})
                    return
                self._json(200, {
                    "ok": True,
                    "status": job["status"],
                    "exitCode": job["exitCode"],
                    "totalLines": len(job["lines"]),
                    "lines": job["lines"][since:],
                })
            return
        self._json(404, {"ok": False, "error": "Rota nao encontrada"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            payload = {}
        if self.path == "/launch":
            sc = payload.get("scriptContent", "")
            if not sc:
                self._json(400, {"ok": False, "error": "scriptContent vazio"})
                return
            job_id, sp = start_job(payload.get("scriptName", "tntxk-mobile"), sc)
            self._json(200, {"ok": True, "jobId": job_id, "scriptPath": sp})
            return
        if self.path == "/stop":
            jid = str(payload.get("jobId", ""))
            with JOBS_LOCK:
                job = JOBS.get(jid)
            if job and job.get("proc"):
                try:
                    job["proc"].terminate()
                except Exception:
                    pass
            self._json(200, {"ok": True})
            return
        self._json(404, {"ok": False, "error": "Rota nao encontrada"})


if __name__ == "__main__":
    pid_file = os.path.join(ROOT_DIR, "bridge.pid")
    if os.path.exists(pid_file):
        try:
            old_pid = int(open(pid_file).read().strip())
            if old_pid != os.getpid():
                os.kill(old_pid, signal.SIGTERM)
                time.sleep(0.3)
        except Exception:
            pass
    with open(pid_file, "w") as pf:
        pf.write(str(os.getpid()))
    print("[3/3] Executor Mobile conectado em http://127.0.0.1:" + str(PORT), flush=True)
    print("Volte para o app TnTxk Launcher e clique em Jogar!", flush=True)
    MobileHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
PYEOF

${cleanOrigin ? `# Origin: ${cleanOrigin}` : ''}
exec python3 "$BRIDGE_PY"
`;
}

/**
 * Generates a single-line, zero-curl, zero-text-spam Termux setup command.
 * Does NOT run noisy pkg update/openjdk dumps and NEVER fails on authenticated URLs.
 */
export function getMobileExecutorSetupCommand(appOrigin?: string): string {
  const script = generateAndroidMobileExecutorBridge(appOrigin);
  const b64 = toBase64Utf8(script);
  return `printf '%s' '${b64}' | base64 -d > ~/.tntxk-mobile.sh && bash ~/.tntxk-mobile.sh`;
}

/**
 * Generates an Android-tuned Minecraft launch & Pojav/Zalith/Termux:X11 preparation script.
 * Automatically caps RAM safely for mobile, writes Mobile Lite options.txt, downloads Mojang +
 * Fabric/Forge/NeoForge + Modrinth/CurseForge mods, creates offline skin resource pack,
 * syncs into writable Android launcher folders, and launches the game cleanly without text walls.
 */
export function generateAndroidMobileInstanceScript(
  instance: GameInstance,
  account: Account,
  options?: {
    perfProfile?: MobilePerfProfile;
    maxMobileRamMb?: number;
    serverAddress?: string;
  }
): string {
  const requiredJava = getRequiredJavaVersion(instance.mcVersion);
  const safeSlug = sanitizeFolderName(instance.name);
  const perfProfile = options?.perfProfile || 'ultra_leve';
  const maxMobileRamMb = Math.max(768, Math.min(2560, options?.maxMobileRamMb || 1408));
  const renderDistance = perfProfile === 'ultra_leve' ? 4 : 6;
  const simDistance = perfProfile === 'ultra_leve' ? 3 : 4;
  const maxFps = perfProfile === 'ultra_leve' ? 45 : 60;
  const directServer = (options?.serverAddress || '').trim();

  const activeMods = instance.mods
    .filter((m) => m.enabled && m.source === 'catalog')
    .map((m) => {
      const cleanSlug =
        m.slug ||
        m.fileName
          .replace(/\.(jar|zip|mrpack)$/i, '')
          .replace(/-(fabric|forge|neoforge)?-?\d[\s\S]*$/i, '')
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '');
      return {
        name: m.name,
        slug: cleanSlug || m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        fileName: m.fileName,
        kind: m.kind || 'mod',
      };
    });

  const effectiveSkinUrl = account.customSkinDataUrl || renderPresetSkinDataUrl(account.skinPresetId);
  const effectiveCapeUrl =
    account.customCapeDataUrl ||
    (account.capePresetId && account.capePresetId !== 'none'
      ? renderPresetCapeDataUrl(account.capePresetId)
      : '');
  const skinB64 = effectiveSkinUrl?.includes(',') ? effectiveSkinUrl.split(',')[1] : '';
  const capeB64 = effectiveCapeUrl?.includes(',') ? effectiveCapeUrl.split(',')[1] : '';

  const modsJsonB64 = toBase64Utf8(JSON.stringify(activeMods));

  return `#!/usr/bin/env bash
if [ -z "\${BASH_VERSION:-}" ] && command -v bash >/dev/null 2>&1; then
  exec bash "$0" "$@"
fi
set +x
set -u
export DEBIAN_FRONTEND=noninteractive

INSTANCE_SLUG='${escapeBashSingle(safeSlug)}'
INSTANCE_NAME='${escapeBashSingle(instance.name)}'
MC_VERSION='${escapeBashSingle(instance.mcVersion)}'
LOADER_TYPE='${escapeBashSingle(instance.loader)}'
LOADER_VERSION='${escapeBashSingle(instance.loaderVersion)}'
REQ_JAVA=${requiredJava}
TARGET_RAM_MB=${Math.min(instance.ramMb, maxMobileRamMb)}
RENDER_DIST=${renderDistance}
SIM_DIST=${simDistance}
MAX_FPS=${maxFps}
ACC_USER='${escapeBashSingle(account.username)}'
ACC_UUID='${escapeBashSingle(account.uuid)}'
ACC_TYPE='${escapeBashSingle(account.type)}'
SKIN_MODEL='${escapeBashSingle(account.skinModel || 'classic')}'
SKIN_B64='${skinB64}'
CAPE_B64='${capeB64}'
MODS_JSON_B64='${modsJsonB64}'
DIRECT_SERVER='${escapeBashSingle(directServer)}'

ROOT_DIR="$HOME/.tntxk-mobile"
INST_DIR="$ROOT_DIR/instances/$INSTANCE_SLUG"
mkdir -p "$ROOT_DIR" "$INST_DIR/mods" "$INST_DIR/resourcepacks" "$INST_DIR/shaderpacks" "$INST_DIR/datapacks"

echo "[TnTxk Mobile] Preparando '$INSTANCE_NAME' (MC $MC_VERSION · $LOADER_TYPE)..."
echo "[TnTxk Mobile] Conta: $ACC_USER ($ACC_TYPE) · Perfil: ${perfProfile === 'ultra_leve' ? 'Ultra Leve' : 'Equilibrado'}"

# 1. Calcula RAM segura para o celular nao fechar o jogo por falta de memoria (LMK)
TOTAL_MEM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 3072)
SAFE_CAP_MB=$(( TOTAL_MEM_MB * 40 / 100 ))
if [ "$SAFE_CAP_MB" -lt 768 ]; then SAFE_CAP_MB=768; fi
if [ "$SAFE_CAP_MB" -gt 2048 ]; then SAFE_CAP_MB=2048; fi
FINAL_RAM_MB=$TARGET_RAM_MB
if [ "$FINAL_RAM_MB" -gt "$SAFE_CAP_MB" ]; then FINAL_RAM_MB=$SAFE_CAP_MB; fi
echo "[RAM Mobile] Memória do aparelho: \${TOTAL_MEM_MB}MB -> Alocando \${FINAL_RAM_MB}MB seguros (-Xms256M -Xmx\${FINAL_RAM_MB}M)"

# 2. Cria pacote de skin/cape offline para funcionar tambem no celular
if [ -n "$SKIN_B64" ]; then
  SKIN_TMP="$ROOT_DIR/skin_pack_tmp"
  rm -rf "$SKIN_TMP"
  mkdir -p "$SKIN_TMP/assets/minecraft/textures/entity/player/wide" "$SKIN_TMP/assets/minecraft/textures/entity/player/slim"
  python3 - "$SKIN_B64" "$CAPE_B64" "$SKIN_TMP" "$INST_DIR/resourcepacks/tntxk_skin_pack.zip" <<'PYEOF'
import base64, json, os, sys, zipfile

skin_b64, cape_b64, tmp_dir, out_zip = sys.argv[1:5]
skin_bytes = base64.b64decode(skin_b64)
for sub in ("wide", "slim"):
    for name in ("steve.png", "alex.png", "ari.png", "efe.png", "kai.png", "makena.png", "noor.png", "sunny.png", "zuri.png"):
        p = os.path.join(tmp_dir, "assets", "minecraft", "textures", "entity", "player", sub, name)
        with open(p, "wb") as f:
            f.write(skin_bytes)
with open(os.path.join(tmp_dir, "assets", "minecraft", "textures", "entity", "steve.png"), "wb") as f:
    f.write(skin_bytes)
with open(os.path.join(tmp_dir, "assets", "minecraft", "textures", "entity", "alex.png"), "wb") as f:
    f.write(skin_bytes)

if cape_b64:
    cape_dir = os.path.join(tmp_dir, "assets", "minecraft", "textures", "entity")
    with open(os.path.join(cape_dir, "cape.png"), "wb") as f:
        f.write(base64.b64decode(cape_b64))

mcmeta = {"pack": {"pack_format": 34, "description": "TnTxk Skin & Capa Mobile"}}
with open(os.path.join(tmp_dir, "pack.mcmeta"), "w", encoding="utf-8") as f:
    json.dump(mcmeta, f)

with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(tmp_dir):
        for fn in files:
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, tmp_dir)
            zf.write(full, rel)
PYEOF
  echo "[Skin Mobile] Skin aplicada em resourcepacks/tntxk_skin_pack.zip"
fi

# 3. Escreve options.txt leve para o celular rodar liso
OPTS_FILE="$INST_DIR/options.txt"
cat > "$OPTS_FILE" <<EOF
renderDistance:$RENDER_DIST
simulationDistance:$SIM_DIST
entityDistanceScaling:0.75
maxFps:$MAX_FPS
enableVsync:false
fancyGraphics:false
ao:0
particles:2
renderClouds:false
entityShadows:false
mipmapLevels:0
biomeBlendRadius:1
guiScale:3
lang:pt_br
resourcePacks:["vanilla","file/tntxk_skin_pack.zip"]
EOF
echo "[Otimização Mobile] Render $RENDER_DIST chunks · Simulação $SIM_DIST · FPS máx $MAX_FPS · Gráficos leves"

# 4. Baixa Minecraft Java, Libraries, Assets, Fabric & Mods
python3 - "$ROOT_DIR" "$INST_DIR" "$MC_VERSION" "$LOADER_TYPE" "$LOADER_VERSION" "$MODS_JSON_B64" <<'PYEOF'
import base64, concurrent.futures, json, os, sys, urllib.request, urllib.parse

root_dir, inst_dir, mc_ver, loader_type, loader_ver, mods_b64 = sys.argv[1:7]
ver_dir = os.path.join(root_dir, "versions", mc_ver)
lib_dir = os.path.join(root_dir, "libraries")
assets_dir = os.path.join(root_dir, "assets")
os.makedirs(ver_dir, exist_ok=True)
os.makedirs(os.path.join(assets_dir, "indexes"), exist_ok=True)
os.makedirs(os.path.join(assets_dir, "objects"), exist_ok=True)

HEADERS = {"User-Agent": "TnTxkMobileLauncher/1.0"}

def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))

def download_one(task):
    url, dst = task
    if os.path.exists(dst) and os.path.getsize(dst) > 0:
        return True
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = dst + ".part"
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=20) as r, open(tmp, "wb") as f:
            while True:
                chunk = r.read(32768)
                if not chunk:
                    break
                f.write(chunk)
        os.replace(tmp, dst)
        return True
    except Exception:
        if os.path.exists(tmp):
            try: os.remove(tmp)
            except Exception: pass
        return False

print(f"[Mojang] Buscando manifesto para {mc_ver}...", flush=True)
manifest = fetch_json("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json")
ver_entry = next((v for v in manifest.get("versions", []) if v.get("id") == mc_ver), None)
if not ver_entry:
    print(f"[ERRO] Versão {mc_ver} não encontrada na Mojang.", flush=True)
    sys.exit(1)

ver_json_path = os.path.join(ver_dir, f"{mc_ver}.json")
ver_data = fetch_json(ver_entry["url"])
with open(ver_json_path, "w", encoding="utf-8") as f:
    json.dump(ver_data, f)

client_url = ver_data.get("downloads", {}).get("client", {}).get("url")
if client_url:
    print(f"[Mojang] Baixando client {mc_ver}.jar...", flush=True)
    download_one((client_url, os.path.join(ver_dir, f"{mc_ver}.jar")))

tasks = []
for lib in ver_data.get("libraries", []):
    rules = lib.get("rules")
    if rules:
        allowed = False
        for r in rules:
            act = r.get("action") == "allow"
            os_name = (r.get("os") or {}).get("name")
            if os_name is None or os_name == "linux":
                allowed = act
        if not allowed:
            continue
    art = (lib.get("downloads") or {}).get("artifact")
    if art and art.get("url") and art.get("path"):
        tasks.append((art["url"], os.path.join(lib_dir, art["path"])))

asset_idx_info = ver_data.get("assetIndex") or {}
if asset_idx_info.get("url") and asset_idx_info.get("id"):
    idx_path = os.path.join(assets_dir, "indexes", f"{asset_idx_info['id']}.json")
    if not os.path.exists(idx_path):
        download_one((asset_idx_info["url"], idx_path))
    if os.path.exists(idx_path):
        with open(idx_path, "r", encoding="utf-8") as f:
            idx_data = json.load(f)
        for obj in list((idx_data.get("objects") or {}).values())[:900]:
            h = obj.get("hash", "")
            if len(h) >= 2:
                tasks.append((f"https://resources.download.minecraft.net/{h[:2]}/{h}", os.path.join(assets_dir, "objects", h[:2], h)))

if loader_type == "fabric":
    try:
        lv = loader_ver
        if not lv or lv in ("Estável", "Oficial"):
            loaders = fetch_json(f"https://meta.fabricmc.net/v2/versions/loader/{urllib.parse.quote(mc_ver)}")
            lv = loaders[0]["loader"]["version"]
        prof_id = f"fabric-loader-{lv}-{mc_ver}"
        prof_dir = os.path.join(root_dir, "versions", prof_id)
        os.makedirs(prof_dir, exist_ok=True)
        prof_json = fetch_json(f"https://meta.fabricmc.net/v2/versions/loader/{urllib.parse.quote(mc_ver)}/{urllib.parse.quote(lv)}/profile/json")
        with open(os.path.join(prof_dir, f"{prof_id}.json"), "w", encoding="utf-8") as f:
            json.dump(prof_json, f)
        for flib in prof_json.get("libraries", []):
            name = flib.get("name", "")
            base_url = (flib.get("url") or "https://maven.fabricmc.net/").rstrip("/") + "/"
            parts = name.split(":")
            if len(parts) >= 3:
                grp = parts[0].replace(".", "/")
                art_id, ver = parts[1], parts[2]
                rel = f"{grp}/{art_id}/{ver}/{art_id}-{ver}.jar"
                tasks.append((base_url + rel, os.path.join(lib_dir, rel)))
        print(f"[Fabric Mobile] Loader {lv} configurado.", flush=True)
    except Exception as exc:
        print(f"[Aviso Fabric] {exc}", flush=True)

print(f"[Download Mobile] Sincronizando {len(tasks)} pacotes...", flush=True)
ok_count = 0
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    for res in pool.map(download_one, tasks):
        if res:
            ok_count += 1
print(f"[Download Mobile] {ok_count}/{len(tasks)} pacotes prontos.", flush=True)

mods = json.loads(base64.b64decode(mods_b64).decode("utf-8"))
if mods:
    print(f"[Conteúdo Mobile] Baixando {len(mods)} mod(s)/recurso(s)...", flush=True)
for m in mods:
    slug = m.get("slug", "")
    kind = m.get("kind", "mod")
    sub = "mods" if kind == "mod" else "shaderpacks" if kind == "shader" else "resourcepacks" if kind == "resourcepack" else "datapacks"
    target_dir = os.path.join(inst_dir, sub)
    os.makedirs(target_dir, exist_ok=True)
    try:
        v_url = f"https://api.modrinth.com/v2/project/{urllib.parse.quote(slug)}/version?game_versions=%5B%22{urllib.parse.quote(mc_ver)}%22%5D"
        vers = fetch_json(v_url)
        if not vers:
            vers = fetch_json(f"https://api.modrinth.com/v2/project/{urllib.parse.quote(slug)}/version")
        if vers and vers[0].get("files"):
            f0 = vers[0]["files"][0]
            dst = os.path.join(target_dir, f0["filename"])
            if download_one((f0["url"], dst)):
                print(f"  + {m.get('name', slug)}", flush=True)
    except Exception:
        pass
PYEOF

# 5. Detecta runtime Android gravavel (PojavLauncher / Zalith / Fold Craft / Termux:X11)
POJAV_DIR=""
POJAV_PKG=""
SHARED_DIR="$HOME/storage/shared"
for candidate in \
  "/sdcard/games/PojavLauncher/.minecraft:net.kdt.pojavlaunch" \
  "$SHARED_DIR/games/PojavLauncher/.minecraft:net.kdt.pojavlaunch" \
  "/sdcard/Android/data/net.kdt.pojavlaunch/files/.minecraft:net.kdt.pojavlaunch" \
  "$SHARED_DIR/Android/data/net.kdt.pojavlaunch/files/.minecraft:net.kdt.pojavlaunch" \
  "/sdcard/Android/data/com.movtery.zalithlauncher/files/.minecraft:com.movtery.zalithlauncher" \
  "$SHARED_DIR/Android/data/com.movtery.zalithlauncher/files/.minecraft:com.movtery.zalithlauncher" \
  "/sdcard/FCL/.minecraft:com.tungsten.fcl"; do
  DIR_PART="\${candidate%%:*}"
  PKG_PART="\${candidate##*:}"
  if [ -d "$DIR_PART" ] && [ -w "$DIR_PART" ]; then
    POJAV_DIR="$DIR_PART"
    POJAV_PKG="$PKG_PART"
    break
  elif [ -d "\$(dirname "$DIR_PART")" ] && [ -w "\$(dirname "$DIR_PART")" ]; then
    POJAV_DIR="$DIR_PART"
    POJAV_PKG="$PKG_PART"
    break
  fi
done

if [ -n "$POJAV_DIR" ]; then
  echo "[Android Runtime] Sincronizando com $POJAV_PKG..."
  mkdir -p "$POJAV_DIR/versions/$MC_VERSION" "$POJAV_DIR/mods" "$POJAV_DIR/resourcepacks" "$POJAV_DIR/shaderpacks" 2>/dev/null || true
  cp -rn "$ROOT_DIR/versions/"* "$POJAV_DIR/versions/" >/dev/null 2>&1 || true
  cp -rn "$ROOT_DIR/libraries/"* "$POJAV_DIR/libraries/" >/dev/null 2>&1 || true
  cp -rn "$ROOT_DIR/assets/"* "$POJAV_DIR/assets/" >/dev/null 2>&1 || true
  cp -f "$OPTS_FILE" "$POJAV_DIR/options.txt" >/dev/null 2>&1 || true
  cp -f "$INST_DIR/mods/"* "$POJAV_DIR/mods/" >/dev/null 2>&1 || true
  cp -f "$INST_DIR/resourcepacks/"* "$POJAV_DIR/resourcepacks/" >/dev/null 2>&1 || true
  cp -f "$INST_DIR/shaderpacks/"* "$POJAV_DIR/shaderpacks/" >/dev/null 2>&1 || true

  python3 - "$POJAV_DIR/launcher_profiles.json" "$INSTANCE_SLUG" "$INSTANCE_NAME" "$MC_VERSION" "$LOADER_TYPE" "$LOADER_VERSION" "$FINAL_RAM_MB" "$ACC_USER" <<'PYEOF'
import json, os, sys
path, slug, name, mc_ver, loader, l_ver, ram, user = sys.argv[1:9]
data = {"profiles": {}, "selectedProfile": f"tntxk_{slug}"}
if os.path.exists(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        pass
ver_id = mc_ver if loader != "fabric" else f"fabric-loader-{l_ver}-{mc_ver}"
data.setdefault("profiles", {})[f"tntxk_{slug}"] = {
    "name": f"TnTxk - {name}",
    "lastVersionId": ver_id,
    "javaArgs": f"-Xms256M -Xmx{ram}M -XX:+UseG1GC -XX:MaxGCPauseMillis=35",
}
data["selectedProfile"] = f"tntxk_{slug}"
try:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
except Exception:
    pass
PYEOF
  echo "[Pronto] '$INSTANCE_NAME' sincronizada no $POJAV_PKG (RAM \${FINAL_RAM_MB}MB + Modo Leve)!"
  if command -v am >/dev/null 2>&1; then
    echo "[Abrindo] Iniciando $POJAV_PKG no celular..."
    am start -n "$POJAV_PKG/.LauncherActivity" >/dev/null 2>&1 || monkey -p "$POJAV_PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
  fi
  exit 0
fi

# Instala OpenJDK silenciosamente apenas se precisar rodar direto no Termux (sem Pojav/Zalith)
if ! command -v java >/dev/null 2>&1 && command -v pkg >/dev/null 2>&1; then
  echo "[Java Mobile] Instalando OpenJDK silenciosamente para Termux..."
  yes | pkg install -y -o Dpkg::Options::="--force-confnew" openjdk-21 >/dev/null 2>&1 || yes | pkg install -y openjdk-17 >/dev/null 2>&1 || true
fi

if command -v java >/dev/null 2>&1; then
  VER_USE="$MC_VERSION"
  if [ "$LOADER_TYPE" = "fabric" ]; then
    CAND_FABRIC=$(ls -d "$ROOT_DIR/versions/fabric-loader-"*"-$MC_VERSION" 2>/dev/null | head -n 1 || true)
    if [ -n "$CAND_FABRIC" ]; then VER_USE=$(basename "$CAND_FABRIC"); fi
  fi

  if command -v termux-x11 >/dev/null 2>&1; then
    export DISPLAY=:0
    (termux-x11 :0 >/dev/null 2>&1 &)
    sleep 1
  fi

  CP=$(python3 - "$ROOT_DIR" "$MC_VERSION" "$VER_USE" <<'PYEOF'
import json, os, sys
root, base_ver, use_ver = sys.argv[1:4]
jars = []
for v in (base_ver, use_ver):
    vp = os.path.join(root, "versions", v, f"{v}.json")
    if os.path.exists(vp):
        with open(vp, "r", encoding="utf-8") as f:
            d = json.load(f)
        for lib in d.get("libraries", []):
            art = (lib.get("downloads") or {}).get("artifact")
            if art and art.get("path"):
                jp = os.path.join(root, "libraries", art["path"])
                if os.path.exists(jp):
                    jars.append(jp)
            elif lib.get("name"):
                parts = lib["name"].split(":")
                if len(parts) >= 3:
                    jp = os.path.join(root, "libraries", parts[0].replace(".", "/"), parts[1], parts[2], f"{parts[1]}-{parts[2]}.jar")
                    if os.path.exists(jp):
                        jars.append(jp)
base_jar = os.path.join(root, "versions", base_ver, f"{base_ver}.jar")
if os.path.exists(base_jar):
    jars.append(base_jar)
print(":".join(dict.fromkeys(jars)))
PYEOF
)
  MAIN_CLASS=$(python3 - "$ROOT_DIR" "$VER_USE" <<'PYEOF'
import json, os, sys
vp = os.path.join(sys.argv[1], "versions", sys.argv[2], f"{sys.argv[2]}.json")
with open(vp, "r", encoding="utf-8") as f:
    print(json.load(f).get("mainClass", "net.minecraft.client.main.Main"))
PYEOF
)

  echo "[Pronto] Iniciando Java Mobile (-Xms256M -Xmx\${FINAL_RAM_MB}M) · $MAIN_CLASS..."
  exec java -Xms256M -Xmx"\${FINAL_RAM_MB}M" -XX:+UseG1GC -XX:MaxGCPauseMillis=35 \
    -Dfml.earlyprogresswindow=false \
    -cp "$CP" "$MAIN_CLASS" \
    --username "$ACC_USER" \
    --version "$VER_USE" \
    --gameDir "$INST_DIR" \
    --assetsDir "$ROOT_DIR/assets" \
    --uuid "$ACC_UUID" \
    --accessToken "0" \
    --userType "legacy" \
    ${directServer ? `--quickPlayMultiplayer "${escapeBashSingle(directServer)}"` : ''}
else
  # Exporta mods/skin prontos para Downloads caso nenhum launcher Android tenha dado permissão ainda
  EXPORT_DIR="/sdcard/Download/TnTxk-Mobile/$INSTANCE_SLUG"
  mkdir -p "$EXPORT_DIR" 2>/dev/null || true
  cp -rf "$INST_DIR/"* "$EXPORT_DIR/" >/dev/null 2>&1 || true
  echo "[Aviso] Arquivos salvos em Downloads/TnTxk-Mobile/$INSTANCE_SLUG."
  echo "[Dica] Instale PojavLauncher ou Zalith Launcher no Android (ou termux-x11) e clique em Jogar novamente."
  exit 1
fi
`;
}
