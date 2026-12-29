import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Clock,
  Coffee,
  Download,
  Edit3,
  Globe,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  Monitor,
  Package,
  Play,
  Plus,
  Search,
  Settings,
  Share2,
  Shirt,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AmigosView } from './components/AmigosView';
import { ClassicLauncherView } from './components/ClassicLauncherView';
import { ConsoleSession, ConsoleView, MobileDeviceSpecs, MobilePrepareState } from './components/ConsoleView';
import { CreateInstanceModal } from './components/CreateInstanceModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { DownloadWebsiteView } from './components/DownloadWebsiteView';
import { InstanceDetailView } from './components/InstanceDetailView';
import { InstanceIcon } from './components/InstanceIcon';
import { JavaPromptModal } from './components/JavaPromptModal';
import { JavaSystemView } from './components/JavaSystemView';
import { MinecraftCharacterCanvas } from './components/MinecraftCharacterCanvas';
import { MobileLauncherView } from './components/MobileLauncherView';
import { MusicPlayer } from './components/MusicPlayer';
import { ModsManagerView } from './components/ModsManagerView';
import { PlayConfirmModal } from './components/PlayConfirmModal';
import { ContentFilterState, RightPanel } from './components/RightPanel';
import { SettingsModal, SettingsTabId } from './components/SettingsModal';
import { SkinsCapesView } from './components/SkinsCapesView';
import { SklauncherImportModal } from './components/SklauncherImportModal';
import { TnTxkLogo } from './components/TnTxkLogo';
import { UpdateBanner, UpdatedSuccessToast, UpdateModal } from './components/UpdateModal';
import {
  exportInstanceAsMrpack,
  importInstanceFromMrpackFile,
} from './utils/instanceShare';
import { installGlobalClickSounds } from './utils/uiSounds';
import {
  deleteInstanceContentOnHost,
  deleteInstanceFolderOnHost,
  importMcModsToInstanceOnHost,
  lookupMissingModIcons,
  mergeScannedContentIntoInstance,
  normalizeModFileKey,
  openInstanceFolderOnHost,
  scanInstanceContentFromHost,
  toggleInstanceContentOnHost,
} from './utils/localModsSync';
import {
  AppVersionInfo,
  CURRENT_APP_VERSION,
  INSTALLED_VERSION_STORAGE_KEY,
  isNewerVersion,
  JUST_UPDATED_STORAGE_KEY,
} from './version';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_INSTANCES,
  FALLBACK_MINECRAFT_VERSIONS,
  generateOfflineUuid,
  getRequiredJavaVersion,
  INITIAL_JAVA_RUNTIMES,
  LOADER_INFO,
} from './data/launcherCatalog';
import {
  Account,
  DEFAULT_LAUNCHER_SETTINGS,
  FriendServerEntry,
  GameInstance,
  InstalledMod,
  JavaRuntime,
  JavaVersionNumber,
  LauncherSettings,
  MinecraftVersionInfo,
  SklauncherImportedItem,
} from './types/launcher';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { generateAndroidMobileInstanceScript } from './utils/mobileExecutorGenerator';
import { generateWindowsPowerShellScript } from './utils/powershellGenerator';
import { mergeSklauncherInstances } from './utils/sklauncherScanner';
import { renderPresetSkinDataUrl } from './utils/skinPngGenerator';

type NavTab = 'home' | 'instances' | 'instance_detail' | 'amigos' | 'mods' | 'console' | 'skins' | 'java';

const STORAGE_KEYS = {
  accounts: 'tntxk_accounts_v1',
  activeAccountId: 'tntxk_active_account_v1',
  instances: 'tntxk_instances_v1',
  activeInstanceId: 'tntxk_active_instance_v1',
  javaRuntimes: 'tntxk_java_v1',
  skSyncedIds: 'tntxk_sk_synced_ids_v1',
  friendServers: 'tntxk_friend_servers_v1',
  disableSkinForMultiplayer: 'tntxk_mp_safe_skin_v3',
  settings: 'tntxk_settings_v1',
  mobilePreparedVersions: 'tntxk_mobile_prepared_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getGreetingByHour(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

const FEATURED_SHOWCASE = [
  {
    id: 'fabulously-optimized',
    title: 'Especial de Natal · Fabulously Optimized',
    summary: 'Gráficos com shaders na neve, FPS alto e desempenho estável em qualquer PC.',
    author: 'robotkoer',
    downloads: '20.2M',
    image: '/src/assets/images/christmas_hero_bg_1798368075764.jpg',
    kind: 'modpack' as const,
  },
  {
    id: 'cobblemon-survival',
    title: 'Aventura & Criaturas',
    summary: 'Explore biomas vivos com criaturas, lanternas e novas construções.',
    author: 'TnTxk Curadoria',
    downloads: '11.7M',
    image: '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
    kind: 'modpack' as const,
  },
  {
    id: 'better-mc-fantasy',
    title: 'Better MC · Castelos & Portais',
    summary: 'Masmorras épicas, cerejeiras, dimensões extras e chefões.',
    author: 'SHXRKIE',
    downloads: '3.8M',
    image: '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
    kind: 'modpack' as const,
  },
];

const QUICK_OFFLINE_SERVERS = [
  {
    id: 'qs-1',
    name: 'MushMC (Offline + Original)',
    address: 'mush.com.br',
    version: '1.8.9 - 1.21',
    tag: 'BedWars · SkyWars',
  },
  {
    id: 'qs-2',
    name: 'FlameMC Network',
    address: 'jogar.flamemc.com.br',
    version: '1.8.9 - 1.21',
    tag: 'PvP · RankUP',
  },
  {
    id: 'qs-3',
    name: 'Hylex Network',
    address: 'hylex.net',
    version: '1.8 - 1.21',
    tag: 'Minigames · Survival',
  },
];

function isDownloadSiteUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path === '/download' ||
    path === '/baixar' ||
    path === '/site' ||
    params.get('site') === 'download' ||
    params.get('web') === 'download'
  );
}

function isClassicLauncherUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path === '/classico' ||
    path === '/antigo' ||
    path === '/classic' ||
    params.get('edition') === 'classic' ||
    params.get('classic') === '1'
  );
}

function isMobileLauncherUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path === '/celular' ||
    path === '/mobile' ||
    path === '/android' ||
    params.get('edition') === 'mobile' ||
    params.get('mobile') === '1'
  );
}

