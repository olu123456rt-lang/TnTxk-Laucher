import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderArchive,
  Globe,
  Laptop,
  Layers,
  Menu,
  Monitor,
  Package,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sparkles,
  Terminal,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { TnTxkLogo } from './TnTxkLogo';
import { LauncherPreviewFrame } from './website/LauncherPreviewFrame';
import {
  WebsiteBlogTab,
  WebsiteChangelogTab,
  WebsiteRoadmapTab,
  WebsiteServersTab,
} from './website/SiteSubViews';
import {
  FAQ_ITEMS,
  FEATURE_GRID_ITEMS,
  MODLOADER_PREVIEW_ITEMS,
  ROADMAP_ITEMS,
  SiteTab,
} from '../data/websiteContent';
import {
  generateWindowsDesktopInstallerBatch,
  generateWindowsExecutorBridgeScript,
} from '../utils/powershellGenerator';
import { AppVersionInfo, CURRENT_APP_VERSION, isNewerVersion } from '../version';
import {
  MOBILE_ENGINES,
  MOBILE_GPU_PROFILES,
  MOBILE_MC_VERSIONS,
  MOBILE_PERF_PROFILES,
  MOBILE_RAM_OPTIONS,
  MobileEngineId,
  MobileGpuId,
  MobilePerfProfileId,
  buildMobileJvmArgs,
  downloadMobileTurboMrpack,
  getMobileEngineById,
  getMobileGpuById,
  getRecommendedMobileRamMb,
} from '../utils/mobileOptimizer';

type PlatformTab = 'windows' | 'android' | 'unix';

interface DownloadWebsiteViewProps {
  onEnterLauncher?: () => void;
  onEnterClassic?: () => void;
  onEnterMobile?: () => void;
  pwaInstallable: boolean;
  pwaInstalled: boolean;
  isIOSDevice: boolean;
  onTriggerPwaInstall: () => void;
  onOpenIOSGuide: () => void;
}

const CHRISTMAS_HERO_BG = '/src/assets/images/christmas_hero_bg_1798368075764.jpg';
const CHRISTMAS_CTA_BG = '/src/assets/images/christmas_cta_bg_1798368076444.jpg';

const SNOWFLAKES = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 11) % 100),
  size: 2 + (i % 5),
  duration: 9 + ((i * 7) % 11),
  delay: -((i * 1.4) % 15),
  drift: ((i % 2 === 0 ? 1 : -1) * (14 + ((i * 5) % 28))),
  opacity: 0.4 + ((i % 5) * 0.11),
}));

const NAV_ITEMS: { id: SiteTab; label: string }[] = [
  { id: 'inicio', label: 'Início' },
  { id: 'baixar', label: 'Baixar' },
  { id: 'novidades', label: 'Novidades' },
  { id: 'roteiro', label: 'Roteiro' },
  { id: 'servidores', label: 'Servidores' },
  { id: 'blog', label: 'Blog' },
];

const FEATURE_ICON_MAP = {
  accounts: UserCheck,
  instances: FolderArchive,
  mods: Blocks,
  worlds: Layers,
  java: Cpu,
  servers: Globe,
  editions: Palette,
  transparency: ShieldCheck,
} as const;

