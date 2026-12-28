import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Folder,
  FolderArchive,
  LogOut,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  Account,
  ContentKind,
  GameInstance,
  InstalledMod,
  MinecraftVersionInfo,
  ModLoader,
} from '../types/launcher';
import { CURRENT_APP_VERSION } from '../version';
import { exportInstanceAsMrpack, importInstanceFromMrpackFile } from '../utils/instanceShare';
import { InstanceIcon } from './InstanceIcon';
import { TnTxkLogo } from './TnTxkLogo';

const CLASSIC_BG_URL = '/src/assets/images/classic_launcher_bg_1797858639925.jpg';
const CLASSIC_PREFS_KEY = 'tntxk_classic_prefs_v1';

interface ClassicPrefs {
  accent: string;
  darkTheme: boolean;
  sortBy: 'name' | 'version' | 'recent';
  showDefaultInstallations: boolean;
  showConsoleOnLaunch: boolean;
  nativeTitleBar: boolean;
  allowXmxArgs: boolean;
  dedicatedGpu: boolean;
  discordRpc: boolean;
  dnsOverride: boolean;
  forceLanOffline: boolean;
  skinOrder: 'server_tntxk_mojang' | 'tntxk_mojang_server' | 'mojang_only';
  loggedIn: boolean;
}

const DEFAULT_CLASSIC_PREFS: ClassicPrefs = {
  accent: '#2563eb',
  darkTheme: false,
  sortBy: 'name',
  showDefaultInstallations: true,
  showConsoleOnLaunch: false,
  nativeTitleBar: false,
  allowXmxArgs: false,
  dedicatedGpu: false,
  discordRpc: true,
  dnsOverride: true,
  forceLanOffline: false,
  skinOrder: 'server_tntxk_mojang',
  loggedIn: true,
};

const ACCENT_SWATCHES = [
  { id: '#2563eb', label: 'Azul Clássico' },
  { id: '#e5484d', label: 'TnTxk Vermelho' },
  { id: '#7c6cf0', label: 'Violeta' },
  { id: '#10b981', label: 'Esmeralda' },
  { id: '#f97316', label: 'Laranja' },
];

type ClassicOverlay =
  | null
  | 'settings'
  | 'manage'
  | 'edit_instance';

type ManageTab =
  | 'installations'
  | 'modpacks'
  | 'mods'
  | 'resourcepacks'
  | 'shaders'
  | 'maps'
  | 'datapacks';

interface CatalogSearchHit {
  id: string;
  slug: string;
  name: string;
  summary: string;
  author: string;
  downloads: number;
  fileName?: string;
  version?: string;
  iconUrl?: string;
  kind?: ContentKind;
  projectUrl?: string;
}

interface ClassicLauncherViewProps {
  instances: GameInstance[];
  activeInstanceId: string;
  versions: MinecraftVersionInfo[];
  accounts: Account[];
  activeAccount: Account;
  onSelectInstance: (id: string) => void;
  onSaveInstance: (inst: GameInstance) => void;
  onDeleteInstance: (id: string) => void;
  onPlayInstance: (inst: GameInstance) => void;
  onSelectAccount: (id: string) => void;
  onAddOfflineAccount: (username: string) => void;
  onOpenMicrosoftLogin: () => void;
  onDeleteAccount: (id: string) => void;
  onSwitchToModern: () => void;
  onOpenDownloadSite: () => void;
  onOpenConsole: () => void;
}

function loadClassicPrefs(): ClassicPrefs {
  try {
    const raw = localStorage.getItem(CLASSIC_PREFS_KEY);
    if (!raw) return DEFAULT_CLASSIC_PREFS;
    return { ...DEFAULT_CLASSIC_PREFS, ...(JSON.parse(raw) as Partial<ClassicPrefs>) };
  } catch {
    return DEFAULT_CLASSIC_PREFS;
  }
}

function formatDownloads(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return String(num);
}

function hexToSoftRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 37;
  const g = parseInt(clean.slice(2, 4), 16) || 99;
  const b = parseInt(clean.slice(4, 6), 16) || 235;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const ClassicToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  accent: string;
  dark: boolean;
  label?: string;
}> = ({ checked, onChange, accent, dark, label }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="inline-flex items-center gap-2.5 cursor-pointer select-none group"
  >
    <span
      className="w-5 h-5 rounded flex items-center justify-center transition-colors border shrink-0"
      style={{
        backgroundColor: checked ? accent : dark ? '#262b3d' : '#e5e7eb',
        borderColor: checked ? accent : dark ? '#3b425c' : '#d1d5db',
      }}
    >
      {checked && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
    </span>
    <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
      {label || (checked ? 'Ativado' : 'Desativado')}
    </span>
  </button>
);

export const ClassicLauncherView: React.FC<ClassicLauncherViewProps> = ({
  instances,
  activeInstanceId,
  versions,
  accounts,
  activeAccount,
  onSelectInstance,
  onSaveInstance,
  onDeleteInstance,
  onPlayInstance,
  onSelectAccount,
  onAddOfflineAccount,
  onOpenMicrosoftLogin,
  onDeleteAccount,
  onSwitchToModern,
  onOpenDownloadSite,
  onOpenConsole,
}) => {
  const [prefs, setPrefs] = useState<ClassicPrefs>(loadClassicPrefs);
  const [draftPrefs, setDraftPrefs] = useState<ClassicPrefs>(loadClassicPrefs);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(true);
  const [loginMode, setLoginMode] = useState<'online' | 'offline'>('online');
  const [offlineNickInput, setOfflineNickInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [overlay, setOverlay] = useState<ClassicOverlay>(null);
  const [settingsTab, setSettingsTab] = useState<'general' | 'about'>('general');
  const [manageTab, setManageTab] = useState<ManageTab>('installations');

  // Instance Editor State
  const [editingInstId, setEditingInstId] = useState<string | null>(null);
  const [instName, setInstName] = useState('Instalação sem nome');
  const [instLoader, setInstLoader] = useState<ModLoader>('vanilla');
  const [instVersionType, setInstVersionType] = useState<'release' | 'snapshot' | 'all'>('release');
  const [instMcVersion, setInstMcVersion] = useState('1.21.11');
  const [instLoaderVersion, setInstLoaderVersion] = useState('Oficial');
  const [loaderVersions, setLoaderVersions] = useState<string[]>([]);
  const [loadingLoaders, setLoadingLoaders] = useState(false);
  const [separateGameDir, setSeparateGameDir] = useState(false);
  const [customGameDir, setCustomGameDir] = useState('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [instRamMb, setInstRamMb] = useState(4096);
  const [instJvmArgs, setInstJvmArgs] = useState('');

  // Manage Content Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CatalogSearchHit[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mrpackBusy, setMrpackBusy] = useState(false);
  const mrpackInputRef = React.useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleExportClassicMrpack = async (inst: GameInstance) => {
    if (mrpackBusy) return;
    setMrpackBusy(true);
    try {
      const res = await exportInstanceAsMrpack(inst);
      showToast(`Instância "${inst.name}" exportada em ${res.fileName}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao exportar instância (.mrpack).');
    } finally {
      setMrpackBusy(false);
    }
  };

  const handleImportClassicMrpack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || mrpackBusy) return;
    setMrpackBusy(true);
    try {
      const res = await importInstanceFromMrpackFile(file);
      onSaveInstance(res.instance);
      onSelectInstance(res.instance.id);
      showToast(
        `Instância "${res.instance.name}" (${res.instance.mcVersion}) restaurada com ${res.stats.totalMods} item(ns)!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao importar arquivo .mrpack.');
    } finally {
      setMrpackBusy(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(CLASSIC_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  const latestReleaseVer = useMemo(
    () => versions.find((v) => v.type === 'release')?.id || '1.21.11',
    [versions]
  );

  const latestSnapshotVer = useMemo(
    () => versions.find((v) => v.type === 'snapshot')?.id || latestReleaseVer,
    [versions, latestReleaseVer]
  );

  const displayedInstances = useMemo(() => {
    const list = [...instances];
    if (prefs.sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    } else if (prefs.sortBy === 'version') {
      list.sort((a, b) => b.mcVersion.localeCompare(a.mcVersion, undefined, { numeric: true }));
    } else {
      list.sort((a, b) => (b.lastPlayedAt || b.createdAt) - (a.lastPlayedAt || a.createdAt));
    }
    return list;
  }, [instances, prefs.sortBy]);

  const activeInstance = useMemo(() => {
    return displayedInstances.find((i) => i.id === activeInstanceId) || displayedInstances[0] || null;
  }, [displayedInstances, activeInstanceId]);

  const filteredVersions = useMemo(() => {
    const base =
      instVersionType === 'all'
        ? versions
        : versions.filter((v) => v.type === instVersionType);
    if (base.length > 0) return base;
    return [
      { id: latestReleaseVer, type: 'release' as const, releaseTime: '' },
      { id: '1.21.4', type: 'release' as const, releaseTime: '' },
      { id: '1.20.4', type: 'release' as const, releaseTime: '' },
      { id: '1.16.5', type: 'release' as const, releaseTime: '' },
      { id: '1.8.9', type: 'release' as const, releaseTime: '' },
    ];
  }, [versions, instVersionType, latestReleaseVer]);

  // Load real loader versions whenever editing a non-vanilla loader
  useEffect(() => {
    if (overlay !== 'edit_instance' || instLoader === 'vanilla') {
      setLoaderVersions([]);
      setInstLoaderVersion('Oficial');
      return;
    }
    let cancelled = false;
    setLoadingLoaders(true);
    fetch(`/api/loaders?loader=${encodeURIComponent(instLoader)}&mcVersion=${encodeURIComponent(instMcVersion)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const rawList = Array.isArray(data?.versions)
          ? data.versions.map((item: string | { version?: string }) =>
              typeof item === 'string' ? item : item?.version || ''
            )
          : [];
        const clean = rawList.filter(Boolean);
        setLoaderVersions(clean);
        if (clean.length > 0 && !clean.includes(instLoaderVersion)) {
          setInstLoaderVersion(clean[0]);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaderVersions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingLoaders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [overlay, instLoader, instMcVersion]);

  // Real search inside Gerenciar Instalações content tabs
  useEffect(() => {
    if (overlay !== 'manage' || manageTab === 'installations') return;
    let cancelled = false;
    const typeMap: Record<Exclude<ManageTab, 'installations'>, { type: string; queryPrefix?: string }> = {
      modpacks: { type: 'modpack' },
      mods: { type: 'mod' },
      resourcepacks: { type: 'resourcepack' },
      shaders: { type: 'shader' },
      maps: { type: 'datapack', queryPrefix: 'world' },
      datapacks: { type: 'datapack' },
    };
    const cfg = typeMap[manageTab];
    const q = [cfg.queryPrefix || '', searchQuery.trim()].filter(Boolean).join(' ');
    const loaderParam =
      activeInstance && activeInstance.loader !== 'vanilla' && (cfg.type === 'mod' || cfg.type === 'modpack')
        ? activeInstance.loader
        : 'all';
    setSearchLoading(true);
    const params = new URLSearchParams({
      type: cfg.type,
      q,
      loader: loaderParam,
      pageSize: '18',
    });
    fetch(`/api/mods/search?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const hits = Array.isArray(data?.mods)
          ? data.mods
          : Array.isArray(data?.hits)
          ? data.hits
          : [];
        setSearchResults(hits);
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [overlay, manageTab, searchQuery, activeInstance]);

  const openNewInstanceEditor = () => {
    setEditingInstId(null);
    setInstName('Instalação sem nome');
    setInstLoader('vanilla');
    setInstVersionType('release');
    setInstMcVersion(latestReleaseVer);
    setInstLoaderVersion('Oficial');
    setSeparateGameDir(false);
    setCustomGameDir('');
    setShowMoreOptions(false);
    setInstRamMb(4096);
    setInstJvmArgs('');
    setOverlay('edit_instance');
  };

  const openEditInstanceEditor = (inst: GameInstance) => {
    setEditingInstId(inst.id);
    setInstName(inst.name);
    setInstLoader(inst.loader);
    setInstVersionType('release');
    setInstMcVersion(inst.mcVersion);
    setInstLoaderVersion(inst.loaderVersion || 'Oficial');
    setSeparateGameDir(Boolean(inst.skGameDir));
    setCustomGameDir(inst.skGameDir || '');
    setShowMoreOptions(false);
    setInstRamMb(inst.ramMb || 4096);
    setInstJvmArgs(inst.jvmArgs || '');
    setOverlay('edit_instance');
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = editingInstId ? instances.find((i) => i.id === editingInstId) : undefined;
    const saved: GameInstance = existing
      ? {
          ...existing,
          name: instName.trim() || existing.name,
          loader: instLoader,
          mcVersion: instMcVersion,
          loaderVersion: instLoader === 'vanilla' ? 'Oficial' : instLoaderVersion || 'Estável',
          ramMb: instRamMb,
          jvmArgs: instJvmArgs.trim(),
          skGameDir: separateGameDir ? customGameDir.trim() || undefined : undefined,
        }
      : {
          id: `inst-${Date.now()}`,
          name: instName.trim() || `Minecraft ${instMcVersion}`,
          mcVersion: instMcVersion,
          loader: instLoader,
          loaderVersion: instLoader === 'vanilla' ? 'Oficial' : instLoaderVersion || 'Estável',
          iconId: instLoader === 'vanilla' ? 'grass' : instLoader === 'fabric' ? 'diamond_sword' : 'tnt',
          ramMb: instRamMb,
          jvmArgs: instJvmArgs.trim(),
          mods: [],
          playTimeMinutes: 0,
          createdAt: Date.now(),
          source: 'tntxk',
          skGameDir: separateGameDir ? customGameDir.trim() || undefined : undefined,
        };
    onSaveInstance(saved);
    setOverlay(null);
    showToast(`Instalação "${saved.name}" salva.`);
  };

  const handleInstallCatalogItem = (hit: CatalogSearchHit) => {
    if (!activeInstance) return;
    const ext =
      manageTab === 'mods' ? 'jar' : manageTab === 'modpacks' ? 'mrpack' : 'zip';
    const kindMap: Record<Exclude<ManageTab, 'installations'>, ContentKind> = {
      modpacks: 'modpack',
      mods: 'mod',
      resourcepacks: 'resourcepack',
      shaders: 'shader',
      maps: 'datapack',
      datapacks: 'datapack',
    };
    const newMod: InstalledMod = {
      id: hit.id,
      name: hit.name,
      fileName: hit.fileName || `${hit.slug || hit.id}.${ext}`,
      version: hit.version || activeInstance.mcVersion,
      author: hit.author || 'Comunidade',
      enabled: true,
      source: 'catalog',
      sizeKb: 256,
      description: hit.summary || '',
      kind: manageTab === 'installations' ? 'mod' : kindMap[manageTab],
      slug: hit.slug,
      iconUrl: hit.iconUrl,
    };
    if (activeInstance.mods.some((m) => m.id === newMod.id || m.name === newMod.name)) {
      showToast(`"${hit.name}" já está na instância ${activeInstance.name}.`);
      return;
    }
    onSaveInstance({
      ...activeInstance,
      mods: [newMod, ...activeInstance.mods],
    });
    showToast(`"${hit.name}" adicionado em ${activeInstance.name}.`);
  };

  const handleOfflineLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = offlineNickInput.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (cleaned.length < 3 || cleaned.length > 16) {
      setLoginError('Digite um nick de 3 a 16 letras, números ou _.');
      return;
    }
    setLoginError('');
    onAddOfflineAccount(cleaned);
    setOfflineNickInput('');
    setIsLoggedIn(true);
  };

  const handleQuickPlayDefault = (kind: 'release' | 'snapshot') => {
    const targetVer = kind === 'release' ? latestReleaseVer : latestSnapshotVer;
    const tempInst: GameInstance = {
      id: kind === 'release' ? 'classic-latest-release' : 'classic-latest-snapshot',
      name: kind === 'release' ? 'Última Versão' : 'Última Snapshot',
      mcVersion: targetVer,
      loader: 'vanilla',
      loaderVersion: 'Oficial',
      iconId: kind === 'release' ? 'grass' : 'crafting',
      ramMb: 4096,
      jvmArgs: '',
      mods: [],
      playTimeMinutes: 0,
      createdAt: Date.now(),
      source: 'tntxk',
    };
    onPlayInstance(tempInst);
  };

  const dark = prefs.darkTheme;
  const accent = prefs.accent || '#2563eb';
  const surfaceBg = dark ? '#11141d' : '#ffffff';
  const sidebarBg = dark ? '#161a26' : '#f8f9fb';
  const canvasBg = dark ? '#0d1018' : hexToSoftRgba(accent, 0.12);
  const borderCol = dark ? '#252b3d' : '#e5e7eb';
  const textMain = dark ? '#f1f5f9' : '#111827';
  const textMuted = dark ? '#94a3b8' : '#6b7280';
  const inputBg = dark ? '#1e2436' : '#eceef2';

  // Top classic title bar (present on all views)
  const renderTitleBar = () => (
    <header
      className="h-9 px-3 flex items-center justify-between gap-4 border-b select-none shrink-0"
      style={{
        backgroundColor: surfaceBg,
        borderColor: borderCol,
        color: textMain,
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <TnTxkLogo size={18} />
        <span className="text-xs font-semibold tracking-tight whitespace-nowrap truncate">
          TnTxk Clássico <span style={{ color: textMuted }}>v{CURRENT_APP_VERSION}</span>
        </span>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <button
          type="button"
          onClick={onSwitchToModern}
          className="text-xs font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          style={{ color: accent }}
        >
          Abrir TnTxk Novo
        </button>
        <button
          type="button"
          onClick={onOpenDownloadSite}
          className="text-xs font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer hidden sm:inline"
          style={{ color: textMuted }}
        >
          Site de Download
        </button>
      </div>
    </header>
  );

  // ---------------- LOGIN SCREEN (Screenshots #1, #2, #5) ----------------
  if (!isLoggedIn) {
    return (
      <div
        className="h-screen w-screen flex flex-col overflow-hidden"
        style={{ backgroundColor: surfaceBg, color: textMain, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
      >
        {renderTitleBar()}

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Panel */}
          <aside
            className="w-full sm:w-[360px] shrink-0 flex flex-col justify-between p-6 border-r"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <div />

            <div className="space-y-5">
              <div className="text-center">
                <h1 className="text-3xl tracking-tight font-normal" style={{ color: textMain }}>
                  <strong className="font-extrabold">TnTxk</strong> Launcher
                </h1>
                <p className="text-xs mt-1" style={{ color: textMuted }}>
                  Edição Clássica · Criador: luigifgiko
                </p>
              </div>

              {loginMode === 'online' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={onOpenMicrosoftLogin}
                    className="w-full py-3 px-4 rounded-lg text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-opacity hover:opacity-95 cursor-pointer"
                    style={{ backgroundColor: accent }}
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 21 21" aria-hidden="true">
                      <rect x="1" y="1" width="9" height="9" />
                      <rect x="11" y="1" width="9" height="9" />
                      <rect x="1" y="11" width="9" height="9" />
                      <rect x="11" y="11" width="9" height="9" />
                    </svg>
                    <span>Entrar com Microsoft</span>
                  </button>

                  <div
                    className="rounded-lg px-3.5 py-3 text-xs leading-relaxed border"
                    style={{
                      backgroundColor: dark ? '#1a2030' : '#f1f5f9',
                      borderColor: borderCol,
                      color: dark ? '#cbd5e1' : '#334155',
                    }}
                  >
                    Entre com a conta Microsoft que possui <strong>Minecraft: Java Edition</strong> ou use uma conta offline abaixo.
                  </div>
                </div>
              ) : (
                <form onSubmit={handleOfflineLoginSubmit} className="space-y-3">
                  <input
                    type="text"
                    value={offlineNickInput}
                    onChange={(e) => setOfflineNickInput(e.target.value)}
                    placeholder="Nome de Usuário"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none border"
                    style={{
                      backgroundColor: inputBg,
                      borderColor: borderCol,
                      color: textMain,
                    }}
                  />
                  {loginError && (
                    <div className="text-xs text-red-500 font-medium">{loginError}</div>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg text-white text-sm font-semibold transition-opacity hover:opacity-95 cursor-pointer"
                    style={{ backgroundColor: accent }}
                  >
                    Entrar offline
                  </button>
                </form>
              )}

              {/* Saved accounts section (Screenshot #5) */}
              {accounts.length > 0 && (
                <div className="pt-4 border-t space-y-2.5" style={{ borderColor: borderCol }}>
                  <div className="text-xs font-semibold" style={{ color: textMuted }}>
                    Usuários Logados
                  </div>
                  <select
                    value={activeAccount.id}
                    onChange={(e) => onSelectAccount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs font-medium border outline-none cursor-pointer"
                    style={{
                      backgroundColor: inputBg,
                      borderColor: borderCol,
                      color: textMain,
                    }}
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.username} ({acc.type === 'microsoft' ? 'Microsoft' : 'Offline'})
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (accounts.length > 1) {
                          onDeleteAccount(activeAccount.id);
                        } else {
                          showToast('Crie outra conta antes de remover a única ativa.');
                        }
                      }}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: textMuted }}
                    >
                      Sair
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLoggedIn(true)}
                      className="px-4 py-1.5 rounded-md text-white text-xs font-semibold cursor-pointer hover:opacity-95"
                      style={{ backgroundColor: accent }}
                    >
                      Jogar
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setLoginError('');
                  setLoginMode((m) => (m === 'online' ? 'offline' : 'online'));
                }}
                className="inline-flex items-center gap-2 text-xs font-medium hover:underline cursor-pointer"
                style={{ color: textMain }}
              >
                <User className="w-3.5 h-3.5" />
                <span>
                  {loginMode === 'online' ? 'Mudar para modo offline' : 'Mudar para modo online'}
                </span>
              </button>
            </div>
          </aside>

          {/* Right Blurred Landscape Backdrop */}
          <main className="hidden sm:block relative flex-1 overflow-hidden bg-sky-900">
            <img
              src={CLASSIC_BG_URL}
              alt="Paisagem Minecraft de montanhas e floresta"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-105 blur-[3px]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/10" />
            <div className="absolute bottom-3 inset-x-4 text-center text-[10px] tracking-wide text-white/90 font-medium">
              NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
            </div>
          </main>
        </div>

        {notice && (
          <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-lg">
            {notice}
          </div>
        )}
      </div>
    );
  }

  // ---------------- MAIN CLASSIC LAUNCHER (Screenshot #3) ----------------
  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden relative"
      style={{ backgroundColor: canvasBg, color: textMain, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {renderTitleBar()}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar */}
        <aside
          className="w-[238px] shrink-0 flex flex-col border-r"
          style={{ backgroundColor: sidebarBg, borderColor: borderCol }}
        >
          {/* Active Account */}
          <button
            type="button"
            onClick={() => setIsLoggedIn(false)}
            className="p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer hover:opacity-90 border-b"
            style={{ borderColor: borderCol }}
            title="Trocar conta ou ir para tela de login"
          >
            <div
              className="w-10 h-10 rounded flex items-center justify-center shrink-0 overflow-hidden border"
              style={{
                backgroundColor: dark ? '#252b3d' : '#e2e8f0',
                borderColor: borderCol,
              }}
            >
              <TnTxkLogo size={32} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] leading-tight" style={{ color: textMuted }}>
                Logado como
              </div>
              <div className="text-sm font-bold truncate" style={{ color: textMain }}>
                {activeAccount.username}
              </div>
            </div>
          </button>

          {/* Primary Sidebar Links */}
          <div className="p-2 space-y-0.5 border-b" style={{ borderColor: borderCol }}>
            <button
              type="button"
              onClick={() => {
                setDraftPrefs(prefs);
                setSettingsTab('general');
                setOverlay('settings');
              }}
              className="w-full px-2.5 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium cursor-pointer transition-colors hover:bg-black/5"
              style={{ color: textMain }}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Configurações</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setManageTab('installations');
                  setOverlay('manage');
                }}
                className="flex-1 px-2.5 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium cursor-pointer transition-colors hover:bg-black/5 min-w-0"
                style={{ color: textMain }}
              >
                <FolderArchive className="w-4 h-4 shrink-0" />
                <span className="truncate">Gerenciar Instalações</span>
              </button>
              <button
                type="button"
                onClick={openNewInstanceEditor}
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-black/10 shrink-0"
                style={{ color: textMain }}
                title="Nova Instalação"
                aria-label="Nova Instalação"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Striped Installations List */}
          <div className="flex-1 overflow-y-auto">
            {prefs.showDefaultInstallations && (
              <>
                <button
                  type="button"
                  onClick={() => handleQuickPlayDefault('release')}
                  className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left text-xs font-medium cursor-pointer transition-colors hover:bg-black/5"
                  style={{
                    backgroundColor: dark ? 'rgba(255,255,255,0.02)' : '#f3f4f6',
                    color: textMain,
                  }}
                >
                  <InstanceIcon iconId="grass" size={22} />
                  <span className="truncate">Latest Release ({latestReleaseVer})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPlayDefault('snapshot')}
                  className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left text-xs font-medium cursor-pointer transition-colors hover:bg-black/5"
                  style={{
                    backgroundColor: 'transparent',
                    color: textMain,
                  }}
                >
                  <InstanceIcon iconId="crafting" size={22} />
                  <span className="truncate">Latest Snapshot</span>
                </button>
              </>
            )}

            {displayedInstances.map((inst, idx) => {
              const selected = activeInstance?.id === inst.id;
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => onSelectInstance(inst.id)}
                  onDoubleClick={() => onPlayInstance(inst)}
                  className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selected
                      ? accent
                      : idx % 2 === 0
                      ? dark
                        ? 'rgba(255,255,255,0.02)'
                        : '#f3f4f6'
                      : 'transparent',
                    color: selected ? '#ffffff' : textMain,
                  }}
                >
                  <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={22} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{inst.name}</div>
                    <div
                      className="text-[10px] tabular-nums truncate"
                      style={{ color: selected ? 'rgba(255,255,255,0.85)' : textMuted }}
                    >
                      {inst.mcVersion} · {inst.loader}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pinned Play Button */}
          <div className="p-3 border-t space-y-2" style={{ borderColor: borderCol, backgroundColor: sidebarBg }}>
            <button
              type="button"
              onClick={() => {
                if (activeInstance) {
                  onPlayInstance(activeInstance);
                } else {
                  handleQuickPlayDefault('release');
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg text-white font-bold flex flex-col items-center justify-center transition-opacity hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: accent }}
            >
              <span className="text-sm tracking-wide">JOGAR</span>
              <span className="text-[11px] font-medium opacity-90 tabular-nums">
                {activeInstance ? activeInstance.mcVersion : latestReleaseVer}
              </span>
            </button>
          </div>
        </aside>

        {/* Main Center Canvas */}
        <main
          className="flex-1 flex flex-col items-center justify-between p-6 overflow-hidden relative"
          style={{ backgroundColor: canvasBg }}
        >
          {/* Top quiet info cards (replaces SKlauncher warnings with clean TnTxk info) */}
          <div className="w-full max-w-xl flex flex-col items-center gap-2.5 pt-2">
            <div
              className="px-4 py-2.5 rounded-lg border shadow-sm text-xs flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center"
              style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: textMain }}
            >
              <span>
                Você está no <strong>TnTxk Launcher Clássico</strong> · Criador: <strong>luigifgiko</strong>
              </span>
              <button
                type="button"
                onClick={onSwitchToModern}
                className="font-semibold hover:underline cursor-pointer"
                style={{ color: accent }}
              >
                Abrir versão Nova
              </button>
            </div>

            {prefs.showConsoleOnLaunch && (
              <button
                type="button"
                onClick={onOpenConsole}
                className="px-3.5 py-2 rounded-lg border shadow-sm text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: textMain }}
              >
                <Terminal className="w-3.5 h-3.5" style={{ color: accent }} />
                <span>Abrir Console do Launcher</span>
              </button>
            )}
          </div>

          {/* Centered Classic Emblem */}
          <div className="flex flex-col items-center gap-4 my-auto opacity-90">
            <div
              className="w-28 h-28 rounded-2xl flex items-center justify-center border shadow-sm"
              style={{
                backgroundColor: dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.65)',
                borderColor: borderCol,
              }}
            >
              <TnTxkLogo size={84} />
            </div>
            <div className="text-center">
              <div className="text-lg font-bold tracking-tight" style={{ color: textMain }}>
                TnTxk Launcher Clássico
              </div>
              <div className="text-xs tabular-nums" style={{ color: textMuted }}>
                {activeInstance
                  ? `${activeInstance.name} · ${activeInstance.mcVersion} (${activeInstance.loader})`
                  : `Minecraft ${latestReleaseVer}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px]" style={{ color: textMuted }}>
            <button
              type="button"
              onClick={() => setIsLoggedIn(false)}
              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Trocar conta</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenDownloadSite}
              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Baixar atualizações</span>
            </button>
          </div>
        </main>
      </div>

      {/* ---------------- EDIT / NEW INSTALLATION OVERLAY (Screenshot #4) ---------------- */}
      {overlay === 'edit_instance' && (
        <div
          className="fixed inset-0 z-40 flex flex-col"
          style={{ backgroundColor: surfaceBg, color: textMain }}
        >
          {renderTitleBar()}
          <div className="relative flex-1 overflow-y-auto px-6 py-8">
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="absolute top-5 right-6 p-2 rounded-lg hover:bg-black/5 cursor-pointer"
              style={{ color: accent }}
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>

            <form onSubmit={handleSaveEditor} className="max-w-lg mx-auto space-y-6 pb-16">
              <div className="text-center space-y-3">
                <h2 className="text-lg font-bold">
                  {editingInstId ? 'Editar Instalação' : 'Nova Instalação'}
                </h2>
                <div className="flex justify-center">
                  <div
                    className="w-16 h-16 rounded-xl flex items-center justify-center border"
                    style={{ backgroundColor: inputBg, borderColor: borderCol }}
                  >
                    <Box className="w-9 h-9" style={{ color: textMuted }} />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Nome da Instalação</label>
                <input
                  type="text"
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none border"
                  style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium">Versão</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['vanilla', 'forge', 'fabric', 'neoforge'] as ModLoader[]).map((ldr) => {
                    const active = instLoader === ldr;
                    const label =
                      ldr === 'vanilla'
                        ? 'Vanilla'
                        : ldr === 'fabric'
                        ? 'Fabric'
                        : ldr === 'forge'
                        ? 'Forge'
                        : 'NeoForge';
                    return (
                      <button
                        key={ldr}
                        type="button"
                        onClick={() => setInstLoader(ldr)}
                        className="py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                        style={{
                          borderColor: active ? accent : 'transparent',
                          backgroundColor: active ? hexToSoftRgba(accent, 0.12) : inputBg,
                          color: active ? accent : textMain,
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <select
                    value={instVersionType}
                    onChange={(e) => setInstVersionType(e.target.value as 'release' | 'snapshot' | 'all')}
                    className="px-3 py-2.5 rounded-lg text-xs font-medium border outline-none cursor-pointer"
                    style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                  >
                    <option value="release">Lançamento</option>
                    <option value="snapshot">Snapshot</option>
                    <option value="all">Todas</option>
                  </select>

                  <select
                    value={instMcVersion}
                    onChange={(e) => setInstMcVersion(e.target.value)}
                    className="px-3 py-2.5 rounded-lg text-xs font-medium border outline-none cursor-pointer tabular-nums"
                    style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                  >
                    {filteredVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id}
                      </option>
                    ))}
                  </select>
                </div>

                {instLoader !== 'vanilla' && (
                  <div className="pt-1">
                    <label className="block text-[11px] mb-1" style={{ color: textMuted }}>
                      Versão do {instLoader} {loadingLoaders ? '(carregando...)' : ''}
                    </label>
                    <select
                      value={instLoaderVersion}
                      onChange={(e) => setInstLoaderVersion(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs font-medium border outline-none cursor-pointer tabular-nums"
                      style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                    >
                      {loaderVersions.length > 0 ? (
                        loaderVersions.slice(0, 30).map((lv) => (
                          <option key={lv} value={lv}>
                            {lv}
                          </option>
                        ))
                      ) : (
                        <option value={instLoaderVersion}>{instLoaderVersion || 'Estável'}</option>
                      )}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium">Diretório do Jogo</label>
                <ClassicToggle
                  checked={separateGameDir}
                  onChange={setSeparateGameDir}
                  accent={accent}
                  dark={dark}
                  label="Usar pasta separada para esta instância"
                />
                <div
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border"
                  style={{ backgroundColor: inputBg, borderColor: borderCol }}
                >
                  <input
                    type="text"
                    disabled={!separateGameDir}
                    value={separateGameDir ? customGameDir : 'Usar pasta padrão (.tntxk / .minecraft)'}
                    onChange={(e) => setCustomGameDir(e.target.value)}
                    placeholder="Ex: C:\Jogos\Minecraft\Modpack"
                    className="flex-1 bg-transparent text-xs outline-none disabled:opacity-70"
                    style={{ color: textMain }}
                  />
                  <Folder className="w-4 h-4 shrink-0" style={{ color: textMuted }} />
                </div>
              </div>

              <div className="border-t pt-3" style={{ borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => setShowMoreOptions((s) => !s)}
                  className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer"
                  style={{ color: textMain }}
                >
                  {showMoreOptions ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                  <span>Mais Opções</span>
                </button>

                {showMoreOptions && (
                  <div className="mt-4 space-y-4 pl-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span>Memória RAM alocada</span>
                        <span className="font-mono tabular-nums font-semibold">
                          {(instRamMb / 1024).toFixed(1)} GB
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1024}
                        max={16384}
                        step={512}
                        value={instRamMb}
                        onChange={(e) => setInstRamMb(Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: accent }}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs" style={{ color: textMuted }}>
                        Argumentos JVM (opcional)
                      </label>
                      <input
                        type="text"
                        value={instJvmArgs}
                        onChange={(e) => setInstJvmArgs(e.target.value)}
                        placeholder="-XX:+UseG1GC"
                        className="w-full px-3 py-2 rounded-lg text-xs font-mono border outline-none"
                        style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Footer bar */}
              <div
                className="fixed bottom-0 inset-x-0 px-6 py-3 border-t flex items-center justify-between"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              >
                <div>
                  {editingInstId && instances.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteInstance(editingInstId);
                        setOverlay(null);
                        showToast('Instalação removida.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOverlay(null)}
                    className="px-4 py-2 rounded-md text-xs font-semibold cursor-pointer"
                    style={{ color: textMuted }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-md text-white text-xs font-semibold cursor-pointer hover:opacity-95"
                    style={{ backgroundColor: accent }}
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- SETTINGS OVERLAY (Screenshots #6 & #7) ---------------- */}
      {overlay === 'settings' && (
        <div
          className="fixed inset-0 z-40 flex flex-col"
          style={{ backgroundColor: surfaceBg, color: textMain }}
        >
          {renderTitleBar()}
          <div className="px-6 py-3.5 border-b flex items-center justify-between" style={{ borderColor: borderCol }}>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setSettingsTab('general')}
                className={`text-base cursor-pointer ${settingsTab === 'general' ? 'font-bold' : 'font-normal'}`}
                style={{ color: settingsTab === 'general' ? textMain : textMuted }}
              >
                Geral
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('about')}
                className={`text-base cursor-pointer ${settingsTab === 'about' ? 'font-bold' : 'font-normal'}`}
                style={{ color: settingsTab === 'about' ? textMain : textMuted }}
              >
                Sobre
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
              style={{ color: accent }}
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 pb-20">
            {settingsTab === 'general' ? (
              <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-8">
                {/* Column 1 */}
                <div className="space-y-7">
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold">Aparência</h3>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium">Idioma</label>
                      <select
                        value="pt-BR"
                        onChange={() => {}}
                        className="w-full px-3 py-2 rounded-md text-xs font-medium border outline-none"
                        style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                      >
                        <option value="pt-BR">Português (Brasil)</option>
                      </select>
                      <p className="text-[11px]" style={{ color: textMuted }}>
                        Idioma padrão do TnTxk Launcher Clássico.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Cor de Destaque</label>
                      <div className="flex flex-wrap items-center gap-2">
                        {ACCENT_SWATCHES.map((sw) => {
                          const active = draftPrefs.accent === sw.id;
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              onClick={() => setDraftPrefs((p) => ({ ...p, accent: sw.id }))}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer"
                              style={{
                                borderColor: active ? sw.id : borderCol,
                                backgroundColor: active ? hexToSoftRgba(sw.id, 0.12) : inputBg,
                                color: textMain,
                              }}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-sm"
                                style={{ backgroundColor: sw.id }}
                              />
                              <span className="font-mono">{sw.id}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Tema Escuro</label>
                      <ClassicToggle
                        checked={draftPrefs.darkTheme}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, darkTheme: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold">Interface</h3>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium">Ordenação de Instalações</label>
                      <select
                        value={draftPrefs.sortBy}
                        onChange={(e) =>
                          setDraftPrefs((p) => ({
                            ...p,
                            sortBy: e.target.value as ClassicPrefs['sortBy'],
                          }))
                        }
                        className="w-full px-3 py-2 rounded-md text-xs font-medium border outline-none cursor-pointer"
                        style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                      >
                        <option value="name">Ordenar instalações por nome</option>
                        <option value="version">Ordenar por versão do Minecraft</option>
                        <option value="recent">Ordenar por usadas recentemente</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Instalações Padrão</label>
                      <ClassicToggle
                        checked={draftPrefs.showDefaultInstallations}
                        onChange={(v) =>
                          setDraftPrefs((p) => ({ ...p, showDefaultInstallations: v }))
                        }
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Console do Launcher</label>
                      <ClassicToggle
                        checked={draftPrefs.showConsoleOnLaunch}
                        onChange={(v) =>
                          setDraftPrefs((p) => ({ ...p, showConsoleOnLaunch: v }))
                        }
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                    </div>
                  </div>
                </div>

                {/* Column 2 */}
                <div className="space-y-7">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Barra de Título Nativa</label>
                    <ClassicToggle
                      checked={draftPrefs.nativeTitleBar}
                      onChange={(v) => setDraftPrefs((p) => ({ ...p, nativeTitleBar: v }))}
                      accent={draftPrefs.accent}
                      dark={dark}
                    />
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold">Desempenho</h3>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Permitir Argumentos Xmx</label>
                      <ClassicToggle
                        checked={draftPrefs.allowXmxArgs}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, allowXmxArgs: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                      <p className="text-[11px]" style={{ color: textMuted }}>
                        Use apenas se souber o que está configurando!
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Usar GPU Dedicada</label>
                      <ClassicToggle
                        checked={draftPrefs.dedicatedGpu}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, dedicatedGpu: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                      <p className="text-[11px]" style={{ color: textMuted }}>
                        Força o uso da placa de vídeo dedicada no Windows.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold">Recursos</h3>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Discord Rich Presence</label>
                      <ClassicToggle
                        checked={draftPrefs.discordRpc}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, discordRpc: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">DNS Override</label>
                      <ClassicToggle
                        checked={draftPrefs.dnsOverride}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, dnsOverride: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                      <p className="text-[11px]" style={{ color: textMuted }}>
                        Otimiza resolução de nomes para melhorar a conexão.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Forçar Modo LAN Offline</label>
                      <ClassicToggle
                        checked={draftPrefs.forceLanOffline}
                        onChange={(v) => setDraftPrefs((p) => ({ ...p, forceLanOffline: v }))}
                        accent={draftPrefs.accent}
                        dark={dark}
                      />
                      <p className="text-[11px]" style={{ color: textMuted }}>
                        Permite amigos com conta offline entrarem no mundo LAN.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium">Ordem de Skin</label>
                      <select
                        value={draftPrefs.skinOrder}
                        onChange={(e) =>
                          setDraftPrefs((p) => ({
                            ...p,
                            skinOrder: e.target.value as ClassicPrefs['skinOrder'],
                          }))
                        }
                        className="w-full px-3 py-2 rounded-md text-xs font-medium border outline-none cursor-pointer"
                        style={{ backgroundColor: inputBg, borderColor: borderCol, color: textMain }}
                      >
                        <option value="server_tntxk_mojang">Servidor → TnTxk → Mojang</option>
                        <option value="tntxk_mojang_server">TnTxk → Mojang → Servidor</option>
                        <option value="mojang_only">Somente Mojang</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-lg mx-auto py-8 text-center space-y-4">
                <div className="flex justify-center">
                  <TnTxkLogo size={64} />
                </div>
                <h3 className="text-xl font-bold">TnTxk Launcher Clássico</h3>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  Versão <strong>v{CURRENT_APP_VERSION}</strong> · Criador: <strong>luigifgiko</strong>
                  <br />
                  Edição leve e direta para quem prefere o visual clássico. Suas contas e instâncias são compartilhadas automaticamente com o TnTxk Novo.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onSwitchToModern}
                    className="px-4 py-2 rounded-md text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    style={{ backgroundColor: accent }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Abrir TnTxk Novo</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDownloadSite}
                    className="px-4 py-2 rounded-md border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: borderCol, color: textMain }}
                  >
                    Ir para Site de Download
                  </button>
                </div>
              </div>
            )}
          </div>

          <div
            className="fixed bottom-0 inset-x-0 px-6 py-3 border-t flex items-center justify-end gap-2"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="px-4 py-2 rounded-md text-xs font-semibold cursor-pointer"
              style={{ color: textMuted }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                setPrefs(draftPrefs);
                setOverlay(null);
                showToast('Configurações salvas.');
              }}
              className="px-5 py-2 rounded-md text-white text-xs font-semibold cursor-pointer hover:opacity-95"
              style={{ backgroundColor: draftPrefs.accent }}
            >
              Salvar
            </button>
          </div>
        </div>
      )}

      {/* ---------------- MANAGE INSTALLATIONS & CONTENT OVERLAY (Screenshot #8) ---------------- */}
      {overlay === 'manage' && (
        <div
          className="fixed inset-0 z-40 flex flex-col"
          style={{ backgroundColor: surfaceBg, color: textMain }}
        >
          {renderTitleBar()}
          <div className="px-6 py-3.5 border-b flex items-center justify-between gap-4 overflow-x-auto" style={{ borderColor: borderCol }}>
            <div className="flex items-center gap-5 shrink-0">
              {(
                [
                  { id: 'installations', label: 'Instalações' },
                  { id: 'modpacks', label: 'Modpacks' },
                  { id: 'mods', label: 'Mods' },
                  { id: 'resourcepacks', label: 'Pacotes de Recursos' },
                  { id: 'shaders', label: 'Sombreadores' },
                  { id: 'maps', label: 'Mapas' },
                  { id: 'datapacks', label: 'Data Packs' },
                ] as { id: ManageTab; label: string }[]
              ).map((tab) => {
                const active = manageTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setManageTab(tab.id);
                      setSearchQuery('');
                    }}
                    className={`text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'font-bold' : 'font-normal'
                    }`}
                    style={{ color: active ? textMain : textMuted }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: accent }}
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {manageTab === 'installations' ? (
              <div className="max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={openNewInstanceEditor}
                    className="inline-flex items-center gap-2 text-xs font-semibold hover:opacity-80 cursor-pointer"
                    style={{ color: textMain }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nova Instalação</span>
                  </button>

                  <input
                    ref={mrpackInputRef}
                    type="file"
                    accept=".mrpack,.zip"
                    onChange={(e) => void handleImportClassicMrpack(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={mrpackBusy}
                    onClick={() => mrpackInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-semibold hover:opacity-85 disabled:opacity-50 cursor-pointer"
                    style={{ borderColor: borderCol, color: textMain }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{mrpackBusy ? 'Processando...' : 'Importar .mrpack'}</span>
                  </button>
                </div>

                <div className="divide-y border-t border-b" style={{ borderColor: borderCol }}>
                  {prefs.showDefaultInstallations && (
                    <>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <InstanceIcon iconId="grass" size={32} />
                          <div>
                            <div className="text-sm font-semibold">Latest Release</div>
                            <div className="text-xs tabular-nums" style={{ color: textMuted }}>
                              {latestReleaseVer} · Vanilla
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickPlayDefault('release')}
                          className="px-3.5 py-1.5 rounded-md text-white text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: accent }}
                        >
                          Jogar
                        </button>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <InstanceIcon iconId="crafting" size={32} />
                          <div>
                            <div className="text-sm font-semibold">Latest Snapshot</div>
                            <div className="text-xs tabular-nums" style={{ color: textMuted }}>
                              {latestSnapshotVer} · Snapshot
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickPlayDefault('snapshot')}
                          className="px-3.5 py-1.5 rounded-md text-white text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: accent }}
                        >
                          Jogar
                        </button>
                      </div>
                    </>
                  )}

                  {displayedInstances.map((inst) => (
                    <div key={inst.id} className="py-3 flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => openEditInstanceEditor(inst)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer hover:opacity-80"
                      >
                        <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={32} />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{inst.name}</div>
                          <div className="text-xs tabular-nums" style={{ color: textMuted }}>
                            {inst.mcVersion} · {inst.loader} · {inst.mods.length} mod(s)
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={mrpackBusy}
                          onClick={() => void handleExportClassicMrpack(inst)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer disabled:opacity-50 hover:opacity-85"
                          style={{ borderColor: borderCol, color: textMain }}
                          title="Exportar instância (.mrpack) para compartilhar"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Exportar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditInstanceEditor(inst)}
                          className="px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                          style={{ borderColor: borderCol, color: textMain }}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectInstance(inst.id);
                            onPlayInstance(inst);
                          }}
                          className="px-3.5 py-1.5 rounded-md text-white text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: accent }}
                        >
                          Jogar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-4xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border flex-1 min-w-[220px]"
                    style={{ backgroundColor: inputBg, borderColor: borderCol }}
                  >
                    <Search className="w-4 h-4 shrink-0" style={{ color: textMuted }} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Buscar em ${manageTab}...`}
                      className="flex-1 bg-transparent text-xs outline-none"
                      style={{ color: textMain }}
                    />
                  </div>
                  <div className="text-xs" style={{ color: textMuted }}>
                    Instalando em: <strong style={{ color: textMain }}>{activeInstance?.name || 'Nenhuma'}</strong>
                  </div>
                </div>

                {searchLoading ? (
                  <div className="py-12 text-center text-xs" style={{ color: textMuted }}>
                    Carregando resultados reais do Modrinth e CurseForge...
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-12 text-center text-xs" style={{ color: textMuted }}>
                    Nenhum resultado encontrado para essa busca.
                  </div>
                ) : (
                  <div className="divide-y border-t border-b" style={{ borderColor: borderCol }}>
                    {searchResults.map((hit) => {
                      const installed = Boolean(
                        activeInstance?.mods.some((m) => m.id === hit.id || m.name === hit.name)
                      );
                      return (
                        <div key={hit.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {hit.iconUrl ? (
                              <img
                                src={hit.iconUrl}
                                alt={hit.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover shrink-0 bg-slate-200"
                              />
                            ) : (
                              <div
                                className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                                style={{ backgroundColor: inputBg }}
                              >
                                <Box className="w-5 h-5" style={{ color: textMuted }} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{hit.name}</div>
                              <div className="text-xs truncate" style={{ color: textMuted }}>
                                {hit.summary}
                              </div>
                              <div className="text-[11px] tabular-nums" style={{ color: textMuted }}>
                                por {hit.author} · {formatDownloads(hit.downloads)} downloads
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!activeInstance || installed}
                            onClick={() => handleInstallCatalogItem(hit)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                            style={{
                              backgroundColor: installed ? inputBg : accent,
                              color: installed ? textMuted : '#ffffff',
                            }}
                          >
                            {installed ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Instalado</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5" />
                                <span>Instalar</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-lg">
          {notice}
        </div>
      )}
    </div>
  );
};