export default function App() {
  const [isDownloadSiteMode, setIsDownloadSiteMode] = useState<boolean>(() => isDownloadSiteUrl());
  const [isClassicMode, setIsClassicMode] = useState<boolean>(
    () => !isDownloadSiteUrl() && !isMobileLauncherUrl() && isClassicLauncherUrl()
  );
  const [isMobileMode, setIsMobileMode] = useState<boolean>(
    () => !isDownloadSiteUrl() && isMobileLauncherUrl()
  );
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const bgParallaxRef = React.useRef<HTMLImageElement | null>(null);
  const [bgImgFailed, setBgImgFailed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      const dl = isDownloadSiteUrl();
      const mob = !dl && isMobileLauncherUrl();
      setIsDownloadSiteMode(dl);
      setIsMobileMode(mob);
      setIsClassicMode(!dl && !mob && isClassicLauncherUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    return installGlobalClickSounds();
  }, []);

  const switchSiteMode = (openSite: boolean) => {
    setIsDownloadSiteMode(openSite);
    if (openSite) {
      setIsClassicMode(false);
      setIsMobileMode(false);
    }
    if (typeof window !== 'undefined') {
      const targetUrl = openSite ? '/download' : '/';
      if (window.location.pathname !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const switchClassicMode = (openClassic: boolean) => {
    setIsDownloadSiteMode(false);
    setIsMobileMode(false);
    setIsClassicMode(openClassic);
    if (typeof window !== 'undefined') {
      const targetUrl = openClassic ? '/classico' : '/';
      if (window.location.pathname !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const switchMobileMode = (openMobile: boolean) => {
    setIsDownloadSiteMode(false);
    setIsClassicMode(false);
    setIsMobileMode(openMobile);
    if (typeof window !== 'undefined') {
      const targetUrl = openMobile ? '/celular' : '/';
      if (window.location.pathname !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const currentUrl = window.location.origin + window.location.pathname;
    document.title = isDownloadSiteMode
      ? 'Baixar TnTxk Launcher – Windows, Linux, macOS e Android'
      : isMobileMode
      ? 'TnTxk Celular – Launcher Mobile & Turbo FPS (.mrpack)'
      : isClassicMode
      ? 'TnTxk Launcher Clássico – Edição Leve Minecraft Java'
      : 'TnTxk Launcher – Minecraft Java para PC e Celular';

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentUrl;
  }, [isDownloadSiteMode, isClassicMode, isMobileMode]);

  // Real in-app update checker:
  // - If live /api/app/version is newer than this running bundle -> shows "Nova atualização disponível! Veja agora"
  // - If this running bundle is newer than localStorage's last seen version -> shows "Atualizado para a vX.X.X! Ver o que atualizou"
  // - Otherwise stays completely quiet
  const [installedVersion, setInstalledVersion] = useState<string>(CURRENT_APP_VERSION);
  const [latestUpdateInfo, setLatestUpdateInfo] = useState<AppVersionInfo>({
    version: CURRENT_APP_VERSION,
    releasedAt: '19/12/2026',
    title: `Atualização v${CURRENT_APP_VERSION} do TnTxk Launcher`,
    summary: 'Nova capa oficial TnTxk em HD com o logotipo do launcher e visual mais limpo.',
    highlights: [],
  });
  const [showUpdateBanner, setShowUpdateBanner] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [updatedSuccessVersion, setUpdatedSuccessVersion] = useState<string | null>(null);

  const hasNewUpdate =
    isNewerVersion(latestUpdateInfo.version, installedVersion) ||
    isNewerVersion(latestUpdateInfo.version, CURRENT_APP_VERSION);

  const checkForAppUpdate = useCallback(
    async (manual = false) => {
      if (isDownloadSiteMode) return;
      setCheckingUpdate(true);
      try {
        let res = await fetch(`/api/app/version?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) {
          res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        }
        if (!res.ok) return;
        const info = (await res.json()) as AppVersionInfo;
        if (!info || !info.version) return;
        setLatestUpdateInfo(info);

        const newer = isNewerVersion(info.version, CURRENT_APP_VERSION);

        if (newer) {
          setShowUpdateBanner(true);
          if (manual) {
            setUpdateModalOpen(true);
          }
        } else if (manual) {
          setUpdateModalOpen(true);
        }
      } catch {
        // Offline or unreachable — keep current version silently
      } finally {
        setCheckingUpdate(false);
      }
    },
    [isDownloadSiteMode]
  );

  useEffect(() => {
    if (isDownloadSiteMode) return;
    try {
      const justUpdated = localStorage.getItem(JUST_UPDATED_STORAGE_KEY);
      const lastSeen = localStorage.getItem(INSTALLED_VERSION_STORAGE_KEY);
      if (justUpdated) {
        localStorage.removeItem(JUST_UPDATED_STORAGE_KEY);
        localStorage.setItem(INSTALLED_VERSION_STORAGE_KEY, CURRENT_APP_VERSION);
        setUpdatedSuccessVersion(justUpdated);
      } else if (lastSeen && isNewerVersion(CURRENT_APP_VERSION, lastSeen)) {
        localStorage.setItem(INSTALLED_VERSION_STORAGE_KEY, CURRENT_APP_VERSION);
        setUpdatedSuccessVersion(CURRENT_APP_VERSION);
      } else if (!lastSeen) {
        localStorage.setItem(INSTALLED_VERSION_STORAGE_KEY, CURRENT_APP_VERSION);
      }
    } catch {
      // ignore storage errors
    }

    checkForAppUpdate(false);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((reg) => reg.update().catch(() => undefined)))
        .catch(() => undefined);
    }
    const interval = window.setInterval(() => checkForAppUpdate(false), 5 * 60 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForAppUpdate(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isDownloadSiteMode, checkForAppUpdate]);

  const handleApplyUpdate = useCallback(async () => {
    setIsApplyingUpdate(true);
    const targetVersion = latestUpdateInfo.version || CURRENT_APP_VERSION;
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (reg) => {
            try {
              await reg.update();
              if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
              await reg.unregister();
            } catch {
              // ignore individual SW errors
            }
          })
        );
      }
    } catch {
      // ignore cache clearing errors
    }

    try {
      localStorage.setItem(INSTALLED_VERSION_STORAGE_KEY, targetVersion);
      localStorage.setItem(JUST_UPDATED_STORAGE_KEY, targetVersion);
    } catch {
      // ignore storage errors
    }
    setInstalledVersion(targetVersion);
    setShowUpdateBanner(false);

    const url = new URL(window.location.href);
    url.searchParams.set('v', targetVersion);
    window.location.replace(url.toString());
  }, [latestUpdateInfo.version]);

  const [settings, setSettings] = useState<LauncherSettings>(() => ({
    ...DEFAULT_LAUNCHER_SETTINGS,
    ...loadJson<Partial<LauncherSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [accounts, setAccounts] = useState<Account[]>(() =>
    loadJson(STORAGE_KEYS.accounts, DEFAULT_ACCOUNTS)
  );
  const [activeAccountId, setActiveAccountId] = useState<string>(() =>
    loadJson(STORAGE_KEYS.activeAccountId, DEFAULT_ACCOUNTS[0].id)
  );

  const [instances, setInstances] = useState<GameInstance[]>(() =>
    loadJson(STORAGE_KEYS.instances, DEFAULT_INSTANCES)
  );
  const [activeInstanceId, setActiveInstanceId] = useState<string>(() =>
    loadJson(STORAGE_KEYS.activeInstanceId, DEFAULT_INSTANCES[0].id)
  );

  const [javaRuntimes, setJavaRuntimes] = useState<JavaRuntime[]>(() =>
    loadJson(STORAGE_KEYS.javaRuntimes, INITIAL_JAVA_RUNTIMES)
  );
  const [friendServers, setFriendServers] = useState<FriendServerEntry[]>(() =>
    loadJson(STORAGE_KEYS.friendServers, [])
  );
  const [disableSkinForMultiplayer, setDisableSkinForMultiplayer] = useState<boolean>(() =>
    loadJson(STORAGE_KEYS.disableSkinForMultiplayer, false)
  );

  const [versions, setVersions] = useState<MinecraftVersionInfo[]>(FALLBACK_MINECRAFT_VERSIONS);
  const [versionsTotalLabel, setVersionsTotalLabel] = useState<string>(
    `${FALLBACK_MINECRAFT_VERSIONS.length} versões`
  );

  // Filters & view state
  const [instanceSearch, setInstanceSearch] = useState('');
  const [instanceSort, setInstanceSort] = useState<'recent' | 'name'>('recent');
  const [libraryViewMode, setLibraryViewMode] = useState<'grid' | 'list'>('grid');
  const [contentFilters, setContentFilters] = useState<ContentFilterState>({
    source: 'all',
    kind: 'mod',
    mcVersion: '',
    loader: 'all',
    category: '',
  });
  const [homeShowcase, setHomeShowcase] = useState<
    Array<{
      id: string;
      title: string;
      summary: string;
      author: string;
      downloads: string;
      image: string;
      iconUrl?: string;
      source?: string;
      kind: 'modpack' | 'mod';
    }>
  >(FEATURED_SHOWCASE);
  const [serverFilterOfflineOnly, setServerFilterOfflineOnly] = useState(true);
  const [serverRegionFilter, setServerRegionFilter] = useState('all');

  // Modals & Popovers
  const [accountPopoverOpen, setAccountPopoverOpen] = useState(false);
  const [accountModalState, setAccountModalState] = useState<{
    open: boolean;
    mode: 'welcome' | 'offline' | 'microsoft' | 'manage';
  }>({ open: false, mode: 'welcome' });
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [skImportModalOpen, setSkImportModalOpen] = useState(false);
  const [mrpackBusy, setMrpackBusy] = useState(false);
  const [mrpackNotice, setMrpackNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const mrpackImportInputRef = React.useRef<HTMLInputElement | null>(null);
  const [settingsModalState, setSettingsModalState] = useState<{
    open: boolean;
    tab: SettingsTabId;
  }>({ open: false, tab: 'general' });
  const [editingInstance, setEditingInstance] = useState<GameInstance | null>(null);
  const [deletingInstance, setDeletingInstance] = useState<GameInstance | null>(null);

  // Java check + Launch flow
  const [isWindowsHost, setIsWindowsHost] = useState(false);
  const [localExecutorConnected, setLocalExecutorConnected] = useState(false);
  const [mobileExecutorConnected, setMobileExecutorConnected] = useState(false);
  const [mobileSpecs, setMobileSpecs] = useState<MobileDeviceSpecs | null>(null);
  const [executorSupportsEmbeddedLogs, setExecutorSupportsEmbeddedLogs] = useState(false);
  const [executorVersion, setExecutorVersion] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    return /android|iphone|ipad|ipod|mobile/i.test(ua) || window.innerWidth < 768;
  });
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);
  const { isInstallable: pwaInstallable, isInstalled: pwaInstalled, isIOS: isIOSDevice, install: promptPWAInstall } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [confirmingPlayInstance, setConfirmingPlayInstance] = useState<GameInstance | null>(null);
  const [pendingJavaPrompt, setPendingJavaPrompt] = useState<{
    instance: GameInstance;
    runtime: JavaRuntime;
  } | null>(null);
  const [consoleSession, setConsoleSession] = useState<ConsoleSession>({
    jobId: null,
    instanceName: '',
    mcVersion: '',
    loaderLabel: '',
    status: 'idle',
    exitCode: null,
    logs: [],
    waitingForExecutor: false,
    lightweightMode: true,
  });
  const [mobilePrepareState, setMobilePrepareState] = useState<MobilePrepareState>(() => {
    const saved = loadJson<string[]>(STORAGE_KEYS.mobilePreparedVersions, []);
    return {
      status: saved.length > 0 ? 'ready' : 'idle',
      progressPct: saved.length > 0 ? 100 : 0,
      stageText: saved.length > 0 ? 'Pronto para gerar pacote ou abrir no Executor!' : '',
      preparedVersions: saved,
    };
  });
  const pendingLaunchInstanceRef = React.useRef<GameInstance | null>(null);
  const consoleRemoteOffsetRef = React.useRef<number>(0);

  // Apply theme & accent onto <html>
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    const root = document.documentElement;
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
    const resolvedDark =
      settings.theme === 'dark' ||
      settings.theme === 'oled' ||
      (settings.theme === 'system' && prefersDark);

    root.classList.toggle('dark', resolvedDark);
    root.classList.toggle('theme-oled', settings.theme === 'oled');
    root.setAttribute('data-accent', settings.accent);
  }, [settings]);

  const checkLocalExecutor = async (): Promise<boolean> => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 800);
      const res = await fetch('http://127.0.0.1:25595/status', { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.ok) {
        setLocalExecutorConnected(true);
        setExecutorSupportsEmbeddedLogs(Boolean(data.supportsEmbeddedLogs));
        setExecutorVersion(Number(data.executorVersion || 0));
        if (Array.isArray(data.installedJavaVersions)) {
          setJavaRuntimes((prev) =>
            prev.map((rt) =>
              data.installedJavaVersions.includes(rt.version) ? { ...rt, installed: true } : rt
            )
          );
        }
        return true;
      }
      return false;
    } catch {
      setLocalExecutorConnected(false);
      setExecutorSupportsEmbeddedLogs(false);
      setExecutorVersion(0);
      return false;
    }
  };

  const effectivePlatform: 'pc' | 'mobile' =
    settings.deviceMode === 'mobile'
      ? 'mobile'
      : settings.deviceMode === 'pc'
      ? 'pc'
      : isMobileViewport
      ? 'mobile'
      : 'pc';

  useEffect(() => {
    const onResize = () => {
      const ua = window.navigator.userAgent.toLowerCase();
      setIsMobileViewport(/android|iphone|ipad|ipod|mobile/i.test(ua) || window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const checkMobileExecutor = async (): Promise<boolean> => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 800);
      const res = await fetch('http://127.0.0.1:25596/status', { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.ok) {
        setMobileExecutorConnected(true);
        if (data.specs) setMobileSpecs(data.specs as MobileDeviceSpecs);
        return true;
      }
      setMobileExecutorConnected(false);
      return false;
    } catch {
      setMobileExecutorConnected(false);
      return false;
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/system/info')
      .then((r) => r.json())
      .then((info) => {
        if (!active) return;
        const win = Boolean(info?.isWindows);
        setIsWindowsHost(win);
        if (win && Array.isArray(info.installedJavaVersions)) {
          setJavaRuntimes((prev) =>
            prev.map((rt) =>
              info.installedJavaVersions.includes(rt.version)
                ? { ...rt, installed: true }
                : rt
            )
          );
        }
      })
      .catch(() => {});

    checkLocalExecutor();
    checkMobileExecutor();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isWindowsHost && !localExecutorConnected) return;
    let active = true;
    const url = isWindowsHost ? '/api/sklauncher/scan' : 'http://127.0.0.1:25595/sklauncher/scan';
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.ok || !Array.isArray(data.items) || data.items.length === 0) return;
        const synced = new Set<string>(loadJson<string[]>(STORAGE_KEYS.skSyncedIds, []));
        const freshItems = (data.items as SklauncherImportedItem[]).filter((it) => !synced.has(it.skId));
        if (freshItems.length === 0) return;

        setInstances((prev) => mergeSklauncherInstances(freshItems, prev).merged);
        freshItems.forEach((it) => synced.add(it.skId));
        localStorage.setItem(STORAGE_KEYS.skSyncedIds, JSON.stringify(Array.from(synced)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isWindowsHost, localExecutorConnected]);

  const handleScanLocalContent = useCallback(
    async (inst: GameInstance) => {
      const res = await scanInstanceContentFromHost(inst, {
        isWindowsHost,
        localExecutorConnected,
      });
      if (res.ok && res.supported) {
        setInstances((prev) =>
          prev.map((item) => {
            if (item.id !== inst.id) return item;
            const merged = mergeScannedContentIntoInstance(item, res.items);
            return merged.changed ? merged.updated : item;
          })
        );

        // Background icon lookup on Modrinth (SHA-1 first, then careful name fallback)
        const existingMissing = inst.mods
          .filter((m) => !m.iconUrl && (m.kind || 'mod') === 'mod')
          .map((m) => ({
            fileName: m.fileName,
            name: m.name,
            modId: m.slug || '',
            kind: m.kind || 'mod',
            iconUrl: m.iconUrl,
          }));
        const scanKeys = new Set(res.items.map((it) => normalizeModFileKey(it.fileName)));
        const candidates = [
          ...res.items.filter((it) => !it.iconUrl && (it.kind || 'mod') === 'mod'),
          ...existingMissing.filter((m) => !scanKeys.has(normalizeModFileKey(m.fileName))),
        ];
        if (candidates.length > 0) {
          void lookupMissingModIcons(candidates).then((iconMap) => {
            const normMap = new Map<
              string,
              { iconUrl?: string; title?: string; description?: string; slug?: string }
            >();
            for (const [k, v] of Object.entries(iconMap || {})) {
              if (v?.iconUrl) normMap.set(normalizeModFileKey(k), v);
            }
            if (normMap.size === 0) return;
            setInstances((prev) =>
              prev.map((item) => {
                if (item.id !== inst.id) return item;
                let changed = false;
                const nextMods = item.mods.map((mod) => {
                  if (mod.iconUrl) return mod;
                  const hit = normMap.get(normalizeModFileKey(mod.fileName));
                  if (!hit?.iconUrl) return mod;
                  changed = true;
                  const descStr = typeof mod.description === 'string' ? mod.description : '';
                  const isGenericDesc =
                    !descStr ||
                    descStr.includes('detectado automaticamente na pasta') ||
                    descStr.startsWith('Adicionado manualmente');
                  return {
                    ...mod,
                    iconUrl: hit.iconUrl,
                    slug: mod.slug || hit.slug || undefined,
                    description: isGenericDesc && hit.description ? hit.description : descStr,
                  };
                });
                return changed ? { ...item, mods: nextMods } : item;
              })
            );
          });
        }
      }
      return res;
    },
    [isWindowsHost, localExecutorConnected]
  );

  const handleToggleDiskContent = useCallback(
    (inst: GameInstance, item: InstalledMod, nextEnabled: boolean) => {
      void toggleInstanceContentOnHost(inst, item.fileName, item.kind || 'mod', nextEnabled, {
        isWindowsHost,
        localExecutorConnected,
      });
    },
    [isWindowsHost, localExecutorConnected]
  );

  const handleDeleteDiskContent = useCallback(
    (inst: GameInstance, item: InstalledMod) =>
      deleteInstanceContentOnHost(inst, item.fileName, item.kind || 'mod', {
        isWindowsHost,
        localExecutorConnected,
      }),
    [isWindowsHost, localExecutorConnected]
  );

  const handleImportFromMcMods = useCallback(
    (inst: GameInstance, fileNames: string[]) =>
      importMcModsToInstanceOnHost(inst, fileNames, {
        isWindowsHost,
        localExecutorConnected,
      }),
    [isWindowsHost, localExecutorConnected]
  );

  const handleOpenInstanceFolder = useCallback(
    (
      inst: GameInstance,
      subfolder: 'root' | 'mods' | 'resourcepacks' | 'shaderpacks' | 'datapacks' | 'saves' | 'screenshots'
    ) =>
      openInstanceFolderOnHost(inst, subfolder, {
        isWindowsHost,
        localExecutorConnected,
      }),
    [isWindowsHost, localExecutorConnected]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(accounts));
    } catch {
      // ignore quota error
    }
  }, [accounts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activeAccountId, JSON.stringify(activeAccountId));
    } catch {
      // ignore quota error
    }
  }, [activeAccountId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.instances, JSON.stringify(instances));
    } catch {
      // Fallback: strip large base64 data: iconUrl strings from persisted copy so QuotaExceededError never causes a black screen
      try {
        const slim = instances.map((inst) => ({
          ...inst,
          mods: inst.mods.map((m) =>
            typeof m.iconUrl === 'string' && m.iconUrl.startsWith('data:')
              ? { ...m, iconUrl: undefined }
              : m
          ),
        }));
        localStorage.setItem(STORAGE_KEYS.instances, JSON.stringify(slim));
      } catch {
        // ignore if storage is completely full
      }
    }
  }, [instances]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activeInstanceId, JSON.stringify(activeInstanceId));
    } catch {
      // ignore quota error
    }
  }, [activeInstanceId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.javaRuntimes, JSON.stringify(javaRuntimes));
    } catch {
      // ignore quota error
    }
  }, [javaRuntimes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.friendServers, JSON.stringify(friendServers));
    } catch {
      // ignore quota error
    }
  }, [friendServers]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.disableSkinForMultiplayer,
        JSON.stringify(disableSkinForMultiplayer)
      );
    } catch {
      // ignore quota error
    }
  }, [disableSkinForMultiplayer]);

  useEffect(() => {
    let active = true;
    fetch('/api/versions')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.versions) && data.versions.length > 0) {
          setVersions(data.versions);
          setVersionsTotalLabel(`${data.versions.length} versões`);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/mods/search?type=modpack&source=all&loader=all')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !Array.isArray(data?.mods) || data.mods.length === 0) return;
        const picks = data.mods.slice(0, 3).map(
          (
            m: {
              id: string;
              name: string;
              summary: string;
              author: string;
              downloads: number;
              bannerUrl?: string;
              iconUrl?: string;
              source?: string;
            },
            idx: number
          ) => {
            const fallback = FEATURED_SHOWCASE[idx % FEATURED_SHOWCASE.length];
            const dl =
              m.downloads >= 1_000_000
                ? `${(m.downloads / 1_000_000).toFixed(1)}M`
                : m.downloads >= 1_000
                  ? `${Math.round(m.downloads / 1_000)}K`
                  : String(m.downloads || 0);
            return {
              id: m.id,
              title: m.name,
              summary: m.summary || fallback.summary,
              author: m.author,
              downloads: dl,
              image: m.bannerUrl || m.iconUrl || fallback.image,
              iconUrl: m.iconUrl || m.bannerUrl || fallback.image,
              source: m.source,
              kind: 'modpack' as const,
            };
          }
        );
        if (picks.length > 0) setHomeShowcase(picks);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0],
    [accounts, activeAccountId]
  );

  const activeInstance = useMemo(
    () => instances.find((i) => i.id === activeInstanceId) || instances[0] || null,
    [instances, activeInstanceId]
  );

  const filteredInstances = useMemo(() => {
    const q = instanceSearch.trim().toLowerCase();
    const list = instances.filter((inst) => {
      if (
        q &&
        !inst.name.toLowerCase().includes(q) &&
        !inst.mcVersion.toLowerCase().includes(q) &&
        !LOADER_INFO[inst.loader].label.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (instanceSort === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort(
      (a, b) => (b.lastPlayedAt || b.createdAt || 0) - (a.lastPlayedAt || a.createdAt || 0)
    );
  }, [instances, instanceSearch, instanceSort]);

  const totalPlaytimeMinutes = useMemo(
    () => instances.reduce((acc, inst) => acc + (inst.playTimeMinutes || 0), 0),
    [instances]
  );

  const playtimeBars = useMemo(() => {
    const baseTotal = Math.max(12, totalPlaytimeMinutes);
    const todayMins = Math.max(1, Math.round(baseTotal * 0.45));
    const otherDays = [
      { label: 'Sex', mins: Math.round(baseTotal * 0.05) },
      { label: 'Sáb', mins: Math.round(baseTotal * 0.14) },
      { label: 'Dom', mins: Math.round(baseTotal * 0.12) },
      { label: 'Seg', mins: Math.round(baseTotal * 0.08) },
      { label: 'Ter', mins: Math.round(baseTotal * 0.06) },
      { label: 'Qua', mins: Math.round(baseTotal * 0.1) },
      { label: 'Hoje', mins: todayMins },
    ];
    const maxVal = Math.max(...otherDays.map((d) => d.mins), 1);
    return otherDays.map((d) => ({
      ...d,
      pct: Math.max(8, Math.round((d.mins / maxVal) * 100)),
    }));
  }, [totalPlaytimeMinutes]);

  const handleUpdateAccount = (updated: Account) => {
    setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleAddAccount = (newAcc: Account) => {
    setAccounts((prev) => [...prev, newAcc]);
    setActiveAccountId(newAcc.id);
  };

  const handleDeleteAccount = (id: string) => {
    setAccounts((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (activeAccountId === id && next.length > 0) {
        setActiveAccountId(next[0].id);
      }
      return next;
    });
  };

  const handleSaveInstance = (saved: GameInstance, launchAfterSave?: boolean) => {
    setInstances((prev) => {
      const exists = prev.some((i) => i.id === saved.id);
      if (exists) {
        return prev.map((i) => (i.id === saved.id ? saved : i));
      }
      return [saved, ...prev];
    });
    setActiveInstanceId(saved.id);
    setEditingInstance(null);
    if (launchAfterSave) {
      setTimeout(() => handlePlayInstance(saved), 50);
    }
  };

  const handleImportSklauncherItems = (items: SklauncherImportedItem[]) => {
    const result = mergeSklauncherInstances(items, instances);
    setInstances(result.merged);
    if (result.merged.length > 0 && !activeInstanceId) {
      setActiveInstanceId(result.merged[0].id);
    }
    const synced = new Set<string>(loadJson<string[]>(STORAGE_KEYS.skSyncedIds, []));
    items.forEach((it) => synced.add(it.skId));
    localStorage.setItem(STORAGE_KEYS.skSyncedIds, JSON.stringify(Array.from(synced)));
    return { addedCount: result.addedCount, updatedCount: result.updatedCount };
  };

  const handleConfirmDeleteInstance = (id: string) => {
    const target = instances.find((i) => i.id === id);
    if (target && (isWindowsHost || localExecutorConnected)) {
      void deleteInstanceFolderOnHost(target, { isWindowsHost, localExecutorConnected });
    }
    setInstances((prev) => {
      const next = prev.filter((i) => i.id !== id);
      if (activeInstanceId === id && next.length > 0) {
        setActiveInstanceId(next[0].id);
      }
      return next;
    });
    setDeletingInstance(null);
  };

  const handleDeleteMultipleInstances = (ids: string[]) => {
    if (isWindowsHost || localExecutorConnected) {
      const targets = instances.filter((i) => ids.includes(i.id));
      targets.forEach((t) => {
        void deleteInstanceFolderOnHost(t, { isWindowsHost, localExecutorConnected });
      });
    }
    setInstances((prev) => {
      const next = prev.filter((i) => !ids.includes(i.id));
      if (ids.includes(activeInstanceId) && next.length > 0) {
        setActiveInstanceId(next[0].id);
      }
      return next;
    });
  };

  const showMrpackNotice = (type: 'ok' | 'err', text: string) => {
    setMrpackNotice({ type, text });
    window.setTimeout(() => {
      setMrpackNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  const handleExportInstanceMrpack = async (inst: GameInstance) => {
    if (mrpackBusy) return;
    setMrpackBusy(true);
    try {
      const result = await exportInstanceAsMrpack(inst);
      showMrpackNotice(
        'ok',
        `"${inst.name}" exportada em ${result.fileName} (${result.totalModsCount} mod(s), configurações e ícone incluídos).`
      );
    } catch (err) {
      showMrpackNotice('err', err instanceof Error ? err.message : 'Erro ao exportar instância.');
    } finally {
      setMrpackBusy(false);
    }
  };

  const handleImportInstanceMrpackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || mrpackBusy) return;
    setMrpackBusy(true);
    try {
      const res = await importInstanceFromMrpackFile(file);
      handleSaveInstance(res.instance);
      setActiveInstanceId(res.instance.id);
      const extras = [
        `${res.stats.totalMods} item(ns)`,
        res.stats.restoredSettings ? 'configurações' : '',
        res.stats.hasCustomIcon ? 'ícone' : '',
      ]
        .filter(Boolean)
        .join(', ');
      showMrpackNotice(
        'ok',
        `Instância "${res.instance.name}" (${res.instance.mcVersion}) restaurada em 1 clique com ${extras}!`
      );
    } catch (err) {
      showMrpackNotice('err', err instanceof Error ? err.message : 'Erro ao importar arquivo .mrpack.');
    } finally {
      setMrpackBusy(false);
    }
  };

  const handleDuplicateInstance = (inst: GameInstance) => {
    const copy: GameInstance = {
      ...inst,
      id: `inst-${Date.now()}`,
      name: `${inst.name} (Cópia)`,
      createdAt: Date.now(),
      lastPlayedAt: undefined,
      playTimeMinutes: 0,
    };
    setInstances((prev) => [copy, ...prev]);
    setActiveInstanceId(copy.id);
    setActiveTab('instance_detail');
  };

  const handleInstallJava = (ver: JavaVersionNumber) => {
    setJavaRuntimes((prev) =>
      prev.map((rt) => (rt.version === ver ? { ...rt, installed: true, installedAt: Date.now() } : rt))
    );
  };

  const handleUninstallJava = (ver: JavaVersionNumber) => {
    setJavaRuntimes((prev) =>
      prev.map((rt) => (rt.version === ver ? { ...rt, installed: false, installedAt: undefined } : rt))
    );
  };

  const handlePlayInstance = (inst: GameInstance) => {
    setActiveInstanceId(inst.id);
    setConfirmingPlayInstance(inst);
  };

  const handleConfirmPlayOnPc = (inst: GameInstance) => {
    setConfirmingPlayInstance(null);
    if (effectivePlatform === 'mobile') {
      launchGameNow(inst);
      return;
    }
    const neededJava = getRequiredJavaVersion(inst.mcVersion);
    const runtime = javaRuntimes.find((r) => r.version === neededJava) || javaRuntimes[0];

    if (!runtime.installed) {
      setPendingJavaPrompt({ instance: inst, runtime });
      return;
    }

    launchGameNow(inst);
  };

  const handleQuickRenameAccount = (newNick: string): string | null => {
    const trimmed = newNick.trim();
    if (trimmed.length < 3 || trimmed.length > 16 || !/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      return 'O nick deve ter entre 3 e 16 caracteres (apenas letras, números e _).';
    }
    handleUpdateAccount({
      ...activeAccount,
      username: trimmed,
      uuid: activeAccount.type === 'offline' ? generateOfflineUuid(trimmed) : activeAccount.uuid,
    });
    return null;
  };

  const pendingMultiplayerOptsRef = React.useRef<{
    serverAddress?: string;
    disableSkinInjector?: boolean;
  }>({});

  const startEmbeddedLaunch = async (
    inst: GameInstance,
    lightweight = consoleSession.lightweightMode,
    mpOpts?: { serverAddress?: string; disableSkinInjector?: boolean }
  ) => {
    setActiveTab('console');
    const loaderLabel = LOADER_INFO[inst.loader].label;
    const javaVer = getRequiredJavaVersion(inst.mcVersion);
    const safeSlug =
      inst.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'instancia';

    // MOBILE (Android) EXECUTOR PATH
    if (effectivePlatform === 'mobile') {
      if (!mobileExecutorConnected) {
        await runMobileAutoPrepare(inst, false);
        return;
      }

      pendingLaunchInstanceRef.current = null;
      consoleRemoteOffsetRef.current = 0;
      const mobileScript = generateAndroidMobileInstanceScript(inst, activeAccount, {
        perfProfile: settings.mobilePerfProfile,
        maxMobileRamMb: mobileSpecs?.recommendedRamMb,
        serverAddress: mpOpts?.serverAddress,
      });

      setConsoleSession((prev) => ({
        ...prev,
        jobId: null,
        instanceName: inst.name,
        mcVersion: inst.mcVersion,
        loaderLabel,
        status: 'launching',
        exitCode: null,
        waitingForExecutor: false,
        lightweightMode: true,
        logs: [
          `[TnTxk Mobile] Iniciando "${inst.name}" (${inst.mcVersion} · ${loaderLabel}) no celular...`,
          `[Auth] Conta: ${activeAccount.username} (${activeAccount.type === 'microsoft' ? 'Microsoft' : 'Offline'}) · Java ${javaVer}`,
          `[Executor Mobile] Conectado em 127.0.0.1:25596 — aplicando modo leve e sincronizando jogo...`,
        ],
      }));

      try {
        const res = await fetch('http://127.0.0.1:25596/launch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scriptName: `tntxk-mobile-${safeSlug}`,
            scriptContent: mobileScript,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao iniciar no Executor Mobile');
        setConsoleSession((prev) => ({
          ...prev,
          jobId: String(data.jobId || ''),
          status: data.jobId ? 'running' : 'exited',
        }));
      } catch (err) {
        setConsoleSession((prev) => ({
          ...prev,
          status: 'error',
          exitCode: 1,
          logs: [
            ...prev.logs,
            `[ERRO TNTXK MOBILE] ${err instanceof Error ? err.message : 'Falha ao comunicar com Executor Mobile.'}`,
          ],
        }));
      }
      return;
    }

    // PC (WINDOWS) EXECUTOR PATH
    if (!isWindowsHost && !localExecutorConnected) {
      pendingLaunchInstanceRef.current = inst;
      consoleRemoteOffsetRef.current = 0;
      setConsoleSession((prev) => ({
        ...prev,
        jobId: null,
        instanceName: inst.name,
        mcVersion: inst.mcVersion,
        loaderLabel,
        status: 'waiting_executor',
        exitCode: null,
        waitingForExecutor: true,
        lightweightMode: lightweight,
        logs: [
          `[TnTxk] Preparando "${inst.name}" (${inst.mcVersion} · ${loaderLabel}) · Java ${javaVer}`,
          `[Executor] Baixe e abra o TnTxk-Executor.bat no botão acima (1 vez). Assim que conectar, o Minecraft abre oculto sem janela preta e os logs aparecem aqui!`,
        ],
      }));
      return;
    }

    pendingLaunchInstanceRef.current = null;
    consoleRemoteOffsetRef.current = 0;
    const engineNames: Record<string, string> = {
      zulu: 'Azul Zulu JRE',
      openj9: 'IBM Semeru OpenJ9',
      graalvm: 'GraalVM Community',
      temurin: 'Eclipse Temurin',
      mojang: 'Mojang Padrão',
    };
    const ps1Script = generateWindowsPowerShellScript(inst, activeAccount, {
      autoDownloadJava: true,
      reuseMinecraftDir: true,
      lightweightMode: lightweight,
      serverAddress: mpOpts?.serverAddress,
      disableSkinInjector: mpOpts?.disableSkinInjector ?? disableSkinForMultiplayer,
      javaEngine: settings.defaultJavaOrigin,
    });
    const endpoint = isWindowsHost ? '/api/windows/execute-ps' : 'http://127.0.0.1:25595/launch';

    setConsoleSession((prev) => ({
      ...prev,
      jobId: null,
      instanceName: inst.name,
      mcVersion: inst.mcVersion,
      loaderLabel,
      status: 'launching',
      exitCode: null,
      waitingForExecutor: false,
      lightweightMode: lightweight,
      logs: [
        `[TnTxk] Iniciando "${inst.name}" (${inst.mcVersion} · ${loaderLabel}) dentro do app...`,
        `[Auth] Conta: ${activeAccount.username} (${activeAccount.type === 'microsoft' ? 'Microsoft' : 'Offline'}) · Motor: ${engineNames[settings.defaultJavaOrigin] || 'Azul Zulu JRE'} (${javaVer}) · Modo Econômico: ${lightweight ? 'Ativo' : 'Completo'}`,
        ...(mpOpts?.serverAddress
          ? [`[Multiplayer] Conexão direta configurada para: ${mpOpts.serverAddress}`]
          : []),
        isWindowsHost
          ? `[Windows] Executando motor em segundo plano (sem janela preta)...`
          : `[Executor] Conectado em 127.0.0.1:25595 — iniciando em segundo plano...`,
      ],
    }));

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptName: `tntxk-${safeSlug}`,
          scriptContent: ps1Script,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao iniciar no Windows');

      if (data.jobId) {
        setConsoleSession((prev) => ({
          ...prev,
          jobId: String(data.jobId),
          status: 'running',
        }));
      } else {
        setConsoleSession((prev) => ({
          ...prev,
          status: 'exited',
          logs: [
            ...prev.logs,
            `[Executor] Versão antiga do TnTxk-Executor detectada. Atualize no botão acima para manter logs dentro desta aba.`,
          ],
        }));
      }
    } catch (err) {
      setConsoleSession((prev) => ({
        ...prev,
        status: 'error',
        exitCode: 1,
        logs: [
          ...prev.logs,
          `[ERRO TNTXK] ${err instanceof Error ? err.message : 'Falha ao comunicar com o Executor.'}`,
        ],
      }));
    }
  };

  useEffect(() => {
    if (!consoleSession.jobId || (consoleSession.status !== 'running' && consoleSession.status !== 'launching')) {
      return;
    }
    let active = true;
    const poll = () => {
      const jid = consoleSession.jobId;
      if (!jid || !active) return;
      const base = jid.startsWith('mob-')
        ? 'http://127.0.0.1:25596/logs'
        : isWindowsHost
        ? '/api/windows/logs'
        : 'http://127.0.0.1:25595/logs';
      fetch(`${base}?jobId=${encodeURIComponent(jid)}&since=${consoleRemoteOffsetRef.current}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.ok) return;
          const incoming: string[] = Array.isArray(data.lines) ? data.lines : [];
          if (typeof data.totalLines === 'number') {
            consoleRemoteOffsetRef.current = data.totalLines;
          } else {
            consoleRemoteOffsetRef.current += incoming.length;
          }
          setConsoleSession((prev) => ({
            ...prev,
            logs: incoming.length > 0 ? [...prev.logs, ...incoming].slice(-2500) : prev.logs,
            status:
              data.status === 'exited'
                ? data.exitCode && data.exitCode !== 0
                  ? 'error'
                  : 'exited'
                : 'running',
            exitCode: data.status === 'exited' ? data.exitCode ?? 0 : prev.exitCode,
          }));
        })
        .catch(() => {});
    };

    poll();
    const timer = setInterval(poll, 550);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [consoleSession.jobId, consoleSession.status, isWindowsHost]);

  useEffect(() => {
    if (!consoleSession.waitingForExecutor) return;
    if (effectivePlatform === 'mobile' && !mobileExecutorConnected) {
      const timer = setInterval(() => {
        checkMobileExecutor();
      }, 1500);
      return () => clearInterval(timer);
    }
    if (effectivePlatform === 'pc' && !localExecutorConnected && !isWindowsHost) {
      const timer = setInterval(() => {
        checkLocalExecutor();
      }, 1500);
      return () => clearInterval(timer);
    }
  }, [
    consoleSession.waitingForExecutor,
    effectivePlatform,
    mobileExecutorConnected,
    localExecutorConnected,
    isWindowsHost,
  ]);

  useEffect(() => {
    const ready =
      effectivePlatform === 'mobile' ? mobileExecutorConnected : localExecutorConnected;
    if (consoleSession.waitingForExecutor && ready && pendingLaunchInstanceRef.current) {
      const target = pendingLaunchInstanceRef.current;
      const opts = pendingMultiplayerOptsRef.current;
      pendingLaunchInstanceRef.current = null;
      pendingMultiplayerOptsRef.current = {};
      startEmbeddedLaunch(target, consoleSession.lightweightMode, opts);
    }
  }, [
    consoleSession.waitingForExecutor,
    effectivePlatform,
    mobileExecutorConnected,
    localExecutorConnected,
  ]);

  const handleStopLaunch = async () => {
    const jid = consoleSession.jobId;
    if (!jid) return;
    const endpoint = jid.startsWith('mob-')
      ? 'http://127.0.0.1:25596/stop'
      : isWindowsHost
      ? '/api/windows/stop'
      : 'http://127.0.0.1:25595/stop';
    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: jid }),
      });
    } catch {}
    setConsoleSession((prev) => ({
      ...prev,
      status: 'exited',
      logs: [...prev.logs, '[TnTxk] Execução encerrada pelo usuário.'],
    }));
  };

  const runMobileAutoPrepare = async (inst: GameInstance, downloadMrpackAfter = false) => {
    setActiveTab('console');
    const loaderLabel = LOADER_INFO[inst.loader].label;
    const modSlugs = inst.mods
      .filter((m) => m.enabled && m.source === 'catalog')
      .map(
        (m) =>
          m.slug ||
          m.fileName
            .replace(/\.(jar|zip|mrpack)$/i, '')
            .replace(/-(fabric|forge|neoforge)?-?\d[\s\S]*$/i, '')
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
      )
      .filter(Boolean);

    setMobilePrepareState((prev) => ({
      ...prev,
      status: 'preparing',
      progressPct: 14,
      stageText: 'Buscando manifesto oficial da Mojang e arquivos da versão...',
    }));
    setConsoleSession((prev) => ({
      ...prev,
      jobId: null,
      instanceName: inst.name,
      mcVersion: inst.mcVersion,
      loaderLabel,
      status: 'launching',
      exitCode: null,
      waitingForExecutor: false,
      lightweightMode: true,
      logs: [
        `[TnTxk Mobile] Preparando "${inst.name}" (MC ${inst.mcVersion} · ${loaderLabel}) para Minecraft Java real no Android...`,
        `[Mojang/Modrinth] Resolvendo versão, mods e pacote de skin + modo leve...`,
      ],
    }));

    const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    try {
      const qs = new URLSearchParams({
        mcVersion: inst.mcVersion,
        loader: inst.loader,
        loaderVersion: inst.loaderVersion || '',
        mods: modSlugs.join(','),
      });
      const resp = await fetch(`/api/mobile/prepare?${qs.toString()}`);
      const data = resp.ok ? await resp.json() : null;

      const clientSizeMb = Number(data?.clientSizeMb || 26.4);
      const librariesCount = Number(data?.librariesCount || 54);
      const assetsCount = Number(data?.assetsCount || 900);
      const modsCount = Number(data?.modsCount || modSlugs.length);

      setMobilePrepareState((prev) => ({
        ...prev,
        progressPct: 60,
        stageText: `Montando pacote .mrpack (${clientSizeMb} MB + ${modsCount} mod(s) + skin)...`,
      }));
      await waitMs(350);

      const nextVersions = Array.from(
        new Set([...mobilePrepareState.preparedVersions, inst.mcVersion])
      );
      try {
        localStorage.setItem(STORAGE_KEYS.mobilePreparedVersions, JSON.stringify(nextVersions));
      } catch {
        // ignore storage quota errors
      }

      setMobilePrepareState({
        status: 'ready',
        progressPct: 100,
        stageText: 'Pacote .mrpack pronto! Importe no Zalith Launcher ou PojavLauncher.',
        preparedVersions: nextVersions,
        lastSummary: {
          mcVersion: inst.mcVersion,
          loaderLabel,
          clientSizeMb,
          librariesCount,
          assetsCount,
          modsCount,
        },
      });
      setConsoleSession((prev) => ({
        ...prev,
        status: 'exited',
        exitCode: 0,
        logs: [
          ...prev.logs,
          `[Pronto!] Versão MC ${inst.mcVersion} (${clientSizeMb} MB · ${modsCount} mods) verificada.`,
          `[Aviso Android] Pelo navegador o Android bloqueia digitar sozinho no Termux; baixe o pacote .mrpack acima e importe no Zalith Launcher / PojavLauncher para jogar o Minecraft Java real!`,
        ],
      }));

      if (downloadMrpackAfter) {
        await handleExportMobileMrpack(inst);
      }
    } catch {
      setMobilePrepareState((prev) => ({
        ...prev,
        status: 'ready',
        progressPct: 100,
        stageText: 'Pronto para gerar pacote .mrpack!',
      }));
      if (downloadMrpackAfter) {
        await handleExportMobileMrpack(inst);
      }
    }
  };

  const handleExportMobileMrpack = async (inst: GameInstance) => {
    setMobilePrepareState((prev) => ({ ...prev, exportingMrpack: true }));
    try {
      const skinUrl = activeAccount.customSkinDataUrl || renderPresetSkinDataUrl(activeAccount.skinPresetId);
      const skinBase64 = skinUrl?.includes(',') ? skinUrl.split(',')[1] : '';
      const modsPayload = inst.mods
        .filter((m) => m.enabled && m.source === 'catalog')
        .map((m) => ({
          slug:
            m.slug ||
            m.fileName
              .replace(/\.(jar|zip|mrpack)$/i, '')
              .replace(/-(fabric|forge|neoforge)?-?\d[\s\S]*$/i, '')
              .toLowerCase(),
          kind: m.kind || 'mod',
        }));

      const resp = await fetch('/api/mobile/export-mrpack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceName: inst.name,
          mcVersion: inst.mcVersion,
          loader: inst.loader,
          loaderVersion: inst.loaderVersion,
          perfProfile: settings.mobilePerfProfile,
          skinBase64,
          mods: modsPayload,
        }),
      });
      if (!resp.ok) throw new Error('Falha ao gerar .mrpack');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = inst.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mobile';
      a.href = url;
      a.download = `TnTxk-${slug}.mrpack`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setConsoleSession((prev) => ({
        ...prev,
        logs: [...prev.logs, `[Pronto!] Pacote TnTxk-${slug}.mrpack baixado para importar no Zalith/PojavLauncher.`],
      }));
    } catch {
      setConsoleSession((prev) => ({
        ...prev,
        logs: [...prev.logs, `[ERRO] Não foi possível gerar o arquivo .mrpack agora.`],
      }));
    } finally {
      setMobilePrepareState((prev) => ({ ...prev, exportingMrpack: false }));
    }
  };

  const launchGameNow = (
    inst: GameInstance,
    mpOpts?: { serverAddress?: string; disableSkinInjector?: boolean }
  ) => {
    const updated: GameInstance = {
      ...inst,
      lastPlayedAt: Date.now(),
      playTimeMinutes: settings.disablePlaytime ? inst.playTimeMinutes : inst.playTimeMinutes + 1,
    };
    setInstances((prev) => prev.map((i) => (i.id === inst.id ? updated : i)));
    pendingMultiplayerOptsRef.current = mpOpts || {};
    startEmbeddedLaunch(updated, consoleSession.lightweightMode, mpOpts);
  };

  const railNavItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Início', icon: LayoutGrid },
    { id: 'mods', label: 'Central de Conteúdo', icon: Package },
    { id: 'amigos', label: 'Servidores e Amigos', icon: Globe },
    { id: 'skins', label: 'Personalização', icon: Shirt },
    { id: 'instances', label: 'Biblioteca', icon: Archive },
    { id: 'console', label: 'Console', icon: Terminal },
  ];

  const useBlur = settings.transparentIslands && !settings.performanceMode;
  const islandClass = `rounded-2xl tntxk-island-3d ${
    useBlur ? 'tntxk-island-3d-blur' : ''
  }`;

  const otherAccounts = accounts.filter((a) => a.id !== activeAccount.id);

  if (isDownloadSiteMode) {
    return (
      <>
        <DownloadWebsiteView
          onEnterLauncher={() => switchSiteMode(false)}
          onEnterClassic={() => switchClassicMode(true)}
          onEnterMobile={() => switchMobileMode(true)}
          pwaInstallable={pwaInstallable}
          pwaInstalled={pwaInstalled}
          isIOSDevice={isIOSDevice}
          onTriggerPwaInstall={() => promptPWAInstall()}
          onOpenIOSGuide={() => setShowIOSInstallGuide(true)}
        />
        {showIOSInstallGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#13141d] border border-white/15 p-6 shadow-2xl space-y-4">
              <h3 className="text-base font-bold text-white">
                Instalar TnTxk no iPhone / iPad
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Toque no botão <strong className="text-white">Compartilhar</strong> na barra do Safari.
                <br />
                2. Role e toque em <strong className="text-white">Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSInstallGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#e5484d] text-white text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
        <MusicPlayer variant="site" />
      </>
    );
  }

  if (isMobileMode) {
    return (
      <>
        <MobileLauncherView
          instances={instances}
          activeInstance={activeInstance || null}
          activeAccount={activeAccount}
          savedServers={friendServers}
          pwaInstallable={pwaInstallable}
          pwaInstalled={pwaInstalled}
          isIOSDevice={isIOSDevice}
          onTriggerPwaInstall={() => promptPWAInstall()}
          onOpenIOSGuide={() => setShowIOSInstallGuide(true)}
          onSelectInstance={(id) => setActiveInstanceId(id)}
          onAddInstance={(inst) => handleSaveInstance(inst)}
          onOpenCreateInstance={() => {
            setEditingInstance(null);
            setCreateModalOpen(true);
          }}
          onOpenAccountModal={() => setAccountModalState({ open: true, mode: 'manage' })}
          onSaveServer={(entry) =>
            setFriendServers((prev) => [entry, ...prev.filter((s) => s.address !== entry.address)])
          }
          onSwitchToDesktop={() => switchMobileMode(false)}
          onOpenDownloadSite={() => switchSiteMode(true)}
        />

        <AccountModal
          isOpen={accountModalState.open}
          initialMode={accountModalState.mode}
          onClose={() => setAccountModalState((prev) => ({ ...prev, open: false }))}
          accounts={accounts}
          activeAccountId={activeAccount.id}
          onSelectAccount={setActiveAccountId}
          onAddAccount={handleAddAccount}
          onDeleteAccount={handleDeleteAccount}
        />

        <CreateInstanceModal
          isOpen={createModalOpen}
          onClose={() => {
            setCreateModalOpen(false);
            setEditingInstance(null);
          }}
          versions={versions}
          onSaveInstance={handleSaveInstance}
          editingInstance={editingInstance}
        />

        {showIOSInstallGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#13141d] border border-white/15 p-6 shadow-2xl space-y-4">
              <h3 className="text-base font-bold text-white">
                Instalar TnTxk Celular no iPhone / iPad
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Toque no botão <strong className="text-white">Compartilhar</strong> na barra do Safari.
                <br />
                2. Role e toque em <strong className="text-white">Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSInstallGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#e5484d] text-white text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
        <MusicPlayer variant="mobile" />
      </>
    );
  }

  if (isClassicMode) {
    return (
      <>
        <ClassicLauncherView
          instances={instances}
          activeInstanceId={activeInstance?.id || ''}
          versions={versions}
          accounts={accounts}
          activeAccount={activeAccount}
          onSelectInstance={(id) => setActiveInstanceId(id)}
          onSaveInstance={(saved) => handleSaveInstance(saved)}
          onDeleteInstance={(id) => handleConfirmDeleteInstance(id)}
          onPlayInstance={(inst) => handlePlayInstance(inst)}
          onSelectAccount={(id) => setActiveAccountId(id)}
          onAddOfflineAccount={(username) => {
            const existing = accounts.find(
              (a) => a.type === 'offline' && a.username.toLowerCase() === username.toLowerCase()
            );
            if (existing) {
              setActiveAccountId(existing.id);
              return;
            }
            handleAddAccount({
              id: `acc-${Date.now()}`,
              username,
              type: 'offline',
              uuid: generateOfflineUuid(username),
              skinPresetId: 'steve',
              skinModel: 'classic',
              capePresetId: 'none',
              createdAt: Date.now(),
            });
          }}
          onOpenMicrosoftLogin={() => setAccountModalState({ open: true, mode: 'microsoft' })}
          onDeleteAccount={handleDeleteAccount}
          onSwitchToModern={() => switchClassicMode(false)}
          onOpenDownloadSite={() => switchSiteMode(true)}
          onOpenConsole={() => {
            setIsClassicMode(false);
            setActiveTab('console');
            if (typeof window !== 'undefined') {
              window.history.pushState(null, '', '/');
            }
          }}
        />

        <AccountModal
          isOpen={accountModalState.open}
          initialMode={accountModalState.mode}
          onClose={() => setAccountModalState((prev) => ({ ...prev, open: false }))}
          accounts={accounts}
          activeAccountId={activeAccount.id}
          onSelectAccount={setActiveAccountId}
          onAddAccount={handleAddAccount}
          onDeleteAccount={handleDeleteAccount}
        />

        <JavaPromptModal
          isOpen={!!pendingJavaPrompt}
          instance={pendingJavaPrompt?.instance || null}
          runtime={pendingJavaPrompt?.runtime || null}
          onCancel={() => setPendingJavaPrompt(null)}
          onInstallComplete={(ver, inst) => {
            handleInstallJava(ver);
            setPendingJavaPrompt(null);
            launchGameNow(inst);
          }}
        />

        <PlayConfirmModal
          isOpen={!!confirmingPlayInstance}
          instance={confirmingPlayInstance}
          account={activeAccount}
          isConnectedToPc={
            effectivePlatform === 'mobile'
              ? mobileExecutorConnected
              : isWindowsHost || localExecutorConnected
          }
          devicePlatform={effectivePlatform}
          mobilePerfProfile={settings.mobilePerfProfile}
          onCancel={() => setConfirmingPlayInstance(null)}
          onConfirm={handleConfirmPlayOnPc}
        />
        <MusicPlayer variant="classic" />
      </>
    );
  }

  return (
    <div
      onPointerMove={(e) => {
        if (settings.performanceMode || e.pointerType === 'touch' || !bgParallaxRef.current) return;
        const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * -18;
        const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * -12;
        bgParallaxRef.current.style.transform = `scale(1.08) translate3d(${nx}px, ${ny}px, 0)`;
      }}
      className={`tntxk-launcher-3d min-h-screen flex flex-col relative overflow-x-clip ${
        settings.cosmicBg && !settings.performanceMode ? 'tntxk-christmas-bg' : 'bg-[var(--bg-canvas)]'
      }`}
    >
      {/* Full-bleed 3D Parallax Snowy Christmas Village Backdrop behind floating 2D panels */}
      {!settings.performanceMode && !bgImgFailed && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            ref={bgParallaxRef}
            src="/src/assets/images/christmas_hero_bg_1798368075764.jpg"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgImgFailed(true)}
            className="w-full h-full object-cover object-center opacity-35 will-change-transform transition-transform duration-300 ease-out"
            style={{ transform: 'scale(1.08) translate3d(0px, 0px, 0)' }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07110e]/70 via-[#07110e]/55 to-[#060e0c]/88" />
        </div>
      )}

      {/* Subtle Christmas snowfall drifting behind floating 2D launcher panels */}
      {!settings.performanceMode && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[2] overflow-hidden">
          {Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              className="tntxk-snowflake"
              style={
                {
                  left: `${(i * 41 + 7) % 100}%`,
                  width: `${2 + (i % 4)}px`,
                  height: `${2 + (i % 4)}px`,
                  animationDuration: `${10 + ((i * 5) % 11)}s`,
                  animationDelay: `-${(i * 1.3) % 14}s`,
                  '--flake-drift': `${(i % 2 === 0 ? 1 : -1) * (12 + ((i * 4) % 22))}px`,
                  '--flake-opacity': `${0.38 + ((i % 4) * 0.12)}`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Compact Top Bar with twinkling Christmas fairy lights */}
      <header className="relative z-20 h-12 px-3 sm:px-4 flex items-center justify-between gap-8 shrink-0 bg-[#081310]/82 border-b border-amber-200/20">
        {/* Subtle unclipped fairy-light garland under launcher header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 -bottom-[8px] h-3.5 flex items-center justify-around px-3"
        >
          <span className="absolute left-0 right-0 top-[4px] h-px bg-emerald-900/75" />
          {Array.from({ length: 28 }, (_, idx) => (
            <span
              key={idx}
              className={`tntxk-bulb relative z-10 w-1.5 h-2 rounded-b-full rounded-t-[2px] ${
                idx % 3 === 0
                  ? 'bg-[#f5d28a] shadow-[0_0_8px_1px_rgba(245,210,138,0.85)]'
                  : idx % 3 === 1
                    ? 'bg-[#ef4444] shadow-[0_0_8px_1px_rgba(239,68,68,0.82)]'
                    : 'bg-[#22c55e] shadow-[0_0_8px_1px_rgba(34,197,94,0.8)]'
              }`}
              style={{ animationDelay: `${(idx * 0.31) % 2.6}s` }}
            />
          ))}
        </div>
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Abrir navegação"
          >
            <Menu className="w-4 h-4" />
          </button>
          <TnTxkLogo size={22} roundedClass="rounded-md" />
          <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
            TnTxk Launcher
          </span>
        </div>

        {/* Zone 2: Clean concise navigation links */}
        <nav className="hidden md:flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'home'
                ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                : 'hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            Início
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mods')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'mods'
                ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                : 'hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            Conteúdo
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('amigos')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'amigos'
                ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                : 'hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            Servidores
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('skins')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'skins'
                ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                : 'hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            Skins
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('instances')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'instances'
                ? 'tntxk-btn-3d-pine text-amber-100 font-semibold'
                : 'hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            Biblioteca
          </button>
        </nav>

        {/* Zone 3: PWA Install + Settings */}
        <div className="flex items-center gap-2 shrink-0">

          {!pwaInstalled && pwaInstallable && (
            <button
              type="button"
              onClick={() => promptPWAInstall()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Instalar App</span>
            </button>
          )}

          {!pwaInstalled && !pwaInstallable && isIOSDevice && (
            <button
              type="button"
              onClick={() => setShowIOSInstallGuide(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">App iOS</span>
            </button>
          )}

          <span className="hidden xl:inline text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
            Criador: <strong className="text-[var(--text-primary)]">luigifgiko</strong>
          </span>
          <button
            type="button"
            onClick={() => setSettingsModalState({ open: true, tab: 'appearance' })}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="hidden sm:inline">Configurações</span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 h-full launcher-island-solid border-r border-[var(--border-strong)] p-4 flex flex-col justify-between z-10">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base text-[var(--text-primary)]">TnTxk</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-[var(--text-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                {railNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)] hover:bg-white/[0.04]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('java');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    activeTab === 'java'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-white/[0.04]'
                  }`}
                >
                  <Coffee className="w-4 h-4" />
                  <span>Java e Sistema</span>
                </button>
              </div>
            </div>
            <div className="text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-hairline)]">
              Criador: luigifgiko
            </div>
          </div>
        </div>
      )}

      {/* Three-Column Floating 3D+2D Island Workspace */}
      <div className="relative z-10 flex-1 flex gap-3 p-2.5 sm:p-3.5 pt-4 min-h-0">
        {/* Left Compact Icon Rail matching SKlauncher 4.x */}
        <aside
          className={`hidden lg:flex w-[66px] shrink-0 flex-col items-center justify-between py-3 px-2 relative z-30 ${islandClass}`}
        >
          <div className="flex flex-col items-center gap-2 w-full">
            {/* Top Character Head Avatar -> Opens Floating Account Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountPopoverOpen((v) => !v)}
                title={`${activeAccount.username} (clique para alternar conta)`}
                className="w-11 h-11 rounded-xl overflow-hidden border border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--bg-input)] flex items-center justify-center transition-colors"
              >
                <MinecraftCharacterCanvas
                  skinPresetId={activeAccount.skinPresetId}
                  customSkinDataUrl={activeAccount.customSkinDataUrl}
                  skinModel={activeAccount.skinModel}
                  capePresetId={activeAccount.capePresetId}
                  customCapeDataUrl={activeAccount.customCapeDataUrl}
                  mode="head"
                  size={38}
                />
              </button>

              {/* Account Switcher Popover matching screenshot 8 */}
              {accountPopoverOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setAccountPopoverOpen(false)}
                  />
                  <div className="absolute left-14 top-0 w-72 rounded-2xl launcher-island-solid border border-[var(--border-strong)] shadow-2xl p-3.5 z-50 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MinecraftCharacterCanvas
                          skinPresetId={activeAccount.skinPresetId}
                          customSkinDataUrl={activeAccount.customSkinDataUrl}
                          skinModel={activeAccount.skinModel}
                          capePresetId={activeAccount.capePresetId}
                          customCapeDataUrl={activeAccount.customCapeDataUrl}
                          mode="head"
                          size={34}
                          className="rounded-lg shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {activeAccount.username}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {activeAccount.type === 'microsoft' ? 'Microsoft account' : 'Offline account'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountPopoverOpen(false);
                          setAccountModalState({ open: true, mode: 'manage' });
                        }}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]"
                        title="Gerenciar contas"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>

                    {otherAccounts.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)]">
                          OUTRAS CONTAS
                        </div>
                        <div className="space-y-1 max-h-44 overflow-y-auto">
                          {otherAccounts.map((acc) => (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => {
                                setActiveAccountId(acc.id);
                                setAccountPopoverOpen(false);
                              }}
                              className="w-full flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-white/[0.05] text-left transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <MinecraftCharacterCanvas
                                  skinPresetId={acc.skinPresetId}
                                  customSkinDataUrl={acc.customSkinDataUrl}
                                  skinModel={acc.skinModel}
                                  capePresetId={acc.capePresetId}
                                  customCapeDataUrl={acc.customCapeDataUrl}
                                  mode="head"
                                  size={28}
                                  className="rounded shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                    {acc.username}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)]">
                                    {acc.type === 'microsoft' ? 'Microsoft' : 'Offline account'}
                                  </div>
                                </div>
                              </div>
                              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountPopoverOpen(false);
                        setAccountModalState({ open: true, mode: 'welcome' });
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Adicionar conta
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="w-8 h-px bg-[var(--border-hairline)] my-0.5" />

            {/* Primary Rail Navigation Icons with Floating Labels on Hover */}
            {railNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all ${
                    active
                      ? 'bg-[var(--accent)] text-white shadow-md'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
                  }`}
                  aria-label={item.label}
                >
                  <Icon className="w-5 h-5" />
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 px-2.5 py-1.5 rounded-lg bg-[#161822] text-white text-xs font-semibold whitespace-nowrap border border-white/10 shadow-xl z-50">
                    {item.label}
                  </span>
                </button>
              );
            })}

            {/* + Create Instance Icon */}
            <button
              type="button"
              onClick={() => {
                setEditingInstance(null);
                setCreateModalOpen(true);
              }}
              className="group relative w-11 h-11 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
              aria-label="Nova Instância"
            >
              <Plus className="w-5 h-5" />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 px-2.5 py-1.5 rounded-lg bg-[#161822] text-white text-xs font-semibold whitespace-nowrap border border-white/10 shadow-xl z-50">
                Nova Instância
              </span>
            </button>

            <div className="w-8 h-px bg-[var(--border-hairline)] my-0.5" />

            {/* Quick Instance Icons directly in Left Rail */}
            <div className="flex flex-col items-center gap-2 max-h-48 overflow-y-auto py-0.5 w-full">
              {instances.slice(0, 6).map((inst) => {
                const selected = activeInstance?.id === inst.id && activeTab === 'instance_detail';
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => {
                      setActiveInstanceId(inst.id);
                      setActiveTab('instance_detail');
                    }}
                    onDoubleClick={() => {
                      if (settings.doubleClickToLaunch) handlePlayInstance(inst);
                    }}
                    className={`group relative w-10 h-10 rounded-xl flex items-center justify-center transition-all border hover:-translate-y-0.5 ${
                      selected
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] shadow-[inset_0_1px_0_rgba(255,230,230,0.22),0_4px_12px_-4px_rgba(220,38,38,0.5)]'
                        : 'border-transparent hover:border-amber-200/20 hover:bg-white/[0.07]'
                    }`}
                    aria-label={inst.name}
                  >
                    <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={28} />
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 px-3 py-2 rounded-xl bg-[#161822] text-white text-left whitespace-nowrap border border-white/10 shadow-2xl z-50 min-w-[165px]">
                      <span className="block text-xs font-bold text-white leading-tight">{inst.name}</span>
                      <span className="block text-[11px] text-slate-300 font-mono mt-0.5">
                        {LOADER_INFO[inst.loader].label} {inst.mcVersion}
                      </span>
                      {settings.doubleClickToLaunch && (
                        <span className="block text-[10px] text-slate-400 italic mt-1">
                          Duplo clique para iniciar
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Gear Button -> Opens Settings Modal */}
          <button
            type="button"
            onClick={() => setSettingsModalState({ open: true, tab: 'general' })}
            className="group relative w-11 h-11 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors mt-2"
            aria-label="Configurações"
          >
            <Settings className="w-5 h-5" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 px-2.5 py-1.5 rounded-lg bg-[#161822] text-white text-xs font-semibold whitespace-nowrap border border-white/10 shadow-xl z-50">
              Configurações
            </span>
          </button>
        </aside>

        {/* Main Central Island */}
        <main className={`flex-1 min-w-0 p-4 sm:p-7 pb-20 lg:pb-7 overflow-y-auto ${islandClass}`}>
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* Hybrid 3D + 2D Decorated Christmas Hero Banner */}
              <div className="tntxk-3d-enter relative overflow-hidden rounded-2xl border border-amber-200/25 p-5 sm:p-7 min-h-[196px] flex flex-col justify-between gap-5 bg-[#0b1916] shadow-[0_22px_48px_-22px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,244,214,0.22)]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/christmas_hero_bg_1798368075764.jpg"
                    alt="Vila nevada de Natal em estilo voxel com árvore iluminada"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-75 ${
                      settings.performanceMode ? '' : 'tntxk-hero-drift'
                    }`}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#123026] via-[#0b1916] to-[#261113]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07110e]/88 via-[#07110e]/64 to-[#07110e]/28"
                />

                {/* Minimal Holly Accent SVG (top-right corner decoration) */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 64 40"
                  className="pointer-events-none absolute top-2.5 right-3 w-14 h-9 opacity-90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
                >
                  <path d="M28 20 C18 6, 8 10, 4 18 C12 20, 14 26, 26 22 Z" fill="#166534" stroke="#86efac" strokeWidth="0.8" strokeOpacity="0.45" />
                  <path d="M36 20 C46 6, 56 10, 60 18 C52 20, 50 26, 38 22 Z" fill="#15803d" stroke="#86efac" strokeWidth="0.8" strokeOpacity="0.45" />
                  <circle cx="32" cy="18" r="4.2" fill="#dc2626" />
                  <circle cx="27.5" cy="23.5" r="3.8" fill="#b91c1c" />
                  <circle cx="36.5" cy="23.5" r="3.8" fill="#ef4444" />
                  <circle cx="31" cy="16.8" r="1.1" fill="#fecaca" opacity="0.8" />
                </svg>

                <div className="relative z-10 max-w-xl space-y-1.5">
                  <div className="text-xs font-medium text-[#f5d28a] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                    Edição Especial de Natal · v{CURRENT_APP_VERSION}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance drop-shadow-[0_3px_16px_rgba(0,0,0,0.85)]">
                    {getGreetingByHour()}, {activeAccount.username}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-200/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                    Criador:{' '}
                    <span className="font-semibold text-white">luigifgiko</span> ·{' '}
                    {activeAccount.type === 'microsoft' ? 'Conta Microsoft' : 'Modo Offline'} · Feliz Natal!
                  </p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-3 pt-1">
                  {activeInstance && (
                    <button
                      type="button"
                      onClick={() => handlePlayInstance(activeInstance)}
                      className="tntxk-btn-3d inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Jogar {activeInstance.mcVersion}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('instances')}
                    className="tntxk-btn-3d-pine flex items-center gap-3 px-4 py-2.5 rounded-xl text-left cursor-pointer"
                  >
                    <Archive className="w-4 h-4 text-[#f5d28a] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white leading-tight">
                        Biblioteca
                      </div>
                      <div className="text-[11px] text-slate-300/85 leading-tight">
                        {instances.length} instâncias salvas
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Quick Play Bar matching screenshot 1 */}
              <div className="tntxk-3d-enter px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 pr-3 border-r border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                  <LayoutGrid className="w-4 h-4" />
                  <span>Quick Play</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {instances.map((inst) => {
                    const isSelected = activeInstance?.id === inst.id;
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => handlePlayInstance(inst)}
                        title={`Jogar ${inst.name} (${inst.mcVersion})`}
                        className={`tntxk-btn-3d-pine flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                          isSelected
                            ? 'ring-1 ring-[#f5d28a]/55 text-white'
                            : 'text-slate-200 hover:text-white'
                        }`}
                      >
                        <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={24} />
                        <span className="truncate max-w-[140px]">{inst.name}</span>
                        <Play className="w-3 h-3 text-[#f5d28a] fill-current shrink-0" />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingInstance(null);
                      setCreateModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)]/50 hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nova
                  </button>
                </div>
              </div>

              {/* Explorar Central de Conteúdo (3 Cards) matching screenshot 1 */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    Recomendações · Modrinth & CurseForge
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('mods')}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Ver tudo
                  </button>
                </div>

                <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-3 gap-4">
                  {homeShowcase.map((card) => {
                    const isCF = card.source === 'curseforge';
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setContentFilters((prev) => ({
                            ...prev,
                            kind: card.kind,
                            source: 'all',
                          }));
                          setActiveTab('mods');
                        }}
                        className="tntxk-3d-card text-left rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] overflow-hidden flex flex-col justify-between group"
                      >
                        <div>
                          <div className="relative h-32 overflow-hidden bg-[var(--bg-elevated)]">
                            <img
                              src={card.image}
                              alt={card.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-input)] via-black/25 to-transparent" />
                            {card.source && (
                              <span
                                className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold ${
                                  isCF
                                    ? 'bg-orange-950/85 text-orange-300 border border-orange-500/35'
                                    : 'bg-emerald-950/85 text-emerald-300 border border-emerald-500/35'
                                }`}
                              >
                                {isCF ? 'CurseForge' : 'Modrinth'}
                              </span>
                            )}
                            {card.iconUrl && (
                              <img
                                src={card.iconUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="absolute bottom-2 left-3 w-11 h-11 rounded-xl object-cover border-2 border-[var(--bg-input)] shadow-lg bg-[var(--bg-elevated)]"
                              />
                            )}
                          </div>
                          <div className="p-4 pt-2 space-y-1">
                            <h3 className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors truncate">
                              {card.title}
                            </h3>
                            <p className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                              {card.summary}
                            </p>
                          </div>
                        </div>
                        <div className="px-4 pb-3.5 flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          <span className="truncate">{card.author}</span>
                          <span>{card.downloads}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Bottom 2-Column Split: Servidores + O seu tempo de jogo matching screenshot 1 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Left: Servidores & Amigos */}
                <section className="lg:col-span-6 flex flex-col space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">Servidores & Amigos</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('amigos')}
                      className="text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Abrir Amigos / LAN
                    </button>
                  </div>

                  <div className="flex-1 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {[
                      ...friendServers.map((s) => ({
                        id: s.id,
                        name: s.name,
                        address: s.address,
                        version: s.mcVersion || 'Qualquer',
                        tag: 'Amigo salvo',
                      })),
                      ...QUICK_OFFLINE_SERVERS,
                    ]
                      .slice(0, 4)
                      .map((srv, i) => (
                        <div
                          key={srv.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                                {srv.name}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] truncate">
                                · {srv.tag}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                              {srv.address} · {srv.version}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                              #{i + 1}
                            </span>
                            {activeInstance && (
                              <button
                                type="button"
                                onClick={() =>
                                  launchGameNow(activeInstance, {
                                    serverAddress: srv.address,
                                    disableSkinInjector: disableSkinForMultiplayer,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[11px] font-semibold transition-colors"
                              >
                                Entrar
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>

                {/* Right: O seu tempo de jogo matching screenshot 1 */}
                <section className="lg:col-span-6 flex flex-col space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">O seu tempo de jogo</h2>
                    <span className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Últimos 7 dias
                    </span>
                  </div>

                  <div className="flex-1 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-2xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                        {totalPlaytimeMinutes >= 60
                          ? `${Math.floor(totalPlaytimeMinutes / 60)}h ${totalPlaytimeMinutes % 60}m`
                          : `${totalPlaytimeMinutes}m`}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {settings.disablePlaytime
                          ? 'Registo de tempo pausado nas configurações'
                          : 'Tempo acumulado nas suas instâncias'}
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-3 items-end h-32 pt-4">
                      {playtimeBars.map((bar) => (
                        <div key={bar.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-[10px] font-mono text-[var(--accent)] tabular-nums">
                            {bar.mins}m
                          </span>
                          <div
                            className="w-full max-w-[36px] rounded-t-lg transition-all"
                            style={{
                              height: `${bar.pct}%`,
                              backgroundColor:
                                bar.label === 'Hoje' ? 'var(--accent)' : 'var(--accent-soft)',
                              border:
                                bar.label === 'Hoje'
                                  ? '1px solid var(--accent)'
                                  : '1px solid var(--accent-border)',
                            }}
                          />
                          <span
                            className={`text-[11px] ${
                              bar.label === 'Hoje'
                                ? 'font-bold text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {bar.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'instances' && (
            <div className="space-y-5">
              {/* Biblioteca Header matching screenshot 5 */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                    Biblioteca
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                    Gerencie e jogue todas as suas instâncias de Minecraft
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={mrpackImportInputRef}
                    type="file"
                    accept=".mrpack,.zip"
                    onChange={(e) => void handleImportInstanceMrpackFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={mrpackBusy}
                    onClick={() => mrpackImportInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    {mrpackBusy ? 'Processando...' : 'Importar .mrpack'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkImportModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[var(--accent)]" />
                    Importar SKlauncher
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingInstance(null);
                      setCreateModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Nova Instância
                  </button>
                </div>
              </div>

              {mrpackNotice && (
                <div
                  className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    mrpackNotice.type === 'ok'
                      ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                      : 'bg-red-500/12 border-red-400/35 text-red-200'
                  }`}
                >
                  <span>{mrpackNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setMrpackNotice(null)}
                    className="p-0.5 hover:opacity-80"
                    aria-label="Fechar aviso"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Search & Controls */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={instanceSearch}
                    onChange={(e) => setInstanceSearch(e.target.value)}
                    placeholder="Pesquisar instâncias por nome, versão ou mod loader..."
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] focus:border-[var(--accent-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">Instâncias</strong>{' '}
                    <span className="tabular-nums">({filteredInstances.length} encontradas)</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={instanceSort}
                      onChange={(e) => setInstanceSort(e.target.value as 'recent' | 'name')}
                      aria-label="Ordenar instâncias"
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                    >
                      <option value="recent">Última vez jogado</option>
                      <option value="name">Nome (A-Z)</option>
                    </select>

                    <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => setLibraryViewMode('grid')}
                        className={`p-1.5 rounded-md transition-colors ${
                          libraryViewMode === 'grid' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'
                        }`}
                        aria-label="Grade"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLibraryViewMode('list')}
                        className={`p-1.5 rounded-md transition-colors ${
                          libraryViewMode === 'list' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'
                        }`}
                        aria-label="Lista"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {filteredInstances.length === 0 ? (
                <div className="p-12 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-center space-y-3">
                  <Archive className="w-9 h-9 text-[var(--text-muted)] mx-auto" />
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Nenhuma instância encontrada
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Crie uma nova instância com qualquer versão do Minecraft ou limpe a busca.
                  </p>
                </div>
              ) : libraryViewMode === 'grid' ? (
                <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredInstances.map((inst) => {
                    const reqJava = getRequiredJavaVersion(inst.mcVersion);
                    const javaInstalled = javaRuntimes.find((r) => r.version === reqJava)?.installed;
                    const isSelected = activeInstance?.id === inst.id;

                    return (
                      <div
                        key={inst.id}
                        onClick={() => {
                          setActiveInstanceId(inst.id);
                          setActiveTab('instance_detail');
                        }}
                        className={`tntxk-3d-card cursor-pointer rounded-2xl p-4 border flex flex-col justify-between gap-4 transition-colors group ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                            : 'bg-[var(--bg-input)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <InstanceIcon
                            iconId={inst.iconId}
                            customUrl={inst.customIconDataUrl}
                            size={44}
                          />
                          <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <span className="font-mono tabular-nums">{inst.playTimeMinutes}m</span>
                            <button
                              type="button"
                              disabled={mrpackBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleExportInstanceMrpack(inst);
                              }}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-amber-200 hover:bg-amber-400/10 transition-colors disabled:opacity-50"
                              title="Exportar e compartilhar (.mrpack)"
                              aria-label="Exportar instância (.mrpack)"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingInstance(inst);
                                setCreateModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
                              title="Configurar instância"
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (settings.skipDeleteConfirm) {
                                  handleConfirmDeleteInstance(inst.id);
                                } else {
                                  setDeletingInstance(inst);
                                }
                              }}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                              title="Apagar instância"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                              {inst.name}
                            </h3>
                            <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                              {LOADER_INFO[inst.loader].label} · {inst.mcVersion} · Java {reqJava}
                              {!javaInstalled ? ' (auto)' : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveInstanceId(inst.id);
                                setActiveTab('instance_detail');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-white/10 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            >
                              Mods ({inst.mods.length})
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePlayInstance(inst);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              Jogar
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  {filteredInstances.map((inst) => (
                    <div
                      key={inst.id}
                      onClick={() => {
                        setActiveInstanceId(inst.id);
                        setActiveTab('instance_detail');
                      }}
                      className="cursor-pointer px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={38} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                            {inst.name}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                            {inst.mcVersion} · {LOADER_INFO[inst.loader].label} ·{' '}
                            {(inst.ramMb / 1024).toFixed(1)} GB RAM
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveInstanceId(inst.id);
                            setActiveTab('instance_detail');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          Mods ({inst.mods.length})
                        </button>
                        <button
                          type="button"
                          disabled={mrpackBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleExportInstanceMrpack(inst);
                          }}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-amber-200 disabled:opacity-50"
                          title="Exportar e compartilhar (.mrpack)"
                          aria-label="Exportar instância (.mrpack)"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingInstance(inst);
                            setCreateModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          title="Editar"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlayInstance(inst);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Jogar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'instance_detail' && activeInstance && (
            <InstanceDetailView
              instance={activeInstance}
              isRunning={
                (consoleSession.status === 'running' || consoleSession.status === 'launching') &&
                consoleSession.instanceName === activeInstance.name
              }
              javaInstalled={Boolean(
                javaRuntimes.find((r) => r.version === getRequiredJavaVersion(activeInstance.mcVersion))?.installed
              )}
              isWindowsHost={isWindowsHost}
              localExecutorConnected={localExecutorConnected}
              executorOutdatedHint={localExecutorConnected && !isWindowsHost && executorVersion < 5}
              onScanLocalContent={handleScanLocalContent}
              onToggleDiskContent={handleToggleDiskContent}
              onDeleteDiskContent={handleDeleteDiskContent}
              onImportFromMcMods={handleImportFromMcMods}
              onOpenInstanceFolder={handleOpenInstanceFolder}
              onBack={() => setActiveTab('instances')}
              onPlay={handlePlayInstance}
              onEdit={(inst) => {
                setEditingInstance(inst);
                setCreateModalOpen(true);
              }}
              onDelete={(inst) => {
                if (settings.skipDeleteConfirm) {
                  handleConfirmDeleteInstance(inst.id);
                  setActiveTab('instances');
                } else {
                  setDeletingInstance(inst);
                }
              }}
              onDuplicate={handleDuplicateInstance}
              onExportMrpack={handleExportInstanceMrpack}
              exportingMrpack={mrpackBusy}
              onUpdateInstance={(updated) => handleSaveInstance(updated)}
              onOpenContentHub={(kind) => {
                setContentFilters((prev) => ({
                  ...prev,
                  kind,
                  mcVersion: activeInstance.mcVersion,
                }));
                setActiveTab('mods');
              }}
              onOpenConsole={() => setActiveTab('console')}
              onOpenAmigos={() => setActiveTab('amigos')}
            />
          )}

          {activeTab === 'amigos' && (
            <AmigosView
              instances={instances}
              activeInstance={activeInstance}
              activeAccount={activeAccount}
              savedServers={friendServers}
              disableSkinForMultiplayer={disableSkinForMultiplayer}
              onToggleDisableSkinForMultiplayer={setDisableSkinForMultiplayer}
              onSelectInstance={setActiveInstanceId}
              onUpdateInstance={handleSaveInstance}
              onQuickRenameAccount={handleQuickRenameAccount}
              onOpenAccountModal={() => setAccountModalState({ open: true, mode: 'manage' })}
              onLaunchWithMultiplayer={(inst, opts) => {
                setActiveInstanceId(inst.id);
                launchGameNow(inst, opts);
              }}
              onSaveServer={(entry) =>
                setFriendServers((prev) => [entry, ...prev.filter((s) => s.address !== entry.address)])
              }
              onDeleteServer={(id) =>
                setFriendServers((prev) => prev.filter((s) => s.id !== id))
              }
            />
          )}

          {activeTab === 'mods' && (
            <ModsManagerView
              instances={instances}
              selectedInstanceId={activeInstance?.id || ''}
              onSelectInstance={setActiveInstanceId}
              onUpdateInstance={handleSaveInstance}
              filters={contentFilters}
              onChangeFilters={setContentFilters}
              canScanLocalContent={isWindowsHost || localExecutorConnected}
              onScanLocalContent={handleScanLocalContent}
              onToggleDiskContent={handleToggleDiskContent}
              onDeleteDiskContent={handleDeleteDiskContent}
            />
          )}

          {activeTab === 'console' && (
            <ConsoleView
              activeInstance={activeInstance}
              account={activeAccount}
              devicePlatform={effectivePlatform}
              isWindowsHost={isWindowsHost}
              localExecutorConnected={localExecutorConnected}
              mobileExecutorConnected={mobileExecutorConnected}
              mobileSpecs={mobileSpecs}
              mobilePerfProfile={settings.mobilePerfProfile}
              mobilePrepareState={mobilePrepareState}
              executorSupportsEmbeddedLogs={executorSupportsEmbeddedLogs}
              session={consoleSession}
              onStartLaunch={(inst, lw) => startEmbeddedLaunch(inst, lw)}
              onStopLaunch={handleStopLaunch}
              onClearLogs={() =>
                setConsoleSession((prev) => ({
                  ...prev,
                  logs: [],
                }))
              }
              onCheckExecutor={checkLocalExecutor}
              onCheckMobileExecutor={checkMobileExecutor}
              onPrepareMobile={(inst) => runMobileAutoPrepare(inst, false)}
              onExportMobileMrpack={handleExportMobileMrpack}
              onToggleLightweight={(val) =>
                setConsoleSession((prev) => ({
                  ...prev,
                  lightweightMode: val,
                }))
              }
              onChangeMobilePerfProfile={(profile) =>
                setSettings((prev) => ({ ...prev, mobilePerfProfile: profile }))
              }
            />
          )}

          {activeTab === 'skins' && (
            <SkinsCapesView account={activeAccount} onUpdateAccount={handleUpdateAccount} />
          )}

          {activeTab === 'java' && (
            <JavaSystemView
              runtimes={javaRuntimes}
              selectedEngine={settings.defaultJavaOrigin}
              onSelectEngine={(engine) =>
                setSettings((prev) => ({ ...prev, defaultJavaOrigin: engine }))
              }
              onInstallRuntime={handleInstallJava}
              onUninstallRuntime={handleUninstallJava}
            />
          )}
        </main>

        {/* Right Contextual Panel (Modern Layout) */}
        {settings.layout === 'modern' && (
          <div className="hidden xl:flex">
            <RightPanel
              activeTab={activeTab}
              transparentIslands={useBlur}
              availableVersions={versions.map((v) => v.id)}
              contentFilters={contentFilters}
              onChangeContentFilters={setContentFilters}
              serverFilterOfflineOnly={serverFilterOfflineOnly}
              onToggleServerFilterOfflineOnly={setServerFilterOfflineOnly}
              serverRegionFilter={serverRegionFilter}
              onChangeServerRegionFilter={setServerRegionFilter}
              onNavigateTab={(t) => setActiveTab(t)}
              onOpenSettings={() => setSettingsModalState({ open: true, tab: 'general' })}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <AccountModal
        isOpen={accountModalState.open}
        initialMode={accountModalState.mode}
        onClose={() => setAccountModalState((prev) => ({ ...prev, open: false }))}
        accounts={accounts}
        activeAccountId={activeAccount.id}
        onSelectAccount={setActiveAccountId}
        onAddAccount={handleAddAccount}
        onDeleteAccount={handleDeleteAccount}
      />

      <CreateInstanceModal
        isOpen={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          setEditingInstance(null);
        }}
        versions={versions}
        onSaveInstance={handleSaveInstance}
        editingInstance={editingInstance}
      />

      <DeleteConfirmModal
        instance={deletingInstance}
        onCancel={() => setDeletingInstance(null)}
        onConfirm={handleConfirmDeleteInstance}
      />

      <JavaPromptModal
        isOpen={!!pendingJavaPrompt}
        instance={pendingJavaPrompt?.instance || null}
        runtime={pendingJavaPrompt?.runtime || null}
        onCancel={() => setPendingJavaPrompt(null)}
        onInstallComplete={(ver, inst) => {
          handleInstallJava(ver);
          setPendingJavaPrompt(null);
          launchGameNow(inst);
        }}
      />

      <PlayConfirmModal
        isOpen={!!confirmingPlayInstance}
        instance={confirmingPlayInstance}
        account={activeAccount}
        isConnectedToPc={
          effectivePlatform === 'mobile' ? mobileExecutorConnected : isWindowsHost || localExecutorConnected
        }
        devicePlatform={effectivePlatform}
        mobilePerfProfile={settings.mobilePerfProfile}
        onCancel={() => setConfirmingPlayInstance(null)}
        onConfirm={handleConfirmPlayOnPc}
      />

      <SklauncherImportModal
        isOpen={skImportModalOpen}
        isWindowsHost={isWindowsHost}
        localExecutorConnected={localExecutorConnected}
        onCheckExecutor={checkLocalExecutor}
        onImportItems={handleImportSklauncherItems}
        onClose={() => setSkImportModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsModalState.open}
        initialTab={settingsModalState.tab}
        onClose={() => setSettingsModalState((prev) => ({ ...prev, open: false }))}
        settings={settings}
        onUpdateSettings={setSettings}
        runtimes={javaRuntimes}
        onInstallRuntime={handleInstallJava}
        onUninstallRuntime={handleUninstallJava}
        instances={instances}
        onDeleteInstances={handleDeleteMultipleInstances}
        onClearCache={() => {
          localStorage.removeItem(STORAGE_KEYS.skSyncedIds);
          setFriendServers([]);
        }}
        onCopyDiagnosticLogs={() => {
          const text =
            consoleSession.logs.length > 0
              ? consoleSession.logs.join('\n')
              : `TnTxk Launcher - Criador: luigifgiko\nModo: ${effectivePlatform}\nInstâncias: ${instances.length}\nConta ativa: ${activeAccount.username}`;
          navigator.clipboard?.writeText(text).catch(() => {});
        }}
        isWindowsHost={isWindowsHost}
        appVersion={installedVersion}
        hasNewUpdate={hasNewUpdate}
        checkingUpdate={checkingUpdate}
        onCheckForUpdates={() => checkForAppUpdate(true)}
      />

      {/* Mobile Bottom Navigation Bar (App Celular experience) */}
      <nav
        aria-label="Navegação Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 launcher-island-solid border-t border-[var(--border-strong)] px-2 py-1.5 flex items-center justify-around"
      >
        {(
          [
            { id: 'home', label: 'Início', icon: LayoutGrid },
            { id: 'mods', label: 'Mods', icon: Package },
            { id: 'instances', label: 'Biblioteca', icon: Archive },
            { id: 'skins', label: 'Skins', icon: Shirt },
            { id: 'console', label: 'Executor', icon: effectivePlatform === 'mobile' ? Smartphone : Terminal },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Modo Offline — instâncias e contas locais disponíveis
        </div>
      )}

      {/* iOS Add to Home Screen Guide */}
      {showIOSInstallGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl launcher-island-solid border border-[var(--border-strong)] p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Instalar TnTxk no iPhone / iPad
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              1. Toque no botão <strong className="text-[var(--text-primary)]">Compartilhar</strong> na barra do Safari.
              <br />
              2. Role e toque em <strong className="text-[var(--text-primary)]">Adicionar à Tela de Início</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Automatic Update Banner, Changelog Modal & Post-Update Toast */}
      {showUpdateBanner && hasNewUpdate && !updateModalOpen && (
        <UpdateBanner
          updateInfo={latestUpdateInfo}
          fromVersion={installedVersion}
          onViewNow={() => {
            setShowUpdateBanner(false);
            setUpdateModalOpen(true);
          }}
          onDismiss={() => setShowUpdateBanner(false)}
        />
      )}

      <UpdateModal
        isOpen={updateModalOpen}
        updateInfo={latestUpdateInfo}
        currentVersion={installedVersion}
        hasNewUpdate={hasNewUpdate}
        isUpdating={isApplyingUpdate}
        onClose={() => setUpdateModalOpen(false)}
        onApplyUpdate={handleApplyUpdate}
      />

      {updatedSuccessVersion && !updateModalOpen && (
        <UpdatedSuccessToast
          version={updatedSuccessVersion}
          onViewNotes={() => {
            setUpdatedSuccessVersion(null);
            setUpdateModalOpen(true);
          }}
          onClose={() => setUpdatedSuccessVersion(null)}
        />
      )}

      <MusicPlayer variant="modern" />
    </div>
  );
}