function parseHashToTab(): SiteTab {
  if (typeof window === 'undefined') return 'inicio';
  const h = window.location.hash.replace(/^#/, '').toLowerCase();
  if (
    h === 'baixar' ||
    h === 'novidades' ||
    h === 'roteiro' ||
    h === 'servidores' ||
    h === 'blog' ||
    h === 'inicio'
  ) {
    return h;
  }
  return 'inicio';
}

function downloadBlobFile(content: BlobPart, filename: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function generateUnixShellLauncher(appUrl: string): string {
  return `#!/usr/bin/env bash
set -e
echo "=========================================="
echo "   TnTxk Launcher - Linux & macOS Setup   "
echo "   Criador: luigifgiko                    "
echo "=========================================="
echo ""
if command -v java >/dev/null 2>&1; then
  echo "[OK] Java encontrado: $(java -version 2>&1 | head -n 1)"
else
  echo "[AVISO] Java nao encontrado no PATH."
  echo "Instale o Java 17 ou 21 (Temurin/OpenJDK) no gerenciador de pacotes da sua distro ou via Homebrew."
fi
echo ""
echo "Abrindo TnTxk Launcher em: ${appUrl}"
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "${appUrl}" >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "${appUrl}" >/dev/null 2>&1 &
else
  echo "Abra no navegador: ${appUrl}"
fi
`;
}

export const DownloadWebsiteView: React.FC<DownloadWebsiteViewProps> = ({
  onEnterLauncher,
  onEnterClassic,
  onEnterMobile,
  pwaInstallable,
  pwaInstalled,
  isIOSDevice,
  onTriggerPwaInstall,
  onOpenIOSGuide,
}) => {
  const initialPlatform = useMemo<PlatformTab>(() => {
    if (typeof navigator === 'undefined') return 'windows';
    const ua = navigator.userAgent.toLowerCase();
    if (/android|iphone|ipad|ipod|mobile/.test(ua)) return 'android';
    if (/linux|mac os|macintosh/.test(ua) && !/windows/.test(ua)) return 'unix';
    return 'windows';
  }, []);

  const [activeTab, setActiveTab] = useState<SiteTab>(() => parseHashToTab());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [platformTab, setPlatformTab] = useState<PlatformTab>(initialPlatform);
  const [selectedLoaderId, setSelectedLoaderId] = useState<(typeof MODLOADER_PREVIEW_ITEMS)[number]['id']>('fabric');
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);
  const [mrpackLoading, setMrpackLoading] = useState(false);
  const [mrpackError, setMrpackError] = useState<string | null>(null);
  const [mobileProfile, setMobileProfile] = useState<MobilePerfProfileId>('ultra_leve');
  const [mobileEngine, setMobileEngine] = useState<MobileEngineId>('mojolauncher');
  const [mobileGpu, setMobileGpu] = useState<MobileGpuId>('adreno');
  const [mobileRamGb, setMobileRamGb] = useState<number>(4);
  const [mobileMcVersion, setMobileMcVersion] = useState<string>('1.21.4');
  const [copiedMobileJvm, setCopiedMobileJvm] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showAdvancedConnector, setShowAdvancedConnector] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [heroBgFailed, setHeroBgFailed] = useState(false);
  const [ctaBgFailed, setCtaBgFailed] = useState(false);
  const heroParallaxRef = useRef<HTMLImageElement | null>(null);

  const [latestRelease, setLatestRelease] = useState<AppVersionInfo>({
    version: CURRENT_APP_VERSION,
    releasedAt: '27/12/2026',
    title: `Atualização v${CURRENT_APP_VERSION}`,
    summary: 'Edição Especial de Natal no site oficial com cenário nevado em voxels, neve suave e duas edições do TnTxk Launcher.',
    highlights: [],
    history: [],
  });
  const [siteUpdateAvailable, setSiteUpdateAvailable] = useState(false);
  const [siteJustUpdatedVersion, setSiteJustUpdatedVersion] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [winSetupInfo, setWinSetupInfo] = useState<{
    available: boolean;
    name?: string;
    sizeBytes?: number;
    downloadUrl?: string;
    tag?: string;
    actionsUrl?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/windows/latest-setup')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data === 'object') {
          setWinSetupInfo(data);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<string | null>(null);
  const [updatingSite, setUpdatingSite] = useState(false);

  const SITE_JUST_UPDATED_KEY = 'tntxk_site_just_updated_to';

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/download`;
  }, []);

  const navigateTab = useCallback((tab: SiteTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      const nextHash = tab === 'inicio' ? '' : `#${tab}`;
      const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      window.history.replaceState({}, '', nextUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveTab(parseHashToTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const pending = window.sessionStorage.getItem(SITE_JUST_UPDATED_KEY);
      if (pending) {
        window.sessionStorage.removeItem(SITE_JUST_UPDATED_KEY);
        setSiteJustUpdatedVersion(pending);
      }
      const params = new URLSearchParams(window.location.search);
      if (params.has('v')) {
        params.delete('v');
        const nextQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    } catch {
      // ignore storage/history errors
    }
  }, []);

  const handleForceRefreshSite = useCallback(
    async (targetVersion?: string) => {
      const nextVer = targetVersion || latestRelease.version || CURRENT_APP_VERSION;
      setUpdatingSite(true);
      try {
        window.sessionStorage.setItem(SITE_JUST_UPDATED_KEY, nextVer);
      } catch {
        // ignore storage errors
      }
      try {
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            regs.map(async (r) => {
              await r.update().catch(() => undefined);
              await r.unregister().catch(() => undefined);
            })
          );
        }
      } catch {
        // ignore cache API errors
      }
      const url = new URL(window.location.href);
      url.searchParams.set('v', `${nextVer}-${Date.now()}`);
      window.location.replace(url.toString());
    },
    [latestRelease.version]
  );

  const checkLatestVersion = useCallback(async (manual = false) => {
    if (manual) {
      setCheckingUpdate(true);
      setUpdateCheckStatus(null);
    }
    try {
      const resp = await fetch(`/api/app/version?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error('Falha ao consultar versão');
      const data = (await resp.json()) as AppVersionInfo;
      if (data && typeof data.version === 'string' && data.version.trim()) {
        setLatestRelease(data);
        const hasNewer = isNewerVersion(data.version, CURRENT_APP_VERSION);
        setSiteUpdateAvailable(hasNewer);
        if (manual) {
          setUpdateCheckStatus(
            hasNewer
              ? `Nova versão v${data.version} encontrada! Clique em "Atualizar site agora" para baixar a mais recente.`
              : `O site já está atualizado na versão mais recente (v${data.version}).`
          );
        }
      }
    } catch {
      if (manual) {
        setUpdateCheckStatus('Não foi possível verificar atualizações agora. Tente novamente em instantes.');
      }
    } finally {
      if (manual) setCheckingUpdate(false);
    }
  }, []);

  useEffect(() => {
    void checkLatestVersion(false);
    const interval = setInterval(() => {
      void checkLatestVersion(false);
    }, 120_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkLatestVersion(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [checkLatestVersion]);

  const activeVersion = latestRelease.version || CURRENT_APP_VERSION;

  const notifyDownload = (label: string) => {
    setDownloadedNotice(label);
    setTimeout(() => {
      setDownloadedNotice((prev) => (prev === label ? null : prev));
    }, 5500);
  };

  const handleDownloadWindowsDesktop = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const bat = generateWindowsDesktopInstallerBatch(origin, 'modern');
    const fileName = `Instalar-TnTxk-Launcher-v${CURRENT_APP_VERSION}.bat`;
    downloadBlobFile(bat, fileName);
    notifyDownload(`${fileName} baixado! Abra o arquivo para instalar o TnTxk Novo v${CURRENT_APP_VERSION} na Área de Trabalho.`);
  };

  const handleDownloadWindowsClassic = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const bat = generateWindowsDesktopInstallerBatch(origin, 'classic');
    const fileName = `Instalar-TnTxk-Classico-v${CURRENT_APP_VERSION}.bat`;
    downloadBlobFile(bat, fileName);
    notifyDownload(`${fileName} baixado! Instala o TnTxk Clássico v${CURRENT_APP_VERSION} em um atalho separado.`);
  };

  const handleDownloadWindowsExecutor = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const bat = generateWindowsExecutorBridgeScript(origin);
    downloadBlobFile(bat, 'TnTxk-Executor.bat');
    notifyDownload('TnTxk-Executor.bat baixado (conector opcional para o launcher no navegador).');
  };

  const handleDownloadUnixScript = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const fileName = `TnTxk-Launcher-v${CURRENT_APP_VERSION}.sh`;
    downloadBlobFile(generateUnixShellLauncher(origin), fileName, 'text/x-shellscript');
    notifyDownload(`${fileName} baixado. Execute com chmod +x ${fileName} && ./${fileName}.`);
  };

  const selectedMobileEngine = useMemo(() => getMobileEngineById(mobileEngine), [mobileEngine]);
  const selectedMobileGpu = useMemo(() => getMobileGpuById(mobileGpu), [mobileGpu]);
  const mobileAllocatedRamMb = useMemo(() => getRecommendedMobileRamMb(mobileRamGb), [mobileRamGb]);
  const mobileJvmArgs = useMemo(
    () => buildMobileJvmArgs(mobileRamGb, mobileProfile),
    [mobileRamGb, mobileProfile]
  );

  const handleDownloadAndroidMrpack = async () => {
    setMrpackLoading(true);
    setMrpackError(null);
    try {
      const res = await downloadMobileTurboMrpack({
        instanceName: 'TnTxk Turbo',
        mcVersion: mobileMcVersion,
        loader: 'fabric',
        perfProfile: mobileProfile,
        targetEngine: mobileEngine,
        gpuType: mobileGpu,
        deviceRamGb: mobileRamGb,
        includeOptimizationStack: true,
      });
      notifyDownload(
        `${res.fileName} baixado (${res.resolvedFiles} mod(s) reais de FPS + options.txt). Importe no ${selectedMobileEngine.name}!`
      );
    } catch (err) {
      setMrpackError(err instanceof Error ? err.message : 'Erro ao montar o pacote para Android.');
    } finally {
      setMrpackLoading(false);
    }
  };

  const handleCopyMobileJvm = async () => {
    try {
      await navigator.clipboard.writeText(mobileJvmArgs);
      setCopiedMobileJvm(true);
      setTimeout(() => setCopiedMobileJvm(false), 2200);
      notifyDownload('Flags JVM copiadas para colar no MojoLauncher, Zalith 2 ou PojavLauncher.');
    } catch {
      setMrpackError('Não foi possível copiar automaticamente. Selecione o texto manualmente.');
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2200);
    } catch {
      // ignore clipboard restriction
    }
  };

  const activeLoader =
    MODLOADER_PREVIEW_ITEMS.find((m) => m.id === selectedLoaderId) || MODLOADER_PREVIEW_ITEMS[1];

  const latestHighlights =
    latestRelease.highlights && latestRelease.highlights.length > 0
      ? latestRelease.highlights
      : latestRelease.history?.[0]?.notes || [latestRelease.summary];

  const roadmapPreview = ROADMAP_ITEMS.slice(0, 5);

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType === 'touch' || !heroParallaxRef.current) return;
        const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * -16;
        const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * -10;
        heroParallaxRef.current.style.transform = `scale(1.08) translate3d(${nx}px, ${ny}px, 0)`;
      }}
      className="tntxk-site-3d min-h-screen bg-[#07110e] text-[#f4f6f5] flex flex-col selection:bg-[#b91c1c]/45 selection:text-white relative overflow-x-clip"
    >
      {/* Winter Pine, Crimson & Warm Lantern Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 72% 46% at 50% -8%, rgba(22, 101, 52, 0.36), transparent 70%), radial-gradient(ellipse 46% 38% at 10% 22%, rgba(185, 28, 28, 0.24), transparent 70%), radial-gradient(ellipse 44% 36% at 90% 30%, rgba(217, 164, 65, 0.18), transparent 70%)',
        }}
      />

      {/* Delicate Falling Snow (Compositor-Only + Reduced Motion Safe) */}
      {snowEnabled && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
          {SNOWFLAKES.map((flake) => (
            <span
              key={flake.id}
              className="tntxk-snowflake"
              style={
                {
                  left: `${flake.left}%`,
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  animationDuration: `${flake.duration}s`,
                  animationDelay: `${flake.delay}s`,
                  '--flake-drift': `${flake.drift}px`,
                  '--flake-opacity': `${flake.opacity}`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Sticky Single-Row Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-amber-200/15 bg-[#060b0a]/88 backdrop-blur-xl">
        <div className="max-w-6xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTab('inicio')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <TnTxkLogo size={30} roundedClass="rounded-lg" />
            <span className="font-display font-bold text-base text-white tracking-tight whitespace-nowrap">
              TnTxk Launcher
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Navegação principal do site" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                      : 'text-slate-300/80 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {onEnterClassic && (
              <button
                type="button"
                onClick={onEnterClassic}
                className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] whitespace-nowrap transition-colors cursor-pointer"
              >
                Clássico
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateTab('baixar')}
              className="tntxk-btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Unclipped Twinkling Christmas Garland String */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 -bottom-[10px] h-4 flex items-center justify-around px-2"
        >
          <span className="absolute left-0 right-0 top-[5px] h-px bg-emerald-900/75" />
          {Array.from({ length: 28 }, (_, idx) => {
            const colorClass =
              idx % 3 === 0
                ? 'bg-[#f5d28a] shadow-[0_0_10px_2px_rgba(245,210,138,0.85)]'
                : idx % 3 === 1
                  ? 'bg-[#ef4444] shadow-[0_0_10px_2px_rgba(239,68,68,0.82)]'
                  : 'bg-[#22c55e] shadow-[0_0_10px_2px_rgba(34,197,94,0.8)]';
            return (
              <span
                key={idx}
                className={`tntxk-bulb relative z-10 w-2 h-2.5 rounded-b-full rounded-t-[2px] ${
                  idx % 2 === 0 ? 'translate-y-[1px]' : 'translate-y-[3px]'
                } ${colorClass}`}
                style={{ animationDelay: `${(idx * 0.27) % 2.6}s` }}
              />
            );
          })}
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-white/[0.08] bg-[#0a1210] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#b91c1c]/25 text-white'
                    : 'text-slate-300 hover:bg-white/[0.05]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-white/[0.08] flex flex-wrap gap-2">
              {onEnterLauncher && (
                <button
                  type="button"
                  onClick={onEnterLauncher}
                  className="px-3 py-2 rounded-lg bg-white/[0.06] text-xs font-semibold text-white cursor-pointer"
                >
                  Abrir TnTxk Novo
                </button>
              )}
              {onEnterClassic && (
                <button
                  type="button"
                  onClick={onEnterClassic}
                  className="px-3 py-2 rounded-lg bg-white/[0.06] text-xs font-semibold text-sky-300 cursor-pointer"
                >
                  Abrir TnTxk Clássico
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Auto-Update & Download Notification Banners */}
      <div className="relative z-20">
        {siteUpdateAvailable && (
          <div className="border-b border-amber-200/25 bg-[#1a1210]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
                <Sparkles className="w-4 h-4 text-[#f0c980] shrink-0 mt-0.5" />
                <span>
                  Nova versão <strong>v{activeVersion}</strong> disponível. Atualize o site antes de baixar para pegar o instalador mais recente.
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleForceRefreshSite(activeVersion)}
                disabled={updatingSite}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${updatingSite ? 'animate-spin' : ''}`} />
                <span>{updatingSite ? 'Atualizando...' : 'Atualizar site agora'}</span>
              </button>
            </div>
          </div>
        )}

        {siteJustUpdatedVersion && !siteUpdateAvailable && (
          <div className="border-b border-emerald-500/25 bg-emerald-950/35">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-200">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Site atualizado com sucesso para a versão <strong>v{siteJustUpdatedVersion}</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSiteJustUpdatedVersion(null)}
                aria-label="Fechar aviso"
                className="text-emerald-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {downloadedNotice && (
          <div className="border-b border-sky-500/25 bg-sky-950/40">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-sky-100">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{downloadedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setDownloadedNotice(null)}
                aria-label="Fechar notificação"
                className="text-sky-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1">
        {activeTab === 'inicio' && (
          <>
            {/* Christmas Voxel Village Hero Section */}
            <section className="relative overflow-hidden border-b border-amber-200/15">
              {!heroBgFailed ? (
                <img
                  ref={heroParallaxRef}
                  src={CHRISTMAS_HERO_BG}
                  alt="Vila nevada em estilo voxel com árvore de Natal iluminada"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroBgFailed(true)}
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-85 will-change-transform transition-transform duration-300 ease-out"
                  style={{ transform: 'scale(1.08) translate3d(0px, 0px, 0)' }}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0f2c23] via-[#091512] to-[#261113]"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07110e]/58 via-[#07110e]/42 to-[#07110e]"
              />

              <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-20">
                <div className="tntxk-3d-enter max-w-3xl mx-auto text-center space-y-6">
                  <button
                    type="button"
                    onClick={() => navigateTab('novidades')}
                    className="inline-flex items-center gap-2 text-xs font-mono text-amber-100 hover:text-white transition-colors drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] cursor-pointer"
                  >
                    <Snowflake className="w-3.5 h-3.5 text-[#f5d28a]" />
                    <span className="text-[#f5d28a] font-semibold tabular-nums">v{activeVersion}</span>
                    <span className="text-white/50">·</span>
                    <span>Edição Especial de Natal 2026</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#f5d28a]" />
                  </button>

                  <h1
                    className="font-display font-bold text-white tracking-tight text-balance leading-[1.08] drop-shadow-[0_4px_26px_rgba(0,0,0,0.85)]"
                    style={{ fontSize: 'clamp(2.25rem, 5vw, 3.85rem)' }}
                  >
                    Feliz Natal no TnTxk — jogue Minecraft Java com amigos
                  </h1>

                  <p className="text-sm sm:text-base text-slate-200/85 max-w-xl mx-auto leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
                    Um launcher em português criado por <span className="text-white font-medium">luigifgiko</span>, com suporte a contas Offline e Microsoft, modpacks em 1 clique e duas edições oficiais: Novo e Clássico.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateTab('baixar')}
                      className="tntxk-btn-3d inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar agora</span>
                    </button>
                    {onEnterClassic ? (
                      <button
                        type="button"
                        onClick={onEnterClassic}
                        className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                      >
                        <span>Abrir edição Clássica</span>
                        <ArrowUpRight className="w-4 h-4 text-[#f0c980]" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTab('servidores')}
                        className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                      >
                        <span>Explorar servidores</span>
                      </button>
                    )}
                  </div>

                  <div className="text-xs text-slate-300/80 pt-1">
                    Windows, Android, Linux e macOS · Feliz Natal!
                  </div>
                </div>

                {/* Interactive Dual-Edition 3D+2D Preview Frame */}
                <div className="tntxk-3d-stage mt-12 sm:mt-16 max-w-5xl mx-auto">
                  <LauncherPreviewFrame
                    version={activeVersion}
                    onOpenModern={onEnterLauncher}
                    onOpenClassic={onEnterClassic}
                  />
                </div>
              </div>
            </section>

            {/* Asymmetric Feature Bento */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
              <div className="max-w-2xl space-y-3 mb-10">
                <div className="text-xs font-medium text-[#f0c980]">
                  Por dentro do launcher
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                  Gerencie mods, versões e Java sem dor de cabeça
                </h2>
              </div>

              <div className="tntxk-3d-stage grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Wide Marquee Card: Modloaders */}
                <div className="tntxk-3d-card lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#0c1412] border border-white/[0.08] flex flex-col justify-between gap-6">
                  <div className="space-y-2.5">
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Modloaders embutidos
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed max-w-lg">
                      Escolha a base de qualquer instalação direto no editor — da versão clássica 1.0 até a 1.21.11+, sem baixar instaladores avulsos.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div
                      role="tablist"
                      aria-label="Selecionar modloader"
                      className="flex flex-wrap gap-2"
                    >
                      {MODLOADER_PREVIEW_ITEMS.map((loader) => {
                        const selected = loader.id === selectedLoaderId;
                        return (
                          <button
                            key={loader.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setSelectedLoaderId(loader.id)}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                              selected
                                ? 'tntxk-btn-3d text-white'
                                : 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:text-white'
                            }`}
                          >
                            {loader.name}
                          </button>
                        );
                      })}
                    </div>

                    <div className="p-4 rounded-xl bg-[#070d0c] border border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">{activeLoader.name}</div>
                        <div className="text-xs text-slate-400 leading-relaxed">
                          {activeLoader.detail}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#f0c980] shrink-0 tabular-nums">
                        {activeLoader.sampleVer}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Stacked Companion Cards */}
                <div className="lg:col-span-5 grid grid-cols-1 gap-5">
                  <div className="tntxk-3d-card p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08] space-y-2.5">
                    <Package className="w-5 h-5 text-[#f0c980]" />
                    <h3 className="font-display text-lg font-bold text-white">
                      Modpacks em 1 clique
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      Pesquise projetos reais do Modrinth e CurseForge e monte pacotes completos — ou exporte em <span className="font-mono text-slate-200">.mrpack</span> para o celular.
                    </p>
                  </div>

                  <div className="tntxk-3d-card p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08] space-y-2.5">
                    <Cpu className="w-5 h-5 text-emerald-400" />
                    <h3 className="font-display text-lg font-bold text-white">
                      Java automático com reparo
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      Verifica automaticamente o Java certo (8, 17, 21 ou 25) e repara arquivos corrompidos como <span className="font-mono text-slate-200">lib\jvm.cfg</span> antes de abrir o jogo.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 8-Feature Grid */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
              <div className="max-w-2xl space-y-3 mb-10">
                <div className="text-xs font-medium text-[#f0c980]">
                  Recursos completos
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                  Tudo o que você precisa para jogar do seu jeito
                </h2>
              </div>

              <div className="tntxk-3d-stage grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {FEATURE_GRID_ITEMS.map((feat) => {
                  const Icon = FEATURE_ICON_MAP[feat.id];
                  return (
                    <div
                      key={feat.id}
                      className="tntxk-3d-card p-5 rounded-2xl bg-[#0c1412] border border-white/[0.07] space-y-3"
                    >
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-b from-white/[0.09] to-white/[0.03] border border-amber-200/20 shadow-[inset_0_1px_0_rgba(255,244,214,0.2),0_4px_10px_-4px_rgba(0,0,0,0.7)] flex items-center justify-center text-[#f0c980]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="font-display text-base font-bold text-white">{feat.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{feat.description}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Roadmap Preview Timeline */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div className="space-y-2 max-w-xl">
                  <div className="text-xs font-medium text-[#f0c980]">
                    Evolução contínua
                  </div>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                    Nosso roteiro de desenvolvimento
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTab('roteiro')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f0c980] hover:text-white self-start sm:self-auto whitespace-nowrap cursor-pointer"
                >
                  <span>Ver roteiro completo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative pl-6 border-l border-white/[0.1] space-y-6">
                {roadmapPreview.map((item) => (
                  <div key={item.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[29px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#060b0a] ${
                        item.status === 'lancado'
                          ? 'bg-emerald-400'
                          : item.status === 'andamento'
                            ? 'bg-[#dc2626]'
                            : 'bg-[#f0c980]'
                      }`}
                    />
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-base sm:text-lg font-bold text-white">
                        {item.title}
                      </h3>
                      <span className="text-xs font-mono text-slate-400">{item.versionOrEta}</span>
                    </div>
                    <p className="text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 3-Platform Ready Christmas CTA */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
              <div className="relative overflow-hidden p-7 sm:p-10 rounded-3xl border border-amber-200/20 space-y-8 bg-[#0c1412]">
                {!ctaBgFailed ? (
                  <img
                    src={CHRISTMAS_CTA_BG}
                    alt="Estrada iluminada com postes e pinheiros nevados em voxels"
                    referrerPolicy="no-referrer"
                    onError={() => setCtaBgFailed(true)}
                    className="tntxk-hero-drift pointer-events-none absolute inset-0 w-full h-full object-cover object-right opacity-85"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#122620] via-[#0c1412] to-[#1f1010]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07110e]/88 via-[#07110e]/62 to-[#07110e]/28"
                />

                <div className="relative z-10 max-w-2xl space-y-2.5">
                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                    Pronto para jogar neste Natal?
                  </h2>
                  <p className="text-sm text-slate-200/85 leading-relaxed">
                    Baixe o TnTxk Launcher v{activeVersion} para sua plataforma. No Windows, você pode instalar o Novo, o Clássico ou os dois juntos.
                  </p>
                </div>

                <div className="tntxk-3d-stage relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setPlatformTab('windows');
                      navigateTab('baixar');
                    }}
                    className="tntxk-3d-card p-5 rounded-2xl bg-[#0a1210]/82 hover:bg-[#101c19]/92 border border-amber-200/20 backdrop-blur-sm text-left space-y-2 cursor-pointer"
                  >
                    <Monitor className="w-5 h-5 text-[#f0c980]" />
                    <div className="font-display text-base font-bold text-white">Windows</div>
                    <div className="text-xs text-slate-300 leading-relaxed">
                      Instaladores .bat para TnTxk Novo e TnTxk Clássico.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlatformTab('android');
                      navigateTab('baixar');
                    }}
                    className="tntxk-3d-card p-5 rounded-2xl bg-[#0a1210]/82 hover:bg-[#101c19]/92 border border-amber-200/20 backdrop-blur-sm text-left space-y-2 cursor-pointer"
                  >
                    <Smartphone className="w-5 h-5 text-emerald-400" />
                    <div className="font-display text-base font-bold text-white">Android (Celular)</div>
                    <div className="text-xs text-slate-300 leading-relaxed">
                      Atalho na tela inicial e pacote .mrpack para Zalith / Pojav.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlatformTab('unix');
                      navigateTab('baixar');
                    }}
                    className="tntxk-3d-card p-5 rounded-2xl bg-[#0a1210]/82 hover:bg-[#101c19]/92 border border-amber-200/20 backdrop-blur-sm text-left space-y-2 cursor-pointer"
                  >
                    <Laptop className="w-5 h-5 text-red-400" />
                    <div className="font-display text-base font-bold text-white">Linux & macOS</div>
                    <div className="text-xs text-slate-300 leading-relaxed">
                      Script .sh rápido que detecta o Java e abre o launcher.
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* FAQ Section */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-white/[0.06]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-5 space-y-4">
                  <div className="text-xs font-medium text-[#f0c980]">
                    Dúvidas frequentes
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                    Perguntas comuns antes de baixar
                  </h2>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Envie o link deste site para seus amigos para todo mundo instalar a mesma versão.
                  </p>

                  <div className="p-4 rounded-xl bg-[#0c1412] border border-white/[0.08] space-y-2.5">
                    <div className="text-xs font-semibold text-slate-200">Link oficial de download</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        aria-label="Link oficial de download"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#060b0a] border border-white/[0.09] text-xs font-mono text-slate-200 select-all"
                      />
                      <button
                        type="button"
                        onClick={handleCopyShareUrl}
                        className="tntxk-btn-3d inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedShareLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedShareLink ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 divide-y divide-white/[0.08] rounded-2xl bg-[#0c1412] border border-white/[0.08] overflow-hidden self-start">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-semibold text-white">
                            {item.q}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                              isOpen ? 'rotate-180 text-white' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'baixar' && (
          <section className="tntxk-3d-enter max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
              <div className="text-xs font-medium text-[#f0c980]">
                Download · Edição de Natal
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight">
                Baixar TnTxk Launcher
              </h1>
              <p className="text-sm sm:text-base text-slate-300/80">
                Transparente. Multiplataforma. Duas edições oficiais.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
              {/* Left Sticky Info Rail */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24 self-start space-y-5">
                <div className="p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08] space-y-5">
                  <div className="flex items-center gap-3">
                    <TnTxkLogo size={42} roundedClass="rounded-xl" />
                    <div>
                      <div className="font-display text-lg font-bold text-white">TnTxk Launcher</div>
                      <div className="text-xs font-mono text-slate-400 tabular-nums">
                        v{activeVersion} · {latestRelease.releasedAt}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">{latestRelease.summary}</p>

                  <div className="pt-4 border-t border-white/[0.08] space-y-2 text-xs">
                    <button
                      type="button"
                      onClick={() => navigateTab('novidades')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-slate-200 transition-colors cursor-pointer"
                    >
                      <span>Ver notas da versão</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {onEnterLauncher && (
                      <button
                        type="button"
                        onClick={onEnterLauncher}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-slate-200 transition-colors cursor-pointer"
                      >
                        <span>Abrir TnTxk Novo no navegador</span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    )}
                    {onEnterClassic && (
                      <button
                        type="button"
                        onClick={onEnterClassic}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-emerald-300 transition-colors cursor-pointer"
                      >
                        <span>Abrir TnTxk Clássico no navegador</span>
                        <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                      </button>
                    )}
                    {onEnterMobile && (
                      <button
                        type="button"
                        onClick={onEnterMobile}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-[#f0c980] transition-colors cursor-pointer"
                      >
                        <span>Abrir TnTxk Celular (/celular)</span>
                        <Smartphone className="w-3.5 h-3.5 text-[#f0c980]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void checkLatestVersion(true)}
                      disabled={checkingUpdate}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-slate-300 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <span>{checkingUpdate ? 'Verificando...' : 'Verificar atualização do site'}</span>
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {updateCheckStatus && (
                    <p className="text-xs text-slate-300 leading-relaxed pt-1">{updateCheckStatus}</p>
                  )}
                </div>

                {/* Live What's New Mini-Card */}
                <div className="p-5 rounded-2xl bg-[#0c1412] border border-white/[0.08] space-y-3">
                  <div className="text-xs font-medium text-[#f0c980]">O que há de novo</div>
                  <ul className="space-y-2">
                    {latestHighlights.slice(0, 4).map((line, i) => (
                      <li key={i} className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#f0c980] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>

              {/* Right Platform Download Panel */}
              <div className="lg:col-span-8 space-y-6">
                <div
                  role="tablist"
                  aria-label="Selecionar plataforma"
                  className="inline-flex flex-wrap items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                >
                  {(
                    [
                      { id: 'windows', label: 'Windows', icon: Monitor },
                      { id: 'android', label: 'Celular (Android)', icon: Smartphone },
                      { id: 'unix', label: 'Linux & macOS', icon: Laptop },
                    ] as const
                  ).map((p) => {
                    const Icon = p.icon;
                    const active = platformTab === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPlatformTab(p.id)}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          active
                            ? 'tntxk-btn-3d text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>

                {platformTab === 'windows' && (
                  <div className="space-y-5">
                    {/* Featured: Real assisted setup.exe (exact SKLauncher-setup flow) */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-[#1b1214] via-[#0c1412] to-[#0f1f18] border border-amber-300/40 shadow-[0_14px_40px_rgba(0,0,0,0.45)] space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-bold text-amber-300">
                            Recomendado · Instalador Setup igual ao SKLauncher
                          </div>
                          <h2 className="font-display text-2xl font-bold text-white">
                            TnTxkLauncher-{CURRENT_APP_VERSION}-setup.exe
                          </h2>
                          <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                            Igual ao <strong className="text-white">SKlauncher-setup</strong>: você clica, abre o <strong className="text-emerald-300">assistente em português</strong> com <strong className="text-white">tela de carregamento instalando tudo</strong> (sem <code className="text-amber-200">TnTxk-Executor.bat</code> separado), e no final pergunta: <strong className="text-amber-200">"Posso abrir o TnTxk Launcher para você?"</strong>
                          </p>
                        </div>
                        <span className="text-xs font-mono text-amber-200 whitespace-nowrap">
                          Windows 10 / 11 · x64
                        </span>
                      </div>

                      {winSetupInfo?.available && winSetupInfo.downloadUrl ? (
                        <div className="rounded-xl bg-emerald-950/45 border border-emerald-400/35 p-4 text-xs text-emerald-100 leading-relaxed">
                          Instalador pronto para baixar direto:{' '}
                          <strong className="text-white">{winSetupInfo.name}</strong>
                          {winSetupInfo.sizeBytes
                            ? ` (${Math.round(winSetupInfo.sizeBytes / 1024 / 1024)} MB)`
                            : ''}
                          . Ao concluir a instalação, marque a opção para abrir o launcher automaticamente.
                        </div>
                      ) : (
                        <div className="rounded-xl bg-black/35 border border-white/10 p-4 text-xs text-slate-300 leading-relaxed space-y-1.5">
                          <div className="font-semibold text-white">
                            Como ativar o download direto de <code className="text-amber-200">TnTxkLauncher-{CURRENT_APP_VERSION}-setup.exe</code> (1 vez só):
                          </div>
                          <ol className="list-decimal list-inside space-y-1 text-slate-300/95">
                            <li>Envie a versão <strong className="text-white">v{CURRENT_APP_VERSION}</strong> para o seu repositório no GitHub.</li>
                            <li>Abra <strong className="text-white">Actions → Build TnTxk Windows Setup EXE → Run workflow</strong>.</li>
                            <li>Quando ficar verde (~5 min), o workflow publica o <strong className="text-emerald-300">TnTxkLauncher-{CURRENT_APP_VERSION}-setup.exe</strong> no <strong className="text-white">GitHub Releases</strong> e este botão passa a baixar o <strong>.exe</strong> direto em 1 clique!</li>
                          </ol>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3">
                        {winSetupInfo?.available && winSetupInfo.downloadUrl ? (
                          <a
                            href={winSetupInfo.downloadUrl}
                            className="tntxk-btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Baixar {winSetupInfo.name || 'TnTxkLauncher-setup.exe'}</span>
                          </a>
                        ) : (
                          <>
                            <a
                              href={
                                winSetupInfo?.actionsUrl ||
                                'https://github.com/olu123456rt-lang/TnTxk-Laucher/actions/workflows/build-tntxk-exe.yml'
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tntxk-btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                            >
                              <ExternalLink className="w-4 h-4" />
                              <span>Gerar Setup.exe no GitHub</span>
                            </a>
                            <a
                              href="/api/windows/exe-kit"
                              download="TnTxk-Windows-Setup-Kit.zip"
                              className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>Baixar Kit Setup (.zip)</span>
                            </a>
                          </>
                        )}
                      </div>

                      <div className="text-xs font-mono text-slate-400">
                        Arquivo final: TnTxkLauncher-{CURRENT_APP_VERSION}-setup.exe · Assistente PT-BR + Barra de carregamento + Abrir ao concluir
                      </div>
                    </div>

                    {/* Edition 1: TnTxk Novo (Web Shortcut) */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-[#0c1412] border border-[#dc2626]/30 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-medium text-[#f0c980]">
                            Alternativa rápida · Atalho Web Novo
                          </div>
                          <h2 className="font-display text-2xl font-bold text-white">
                            TnTxk Novo (.bat)
                          </h2>
                          <p className="text-sm text-slate-400 leading-relaxed max-w-xl">
                            Atalho leve que abre o painel moderno em janela dedicada com editor de skin e capa 3D, 1.502 servidores, console integrado e instalação automática de mods.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                          Windows 10 / 11
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleDownloadWindowsDesktop}
                          className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {siteUpdateAvailable
                              ? `Atualizar site para v${activeVersion}`
                              : 'Baixar atalho Novo (.bat)'}
                          </span>
                        </button>
                      </div>

                      <div className="text-xs font-mono text-slate-500">
                        Arquivo: Instalar-TnTxk-Launcher-v{CURRENT_APP_VERSION}.bat
                      </div>
                    </div>

                    {/* Edition 2: TnTxk Clássico */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-[#0c1412] border border-emerald-500/30 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-medium text-emerald-400">
                            Edição Clássica · Visual leve
                          </div>
                          <h2 className="font-display text-2xl font-bold text-white">
                            TnTxk Clássico (v{CURRENT_APP_VERSION})
                          </h2>
                          <p className="text-sm text-slate-400 leading-relaxed max-w-xl">
                            Interface tradicional com login Online/Offline, barra lateral de instalações, botão JOGAR fixo e fundo Minecraft desfocado. Instala em atalho separado sem sobrescrever o Novo.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                          Lado a lado
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleDownloadWindowsClassic}
                          className="tntxk-btn-3d-emerald inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {siteUpdateAvailable
                              ? `Atualizar site para v${activeVersion}`
                              : 'Baixar TnTxk Clássico (.bat)'}
                          </span>
                        </button>
                        {onEnterClassic && (
                          <button
                            type="button"
                            onClick={onEnterClassic}
                            className="tntxk-btn-3d-pine inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                          >
                            <span>Abrir Clássico no navegador</span>
                          </button>
                        )}
                      </div>

                      <div className="text-xs font-mono text-slate-500">
                        Arquivo: Instalar-TnTxk-Classico-v{CURRENT_APP_VERSION}.bat · Atalho: TnTxk Classico.lnk
                      </div>
                    </div>

                    {/* Collapsible Advanced Bridge */}
                    <div className="rounded-2xl bg-[#0c1412] border border-white/[0.08] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedConnector((v) => !v)}
                        aria-expanded={showAdvancedConnector}
                        className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Terminal className="w-4 h-4 text-slate-400" />
                          <span className="text-sm font-semibold text-white">
                            Conector opcional (TnTxk-Executor.bat)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform ${
                            showAdvancedConnector ? 'rotate-180 text-white' : ''
                          }`}
                        />
                      </button>
                      {showAdvancedConnector && (
                        <div className="px-6 pb-5 pt-1 space-y-3 border-t border-white/[0.06]">
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Use apenas se quiser rodar o launcher direto pela aba do navegador conectando aos arquivos do seu Windows.
                          </p>
                          <button
                            type="button"
                            onClick={handleDownloadWindowsExecutor}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Baixar TnTxk-Executor.bat</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {platformTab === 'android' && (
                  <div className="space-y-5">
                    {/* Card 1: Dedicated TnTxk Celular Launcher */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-[#0c1412] border border-[#dc2626]/35 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-medium text-[#f0c980]">
                            Novo · Launcher dedicado para celular
                          </div>
                          <h2 className="font-display text-2xl font-bold text-white">
                            TnTxk Celular (v{CURRENT_APP_VERSION})
                          </h2>
                          <p className="text-sm text-slate-300/85 leading-relaxed max-w-xl">
                            Interface feita para toque com o mesmo visual 3D + 2D de Natal, instâncias sincronizadas, exportação/importação .mrpack, 1.502 servidores e Motor Turbo FPS para celular.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                          /celular
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {onEnterMobile && (
                          <button
                            type="button"
                            onClick={onEnterMobile}
                            className="tntxk-btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>Abrir TnTxk Celular</span>
                          </button>
                        )}

                        {isIOSDevice ? (
                          <button
                            type="button"
                            onClick={onOpenIOSGuide}
                            className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Adicionar no iPhone/iPad</span>
                          </button>
                        ) : (
                          !pwaInstalled &&
                          pwaInstallable && (
                            <button
                              type="button"
                              onClick={onTriggerPwaInstall}
                              className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>Instalar na tela inicial</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Card 1.5: Standalone TnTxk Android APK Kit (MojoLauncher Base via GitHub Actions) */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-[#140e10] border border-[#dc2626]/45 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="text-xs font-mono text-[#f0c980]">
                            Instala na aba de apps do celular · Igual ao MojoLauncher
                          </div>
                          <h2 className="font-display text-2xl font-bold text-white">
                            TnTxk Launcher APK (Base MojoLauncher)
                          </h2>
                          <p className="text-sm text-slate-300/85 leading-relaxed max-w-2xl">
                            O <strong className="text-white">TnTxk-Launcher-Android.apk</strong> instala direto na <strong className="text-white">gaveta de aplicativos do celular</strong> com o ícone TNT do TnTxk. Quando você cria uma instância e aperta Jogar, ele <strong className="text-emerald-300">baixa Java, Minecraft, bibliotecas, Fabric/Forge e mods sozinho</strong> e abre o jogo direto dentro dele. Envie a <strong className="text-white">v2.3.28</strong> para o GitHub → aba <strong className="text-white">Actions → Build TnTxk Android APK → Run workflow</strong>.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                          GitHub Actions
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={`/api/mobile/apk-kit?ramGb=${mobileRamGb}&gpu=${mobileGpu}`}
                          className="tntxk-btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold"
                        >
                          <Download className="w-4 h-4" />
                          <span>Baixar Kit APK (.zip)</span>
                        </a>
                        <a
                          href="https://github.com/MojoLauncher/MojoLauncher/releases/latest"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Ou baixar MojoLauncher pronto</span>
                        </a>
                      </div>
                    </div>

                    {/* Card 2: Turbo FPS .mrpack Generator for MojoLauncher / Zalith 2 / PojavLauncher */}
                    <div className="p-6 sm:p-7 rounded-2xl bg-[#0c1412] border border-emerald-500/35 space-y-5">
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          <span>MojoLauncher · Zalith Launcher 2 · PojavLauncher</span>
                        </div>
                        <h2 className="font-display text-2xl font-bold text-white">
                          Pacote Turbo FPS (.mrpack)
                        </h2>
                        <p className="text-sm text-slate-300/85 leading-relaxed max-w-2xl">
                          Monta na hora um arquivo <strong className="text-white">.mrpack real</strong> com Fabric, Sodium, Lithium, FerriteCore, Entity Culling, ImmediatelyFast, ModernFix, <span className="font-mono text-amber-200">options.txt</span> e <span className="font-mono text-amber-200">sodium-options.json</span> já ajustados para zero travamento no celular.
                        </p>
                      </div>

                      {/* Controls grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-200">Versão do Minecraft</div>
                          <div className="flex flex-wrap gap-1.5">
                            {MOBILE_MC_VERSIONS.slice(0, 5).map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setMobileMcVersion(v)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                                  mobileMcVersion === v
                                    ? 'bg-[#dc2626] border-amber-200/40 text-white'
                                    : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-200">Motor Android</div>
                          <div className="flex flex-wrap gap-1.5">
                            {MOBILE_ENGINES.map((eng) => (
                              <button
                                key={eng.id}
                                type="button"
                                onClick={() => setMobileEngine(eng.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                  mobileEngine === eng.id
                                    ? 'bg-emerald-600 border-emerald-300/40 text-white'
                                    : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                                }`}
                              >
                                {eng.name}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 sm:col-span-2">
                          <div className="text-xs font-semibold text-slate-200">Perfil de desempenho</div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {MOBILE_PERF_PROFILES.map((p) => {
                              const active = mobileProfile === p.id;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setMobileProfile(p.id)}
                                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                                    active
                                      ? 'bg-emerald-950/60 border-emerald-400/50'
                                      : 'bg-white/[0.02] border-white/[0.08]'
                                  }`}
                                >
                                  <div className="text-xs font-bold text-white">{p.shortName}</div>
                                  <div className="text-[11px] text-slate-400">{p.ramRange} · {p.renderDistance} chunks</div>
                                  <div className="text-[11px] font-mono text-[#f0c980] mt-0.5">{p.fpsGoal}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-200">GPU do celular</div>
                          <div className="flex flex-wrap gap-1.5">
                            {MOBILE_GPU_PROFILES.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => setMobileGpu(g.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                  mobileGpu === g.id
                                    ? 'bg-amber-500/20 border-amber-300/45 text-white'
                                    : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                                }`}
                              >
                                {g.name.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                          <div className="text-[11px] text-emerald-300">
                            Renderizador: <strong>{selectedMobileGpu.recommendedRenderer}</strong>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-200">
                            RAM do celular <span className="font-mono text-[#f0c980]">({mobileAllocatedRamMb} MB alocados)</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {MOBILE_RAM_OPTIONS.map((gb) => (
                              <button
                                key={gb}
                                type="button"
                                onClick={() => setMobileRamGb(gb)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                                  mobileRamGb === gb
                                    ? 'bg-white/[0.15] border-amber-200/45 text-white'
                                    : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                                }`}
                              >
                                {gb} GB
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Download + Copy JVM */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={handleDownloadAndroidMrpack}
                          disabled={mrpackLoading}
                          className="tntxk-btn-3d-emerald inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                        >
                          <Package className="w-4 h-4" />
                          <span>
                            {mrpackLoading ? 'Gerando pacote FPS...' : `Baixar Turbo FPS (.mrpack · ${mobileMcVersion})`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyMobileJvm()}
                          className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          {copiedMobileJvm ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedMobileJvm ? 'Flags JVM copiadas!' : 'Copiar flags JVM'}</span>
                        </button>
                      </div>

                      {mrpackError && (
                        <p className="text-xs text-rose-400">{mrpackError}</p>
                      )}

                      {/* Official Android Engines */}
                      <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                        <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-300/25 text-xs text-amber-100 leading-relaxed">
                          <strong className="text-[#f0c980]">Atenção:</strong> o Android <strong>não abre</strong> arquivos <span className="font-mono">.mrpack</span> clicando direto em Downloads. Instale <strong>uma única vez</strong> o APK do <strong className="text-white">{selectedMobileEngine.name}</strong> abaixo, abra o app e importe o <span className="font-mono text-emerald-300">.mrpack</span> dentro dele.
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {MOBILE_ENGINES.map((eng) => (
                            <a
                              key={eng.id}
                              href={eng.releaseUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-white"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#f0c980]" />
                              <span>{eng.name} (APK oficial)</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {platformTab === 'unix' && (
                  <div className="p-6 sm:p-7 rounded-2xl bg-[#0c1412] border border-amber-200/20 space-y-5">
                    <div className="space-y-1.5">
                      <div className="text-xs font-mono text-[#f0c980]">Linux & macOS</div>
                      <h2 className="font-display text-2xl font-bold text-white">
                        Script de inicialização (.sh)
                      </h2>
                      <p className="text-sm text-slate-400 leading-relaxed max-w-xl">
                        Verifica automaticamente se o Java 17 ou 21 está instalado no seu sistema e abre o TnTxk Launcher diretamente.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadUnixScript}
                      className="tntxk-btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar TnTxk-Launcher-v{CURRENT_APP_VERSION}.sh</span>
                    </button>

                    <div className="p-3.5 rounded-xl bg-[#060b0a] border border-white/[0.08] font-mono text-xs text-slate-300 overflow-x-auto">
                      chmod +x TnTxk-Launcher-v{CURRENT_APP_VERSION}.sh &amp;&amp; ./TnTxk-Launcher-v{CURRENT_APP_VERSION}.sh
                    </div>
                  </div>
                )}

                {/* Honest Good-to-Know Note */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08] flex items-start gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-[#f0c980] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-white">Bom saber antes de executar</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Os scripts .bat e .sh são arquivos de texto simples — você pode abri-los no Bloco de Notas para conferir exatamente o que fazem. No Windows, se o Defender SmartScreen mostrar aviso por não haver certificado pago, clique em <strong className="text-slate-200">Mais informações → Executar assim mesmo</strong>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'novidades' && (
          <WebsiteChangelogTab
            latestRelease={latestRelease}
            currentVersion={CURRENT_APP_VERSION}
            checkingUpdate={checkingUpdate}
            updateCheckStatus={updateCheckStatus}
            onCheckUpdate={() => void checkLatestVersion(true)}
          />
        )}

        {activeTab === 'roteiro' && <WebsiteRoadmapTab />}

        {activeTab === 'servidores' && (
          <WebsiteServersTab onEnterLauncher={onEnterLauncher} />
        )}

        {activeTab === 'blog' && <WebsiteBlogTab />}
      </main>

      {/* Quiet Multi-Column Footer */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#050908]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <TnTxkLogo size={30} roundedClass="rounded-lg" />
              <span className="font-display font-bold text-base text-white">TnTxk Launcher</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Criado por <span className="text-slate-200 font-medium">luigifgiko</span>. Duas edições oficiais para Minecraft Java em português — boas festas!
            </p>
            <button
              type="button"
              onClick={() => setSnowEnabled((v) => !v)}
              className="tntxk-btn-3d-pine inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-amber-50 cursor-pointer"
            >
              <Snowflake className="w-3.5 h-3.5 text-[#f0c980]" />
              <span>{snowEnabled ? 'Neve: Ligada' : 'Neve: Desligada'}</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">Site</div>
            <div className="flex flex-col items-start gap-2 text-slate-400">
              <button type="button" onClick={() => navigateTab('inicio')} className="hover:text-white cursor-pointer">
                Início
              </button>
              <button type="button" onClick={() => navigateTab('baixar')} className="hover:text-white cursor-pointer">
                Baixar
              </button>
              <button type="button" onClick={() => navigateTab('novidades')} className="hover:text-white cursor-pointer">
                Novidades
              </button>
              <button type="button" onClick={() => navigateTab('roteiro')} className="hover:text-white cursor-pointer">
                Roteiro
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">Recursos</div>
            <div className="flex flex-col items-start gap-2 text-slate-400">
              <button type="button" onClick={() => navigateTab('servidores')} className="hover:text-white cursor-pointer">
                Servidores (1.502)
              </button>
              <button type="button" onClick={() => navigateTab('blog')} className="hover:text-white cursor-pointer">
                Blog e Guias
              </button>
              <button
                type="button"
                onClick={() => void checkLatestVersion(true)}
                className="hover:text-white cursor-pointer"
              >
                Verificar atualização
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">Edições</div>
            <div className="flex flex-col items-start gap-2 text-slate-400">
              {onEnterLauncher && (
                <button type="button" onClick={onEnterLauncher} className="hover:text-white cursor-pointer">
                  Abrir TnTxk Novo
                </button>
              )}
              {onEnterClassic && (
                <button type="button" onClick={onEnterClassic} className="hover:text-white cursor-pointer">
                  Abrir TnTxk Clássico
                </button>
              )}
              {onEnterMobile && (
                <button type="button" onClick={onEnterMobile} className="hover:text-[#f0c980] cursor-pointer">
                  Abrir TnTxk Celular
                </button>
              )}
              <span className="font-mono text-slate-500 tabular-nums">
                Versão atual: v{activeVersion}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-white/[0.06]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-slate-500">
            <span>
              NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
            </span>
            <span className="shrink-0">Feliz Natal · © {new Date().getFullYear()} TnTxk · luigifgiko</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
