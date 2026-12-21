import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Laptop,
  Monitor,
  Package,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { TnTxkLogo } from './TnTxkLogo';
import {
  generateWindowsDesktopInstallerBatch,
  generateWindowsExecutorBridgeScript,
} from '../utils/powershellGenerator';
import { AppVersionInfo, CURRENT_APP_VERSION, isNewerVersion } from '../version';

type PlatformTab = 'windows' | 'android' | 'unix';

interface DownloadWebsiteViewProps {
  onEnterLauncher?: () => void;
  onEnterClassic?: () => void;
  pwaInstallable: boolean;
  pwaInstalled: boolean;
  isIOSDevice: boolean;
  onTriggerPwaInstall: () => void;
  onOpenIOSGuide: () => void;
}

const HERO_BACKDROP_URL = '/src/assets/images/tntxk_website_hero_1797602250417.jpg';

const FAQ_ITEMS = [
  {
    q: 'Preciso ter o SKlauncher ou o Minecraft original instalados?',
    a: 'Não. O TnTxk Launcher funciona de forma independente. Se você já usa o SKlauncher no Windows, ele reconhece sua pasta .minecraft automaticamente; se não tiver nada instalado, ele baixa o Java, o jogo e os mods sozinho.',
  },
  {
    q: 'Funciona com conta Offline (pirata) e Microsoft original?',
    a: 'Sim. Você pode entrar com sua conta Microsoft oficial ou criar quantas contas Offline quiser, escolhendo skin e capa personalizadas visíveis dentro do jogo via authlib-injector.',
  },
  {
    q: 'Como funciona o download no Android (Celular)?',
    a: 'No celular você pode instalar o atalho do TnTxk na tela inicial e baixar o pacote real .mrpack já montado com Fabric, mods leves e sua skin para abrir direto no Zalith Launcher ou PojavLauncher sem digitar comandos.',
  },
  {
    q: 'Os downloads do Windows são seguros?',
    a: 'Os scripts .bat são arquivos de texto transparentes gerados localmente para abrir a interface desktop em PowerShell ou conectar o executor do seu PC ao navegador sem janelas extras.',
  },
];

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
  onEnterClassic,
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

  const [platformTab, setPlatformTab] = useState<PlatformTab>(initialPlatform);
  const [installGuideTab, setInstallGuideTab] = useState<PlatformTab>(initialPlatform);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);
  const [mrpackLoading, setMrpackLoading] = useState(false);
  const [mrpackError, setMrpackError] = useState<string | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/download`;
  }, []);

  const notifyDownload = (label: string) => {
    setDownloadedNotice(label);
    setTimeout(() => {
      setDownloadedNotice((prev) => (prev === label ? null : prev));
    }, 5000);
  };

  const [showAdvancedConnector, setShowAdvancedConnector] = useState(false);
  const [latestRelease, setLatestRelease] = useState<AppVersionInfo>({
    version: CURRENT_APP_VERSION,
    releasedAt: '20/12/2026',
    title: `Atualização v${CURRENT_APP_VERSION}`,
    summary: 'Versão mais recente pronta para download no Windows, Linux, macOS e Android.',
    highlights: [],
    history: [],
  });
  const [siteUpdateAvailable, setSiteUpdateAvailable] = useState(false);
  const [siteJustUpdatedVersion, setSiteJustUpdatedVersion] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<string | null>(null);
  const [updatingSite, setUpdatingSite] = useState(false);

  const SITE_JUST_UPDATED_KEY = 'tntxk_site_just_updated_to';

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

  const handleDownloadWindowsDesktop = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const bat = generateWindowsDesktopInstallerBatch(origin, 'modern');
    const fileName = `Instalar-TnTxk-Launcher-v${CURRENT_APP_VERSION}.bat`;
    downloadBlobFile(bat, fileName);
    notifyDownload(`${fileName} baixado! Abra o arquivo para instalar a versão v${CURRENT_APP_VERSION} com ícone TNT na sua Área de Trabalho.`);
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
    notifyDownload(`${fileName} baixado! Instala o TnTxk Clássico v${CURRENT_APP_VERSION} em um atalho separado, sem mexer no TnTxk Novo.`);
  };

  const handleDownloadWindowsExecutor = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const bat = generateWindowsExecutorBridgeScript(origin);
    downloadBlobFile(bat, 'TnTxk-Executor.bat');
    notifyDownload('TnTxk-Executor.bat baixado (opcional: conecta o launcher do navegador ao Windows).');
  };

  const handleDownloadUnixScript = () => {
    if (siteUpdateAvailable) {
      void handleForceRefreshSite(activeVersion);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    downloadBlobFile(generateUnixShellLauncher(origin), `TnTxk-Launcher-v${CURRENT_APP_VERSION}.sh`, 'text/x-shellscript');
    notifyDownload(`TnTxk-Launcher-v${CURRENT_APP_VERSION}.sh baixado. Execute com chmod +x TnTxk-Launcher-v${CURRENT_APP_VERSION}.sh && ./TnTxk-Launcher-v${CURRENT_APP_VERSION}.sh.`);
  };

  const handleDownloadAndroidMrpack = async () => {
    setMrpackLoading(true);
    setMrpackError(null);
    try {
      const resp = await fetch('/api/mobile/export-mrpack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: 'TnTxk Mobile Starter',
          mcVersion: '1.21.4',
          loader: 'fabric',
          loaderVersion: '0.20.1',
          mods: ['fabric-api', 'sodium', 'lithium', 'ferrite-core'],
          lightweightMode: true,
        }),
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || 'Não foi possível gerar o pacote .mrpack agora.');
      }
      const blob = await resp.blob();
      downloadBlobFile(blob, 'TnTxk-Mobile-1.21.4.mrpack', 'application/x-modrinth-modpack+zip');
      notifyDownload('TnTxk-Mobile-1.21.4.mrpack baixado. Importe esse arquivo dentro do Zalith ou PojavLauncher.');
    } catch (err) {
      setMrpackError(err instanceof Error ? err.message : 'Erro ao montar o pacote para Android.');
    } finally {
      setMrpackLoading(false);
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handlePrimaryHeroAction = () => {
    if (platformTab === 'android') {
      if (!pwaInstalled && pwaInstallable) {
        onTriggerPwaInstall();
      } else {
        document.getElementById('baixar')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    if (platformTab === 'unix') {
      handleDownloadUnixScript();
      return;
    }
    handleDownloadWindowsDesktop();
  };

  const heroPrimaryLabel =
    siteUpdateAvailable
      ? `Atualizar site para v${activeVersion}`
      : platformTab === 'android'
      ? !pwaInstalled && pwaInstallable
        ? 'Instalar App no Celular'
        : 'Baixar Pacote Android (.mrpack)'
      : platformTab === 'unix'
      ? `Baixar para Linux / macOS (v${activeVersion})`
      : `Baixar Instalador Windows (v${activeVersion})`;

  return (
    <div className="min-h-screen bg-[#090a0f] text-slate-100 flex flex-col selection:bg-red-500/30">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090a0f]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#topo"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-lg"
          >
            <TnTxkLogo size={32} roundedClass="rounded-lg" />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              TnTxk Launcher
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#baixar"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Baixar
            </a>
            <a
              href="#novidades"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Novidades
            </a>
            <a
              href="#recursos"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Recursos
            </a>
            <a
              href="#instalacao"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Instalação
            </a>
            <a
              href="#duvidas"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Dúvidas
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#baixar"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e5484d] hover:bg-[#dc3b40] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar v{activeVersion}</span>
            </a>
          </div>
        </div>
      </header>

      {siteUpdateAvailable && (
        <div className="sticky top-16 z-30 border-b border-emerald-500/30 bg-emerald-950/95 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-100">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">Nova atualização disponível: v{latestRelease.version}</strong>
                {latestRelease.releasedAt ? ` (${latestRelease.releasedAt})` : ''} — atualize o site para baixar a versão mais recente.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="#novidades"
                className="px-3 py-1.5 rounded-lg border border-emerald-400/30 hover:border-emerald-300/60 text-xs font-semibold text-emerald-100 transition-colors whitespace-nowrap"
              >
                Ver o que atualizou
              </a>
              <button
                type="button"
                disabled={updatingSite}
                onClick={() => void handleForceRefreshSite(latestRelease.version)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-70 text-[#090a0f] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${updatingSite ? 'animate-spin' : ''}`} />
                <span>{updatingSite ? 'Atualizando...' : 'Atualizar site agora'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {!siteUpdateAvailable && siteJustUpdatedVersion && (
        <div className="sticky top-16 z-30 border-b border-emerald-500/30 bg-emerald-950/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-100">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">Site atualizado para a v{siteJustUpdatedVersion}!</strong>{' '}
                Você já pode baixar o instalador mais recente abaixo.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSiteJustUpdatedVersion(null)}
              className="text-xs font-semibold text-emerald-200 hover:text-white transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      <main id="topo" className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-white/10">
          {!heroImgFailed && (
            <img
              src={HERO_BACKDROP_URL}
              alt="Cenário voxel TnTxk Launcher"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#090a0f]/75 via-[#090a0f]/82 to-[#090a0f]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-[#090a0f]/75 to-transparent" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Proposition */}
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <div className="text-xs sm:text-sm text-slate-300 font-medium tracking-wide">
                  <span>TnTxk Launcher</span>
                  <span className="mx-2 text-slate-500">·</span>
                  <span className="text-emerald-300 font-semibold font-mono tabular-nums">v{activeVersion}</span>
                  <span className="mx-2 text-slate-500">·</span>
                  <span>Criado por luigifgiko</span>
                  <span className="mx-2 text-slate-500">·</span>
                  <span>Windows, Linux, macOS e Android</span>
                </div>

                <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-white text-balance">
                  Baixe o TnTxk Launcher para jogar Minecraft Java.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                  Inicie qualquer versão da 1.0 à 1.21.11+ com contas Offline ou Microsoft, instale mods do Modrinth e CurseForge em segundos e gerencie skins e capas sem complicação.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handlePrimaryHeroAction}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#e5484d] hover:bg-[#dc3b40] text-white text-sm font-bold shadow-lg shadow-red-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{heroPrimaryLabel}</span>
                  </button>

                  <a
                    href="#baixar"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#13141d] hover:bg-[#1b1d29] border border-white/15 text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Ver todas as plataformas
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title="Copiar link desta página de download"
                  >
                    {copiedShareLink ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-300">Link copiado</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>Copiar link do site</span>
                      </>
                    )}
                  </button>
                </div>

                {downloadedNotice && (
                  <div className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/35 text-xs sm:text-sm text-emerald-200 flex items-center gap-2.5 max-w-xl">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{downloadedNotice}</span>
                  </div>
                )}
              </div>

              {/* Right TNT Emblem Card */}
              <div className="lg:col-span-5 flex items-center">
                <div className="w-full rounded-2xl bg-[#13141d]/95 border border-white/12 p-7 sm:p-8 flex flex-col items-center text-center space-y-6">
                  <div className="relative">
                    <div className="absolute -inset-4 rounded-3xl bg-red-600/15 blur-2xl pointer-events-none" />
                    <TnTxkLogo size={140} roundedClass="rounded-2xl relative shadow-2xl" />
                  </div>

                  <div className="space-y-1">
                    <div className="font-display text-xl font-bold text-white">
                      Emblema Oficial TnTxk
                    </div>
                    <p className="text-xs sm:text-sm text-slate-400">
                      Identidade visual do launcher para desktop e celular
                    </p>
                  </div>

                  <div className="w-full border-t border-white/10 pt-4 grid grid-cols-2 gap-4 text-left text-xs">
                    <div>
                      <div className="text-slate-400">Versões suportadas</div>
                      <div className="text-white font-semibold tabular-nums mt-0.5">1.0 até 1.21.11+</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Mod Loaders</div>
                      <div className="text-white font-semibold mt-0.5">Fabric · Forge · NeoForge</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Contas</div>
                      <div className="text-white font-semibold mt-0.5">Offline e Microsoft</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Autor</div>
                      <div className="text-white font-semibold mt-0.5">luigifgiko</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 01: Downloads by Platform */}
        <section id="baixar" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold text-red-400 tracking-wide">
                01. Central de Downloads
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                Escolha o instalador para o seu dispositivo
              </h2>
              <p className="text-sm sm:text-base text-slate-400">
                Baixe a versão dedicada para computador ou o pacote pronto para jogar no celular Android.
              </p>
            </div>

            {/* Platform Switcher */}
            <div
              role="tablist"
              aria-label="Selecionar sistema operacional"
              className="inline-flex items-center p-1 rounded-xl bg-[#13141d] border border-white/10 self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={platformTab === 'windows'}
                onClick={() => setPlatformTab('windows')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformTab === 'windows'
                    ? 'bg-[#e5484d] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span>Windows</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={platformTab === 'android'}
                onClick={() => setPlatformTab('android')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformTab === 'android'
                    ? 'bg-[#e5484d] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Celular (Android)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={platformTab === 'unix'}
                onClick={() => setPlatformTab('unix')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformTab === 'unix'
                    ? 'bg-[#e5484d] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Laptop className="w-4 h-4" />
                <span>Linux & macOS</span>
              </button>
            </div>
          </div>

          {platformTab === 'windows' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#13141d] border border-white/12 p-7 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xs text-slate-400">
                    Windows 10 / 11 (64-bit) · Painel Completo · Janela Própria (sem abas)
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Instalador TnTxk Launcher (Área de Trabalho)
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Instala exatamente <strong className="text-white">este painel completo</strong> — com <strong className="text-white">Modrinth, CurseForge, capas, skins, amigos e biblioteca</strong> — em uma janela própria de aplicativo com o ícone <strong className="text-white">TNT</strong> na sua Área de Trabalho, já ligado ao executor Java invisível em segundo plano.
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
                    <span className="text-emerald-300 font-semibold">
                      Versão mais recente: v{activeVersion} ({latestRelease.releasedAt})
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>Arquivo: Instalar-TnTxk-Launcher-v{activeVersion}.bat</span>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={checkingUpdate}
                      onClick={() => void checkLatestVersion(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                      <span>{checkingUpdate ? 'Verificando...' : 'Verificar se há nova atualização'}</span>
                    </button>
                    {updateCheckStatus && (
                      <span className="text-xs text-emerald-300">{updateCheckStatus}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-stretch sm:items-start lg:items-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={updatingSite}
                    onClick={handleDownloadWindowsDesktop}
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-[#e5484d] hover:bg-[#dc3b40] disabled:opacity-70 text-white text-sm sm:text-base font-bold shadow-lg shadow-red-950/40 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {siteUpdateAvailable ? (
                      <RefreshCw className={`w-5 h-5 ${updatingSite ? 'animate-spin' : ''}`} />
                    ) : (
                      <Download className="w-5 h-5" />
                    )}
                    <span>
                      {siteUpdateAvailable
                        ? `Atualizar site para baixar v${activeVersion}`
                        : `Baixar TnTxk v${activeVersion}`}
                    </span>
                  </button>
                  <span className="text-[11px] text-slate-400">
                    {siteUpdateAvailable
                      ? 'Recarrega o site para garantir o instalador mais recente'
                      : 'Instala sozinho e cria atalho com ícone TNT'}
                  </span>
                </div>
              </div>

              {/* Classic / Old Edition Card */}
              <div className="rounded-2xl bg-[#13141d] border border-white/12 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl">
                  <div className="w-28 h-20 rounded-xl overflow-hidden border border-white/10 shrink-0 bg-sky-900">
                    <img
                      src="/src/assets/images/classic_launcher_bg_1797858639925.jpg"
                      alt="Prévia do TnTxk Launcher Clássico"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-400">
                      Edição Antiga (Clássica) · Visual Claro/Escuro · Lado a lado com o Novo
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">
                      TnTxk Launcher Clássico (v{activeVersion})
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Prefere o visual simples e tradicional? Baixe a edição <strong className="text-white">Clássica</strong> com tela de login Online/Offline, barra lateral de instalações, botão <strong className="text-white">JOGAR</strong> fixo e abas de Mods/Modpacks/Shaders. Cria um atalho próprio (<span className="font-mono text-slate-200">TnTxk Classico</span>) sem substituir o Novo.
                    </p>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Arquivo: Instalar-TnTxk-Classico-v{activeVersion}.bat
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={updatingSite}
                    onClick={handleDownloadWindowsClassic}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-70 text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Clássico v{activeVersion}</span>
                  </button>
                  {onEnterClassic && (
                    <button
                      type="button"
                      onClick={onEnterClassic}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b1d29] hover:bg-[#232636] border border-white/10 text-xs font-semibold text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir Clássico no navegador</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#13141d]/70 border border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvancedConnector((v) => !v)}
                  className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <span>Opcional: baixar conector para usar o launcher pela versão web</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showAdvancedConnector ? 'rotate-180' : ''}`}
                  />
                </button>
                {showAdvancedConnector && (
                  <div className="px-5 pb-4 pt-1 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-400 max-w-xl">
                      Use este arquivo apenas se preferir clicar em Jogar dentro do navegador em vez de usar o aplicativo da Área de Trabalho.
                    </p>
                    <button
                      type="button"
                      onClick={handleDownloadWindowsExecutor}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1b1d29] hover:bg-[#232636] border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Terminal className="w-3.5 h-3.5 text-red-400" />
                      <span>Baixar Conector Web (TnTxk-Executor.bat)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {platformTab === 'android' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Android · Pacote Real + Aplicativo com Logo TNT
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Pacote Minecraft Real (.mrpack)
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Gera e baixa o arquivo completo do Minecraft 1.21.4 Fabric com mods de otimização (Sodium, Lithium, FerriteCore) e configurações leves para importar direto no Zalith ou PojavLauncher sem digitar comandos.
                  </p>
                  {mrpackError && (
                    <p className="text-xs text-red-400">{mrpackError}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={mrpackLoading}
                    onClick={handleDownloadAndroidMrpack}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#e5484d] hover:bg-[#dc3b40] disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FolderArchive className="w-4 h-4" />
                    <span>{mrpackLoading ? 'Gerando .mrpack...' : 'Baixar Pacote Real (.mrpack)'}</span>
                  </button>

                  {!pwaInstalled && pwaInstallable && (
                    <button
                      type="button"
                      onClick={onTriggerPwaInstall}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1b1d29] hover:bg-[#232636] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <span>Instalar Ícone TNT</span>
                    </button>
                  )}

                  {!pwaInstalled && !pwaInstallable && isIOSDevice && (
                    <button
                      type="button"
                      onClick={onOpenIOSGuide}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1b1d29] hover:bg-[#232636] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <span>Como instalar no iPhone</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Motor Java Android · Sem precisar de Termux
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Launchers Android compatíveis (.apk)
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Como o navegador do celular não executa arquivos .jar diretamente, instale um destes launchers Java nativos no Android e abra o pacote .mrpack baixado ao lado.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="https://github.com/ZalithLauncher/ZalithLauncher/releases/latest"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1b1d29] hover:bg-[#232636] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Baixar Zalith Launcher</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                  <a
                    href="https://github.com/PojavLauncherTeam/PojavLauncher/releases/latest"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1b1d29] hover:bg-[#232636] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Baixar PojavLauncher</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {platformTab === 'unix' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Ubuntu · Debian · Arch · macOS · Inicializador Universal
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Script TnTxk para Linux e macOS (.sh)
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Verifica se o Java 17/21 está instalado no sistema, exibe o diagnóstico no terminal e abre o TnTxk Launcher diretamente no navegador padrão.
                  </p>
                  <div className="pt-1 text-xs text-slate-400 font-mono">
                    chmod +x TnTxk-Launcher.sh &amp;&amp; ./TnTxk-Launcher.sh
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadUnixScript}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#e5484d] hover:bg-[#dc3b40] text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar TnTxk-Launcher.sh</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Pacote de mods compatível (.mrpack)
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Pacote Fabric 1.21.4 Otimizado
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Baixe o modpack pronto com Sodium, Lithium e FerriteCore para importar diretamente no seu launcher Java favorito no Linux ou macOS.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={mrpackLoading}
                  onClick={handleDownloadAndroidMrpack}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1b1d29] hover:bg-[#232636] disabled:opacity-60 border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderArchive className="w-4 h-4 text-red-400" />
                  <span>{mrpackLoading ? 'Gerando .mrpack...' : 'Baixar Pacote (.mrpack)'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section: Live Release Notes / Novidades */}
        <section id="novidades" className="border-t border-white/10 bg-[#0b0c12]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold text-emerald-400 tracking-wide">
                  Atualização Automática · v{activeVersion} ({latestRelease.releasedAt})
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {latestRelease.title || `Novidades da versão v${activeVersion}`}
                </h2>
                <p className="text-sm sm:text-base text-slate-400">
                  {latestRelease.summary}
                </p>
              </div>
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={() => void checkLatestVersion(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#13141d] hover:bg-[#1b1d29] border border-white/15 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>{checkingUpdate ? 'Verificando...' : 'Checar nova versão'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl bg-[#13141d] border border-white/12 p-6 space-y-3">
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  O que mudou na v{activeVersion}
                </div>
                {latestRelease.highlights && latestRelease.highlights.length > 0 ? (
                  <ul className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
                    {latestRelease.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-400">
                    Baixe o instalador acima para usar sempre a versão mais recente do TnTxk Launcher.
                  </p>
                )}
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#13141d] border border-white/10 p-6 space-y-4">
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Histórico recente
                </div>
                {latestRelease.history && latestRelease.history.length > 0 ? (
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {latestRelease.history.slice(0, 4).map((entry) => (
                      <div key={entry.version} className="border-b border-white/8 last:border-b-0 pb-3 last:pb-0">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-white">v{entry.version}</span>
                          <span className="text-slate-400 tabular-nums">{entry.releasedAt}</span>
                        </div>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                          {entry.notes.slice(0, 2).map((n, ni) => (
                            <li key={ni}>• {n}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    As versões futuras aparecerão automaticamente aqui assim que forem publicadas.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Bento Features */}
        <section id="recursos" className="border-t border-white/10 bg-[#0c0d14]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold text-red-400 tracking-wide">
                02. Recursos do Launcher
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                Tudo o que você precisa no estilo direto do SKlauncher
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 rounded-2xl bg-[#13141d] border border-white/10 p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">01</span>
                  <Package className="w-5 h-5 text-red-400" />
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  Modrinth e CurseForge em uma única busca
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  Pesquise mods, modpacks, pacotes de recursos e shaders das duas maiores plataformas com capas reais, contagem de downloads, filtro por versão e instalação direta na instância selecionada.
                </p>
              </div>

              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">02</span>
                  <ShieldCheck className="w-5 h-5 text-red-400" />
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  Modo Offline e Microsoft
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Jogue com sua conta Microsoft ou crie perfis Offline com skin e capa personalizadas aplicadas automaticamente.
                </p>
              </div>

              <div className="rounded-2xl bg-[#13141d] border border-white/10 p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">03</span>
                  <Terminal className="w-5 h-5 text-red-400" />
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  Java 8, 17 e 21 automático
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  O launcher escolhe e baixa a versão correta do Java antes de abrir o Minecraft, evitando erros de inicialização.
                </p>
              </div>

              <div className="md:col-span-2 rounded-2xl bg-[#13141d] border border-white/10 p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">04</span>
                  <Monitor className="w-5 h-5 text-red-400" />
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  Compatível com instâncias do SKlauncher e leve em PCs fracos
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  Se você já tiver mundos e perfis na pasta .minecraft, o TnTxk detecta tudo automaticamente. O modo econômico reduz o uso de memória RAM e fecha processos extras para manter o FPS estável.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 03: Step-by-step Setup */}
        <section id="instalacao" className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-red-400 tracking-wide">
                  03. Passo a Passo
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Como instalar em menos de 1 minuto
                </h2>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-[#13141d] border border-white/10 self-start">
                {(
                  [
                    { id: 'windows', label: 'Windows' },
                    { id: 'android', label: 'Android' },
                    { id: 'unix', label: 'Linux e macOS' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setInstallGuideTab(item.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      installGuideTab === item.id
                        ? 'bg-white text-[#090a0f]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {installGuideTab === 'windows' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    step: '01',
                    title: `Baixe o Instalar-TnTxk-Launcher-v${activeVersion}.bat`,
                    desc: 'Clique no botão vermelho acima para salvar o instalador do aplicativo Windows.',
                  },
                  {
                    step: '02',
                    title: 'Abra o instalador uma única vez',
                    desc: 'Se o Windows SmartScreen avisar, clique em Mais informações e Executar assim mesmo. Ele cria o ícone TNT na sua Área de Trabalho.',
                  },
                  {
                    step: '03',
                    title: 'Abra pela Área de Trabalho e jogue',
                    desc: 'Não precisa mais de navegador: clique no ícone TNT, escolha a versão e o app baixa o Java e o Minecraft sozinho.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl bg-[#13141d] border border-white/10 p-6 space-y-2.5"
                  >
                    <div className="text-xs font-mono font-bold text-red-400 tabular-nums">{s.step}</div>
                    <h3 className="font-display text-base font-bold text-white">{s.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {installGuideTab === 'android' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    step: '01',
                    title: 'Instale o Zalith ou PojavLauncher',
                    desc: 'Use os links de download na aba Celular acima para instalar o app Android.',
                  },
                  {
                    step: '02',
                    title: 'Baixe seu pacote .mrpack no TnTxk',
                    desc: 'Gere o pacote com sua versão e mods favoritos direto aqui no site.',
                  },
                  {
                    step: '03',
                    title: 'Importe o .mrpack e jogue',
                    desc: 'Dentro do Zalith ou PojavLauncher, toque em Importar Modpack e escolha o arquivo baixado.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl bg-[#13141d] border border-white/10 p-6 space-y-2.5"
                  >
                    <div className="text-xs font-mono font-bold text-red-400 tabular-nums">{s.step}</div>
                    <h3 className="font-display text-base font-bold text-white">{s.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {installGuideTab === 'unix' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    step: '01',
                    title: 'Baixe o TnTxk-Launcher.sh',
                    desc: 'Salve o script universal na sua pasta Downloads ou Home.',
                  },
                  {
                    step: '02',
                    title: 'Dê permissão de execução',
                    desc: 'Rode chmod +x TnTxk-Launcher.sh no terminal.',
                  },
                  {
                    step: '03',
                    title: 'Execute o script',
                    desc: 'Inicie com ./TnTxk-Launcher.sh para checar o Java e abrir o launcher.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl bg-[#13141d] border border-white/10 p-6 space-y-2.5"
                  >
                    <div className="text-xs font-mono font-bold text-red-400 tabular-nums">{s.step}</div>
                    <h3 className="font-display text-base font-bold text-white">{s.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 04: FAQ + Share Box */}
        <section id="duvidas" className="border-t border-white/10 bg-[#0c0d14]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-semibold text-red-400 tracking-wide">
                04. Perguntas Frequentes
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                Dúvidas comuns antes de baixar
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Compartilhe o link direto desta página com seus amigos para todo mundo baixar o mesmo launcher e jogar junto.
              </p>

              <div className="p-4 rounded-xl bg-[#13141d] border border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  Link direto do seu site de download
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Link direto do site de download"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#090a0f] border border-white/10 text-xs font-mono text-slate-200 select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#e5484d] hover:bg-[#dc3b40] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedShareLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedShareLink ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/10 rounded-2xl bg-[#13141d] border border-white/10 overflow-hidden self-start">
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
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#090a0f]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <TnTxkLogo size={32} roundedClass="rounded-lg" />
            <div>
              <div className="text-sm font-bold text-white">TnTxk Launcher</div>
              <div className="text-xs text-slate-400">
                Criado por luigifgiko · Não é um produto oficial do Minecraft. Não associado à Mojang ou Microsoft.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-400">
            <a href="#baixar" className="hover:text-white transition-colors whitespace-nowrap">
              Baixar
            </a>
            <a href="#novidades" className="hover:text-white transition-colors whitespace-nowrap">
              Novidades
            </a>
            <a href="#recursos" className="hover:text-white transition-colors whitespace-nowrap">
              Recursos
            </a>
            <a href="#instalacao" className="hover:text-white transition-colors whitespace-nowrap">
              Instalação
            </a>
            <a href="#duvidas" className="hover:text-white transition-colors whitespace-nowrap">
              Dúvidas
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
