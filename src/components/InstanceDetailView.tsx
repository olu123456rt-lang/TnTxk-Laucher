import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  MoreVertical,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getRequiredJavaVersion, LOADER_INFO } from '../data/launcherCatalog';
import { ContentKind, GameInstance, InstalledMod } from '../types/launcher';
import {
  DeleteDiskContentResult,
  lookupMissingModIcons,
  normalizeModFileKey,
  ScannedLocalContentItem,
  ScanInstanceContentResult,
  sanitizeInstanceFolderName,
} from '../utils/localModsSync';
import { generateWindowsDesktopInstallerBatch } from '../utils/powershellGenerator';
import { CURRENT_APP_VERSION } from '../version';
import { InstanceIcon } from './InstanceIcon';

type DetailMainTab = 'content' | 'worlds' | 'gallery' | 'files';
type DetailContentKind = 'mod' | 'resourcepack' | 'shader' | 'datapack';

interface InstanceDetailViewProps {
  instance: GameInstance;
  isRunning: boolean;
  javaInstalled: boolean;
  isWindowsHost: boolean;
  localExecutorConnected: boolean;
  executorOutdatedHint?: boolean;
  onScanLocalContent: (inst: GameInstance) => Promise<ScanInstanceContentResult>;
  onToggleDiskContent: (inst: GameInstance, item: InstalledMod, nextEnabled: boolean) => void;
  onDeleteDiskContent: (inst: GameInstance, item: InstalledMod) => Promise<DeleteDiskContentResult>;
  onImportFromMcMods: (inst: GameInstance, fileNames: string[]) => Promise<boolean>;
  onOpenInstanceFolder: (
    inst: GameInstance,
    subfolder: 'root' | 'mods' | 'resourcepacks' | 'shaderpacks' | 'datapacks' | 'saves' | 'screenshots'
  ) => Promise<boolean>;
  onBack: () => void;
  onPlay: (inst: GameInstance) => void;
  onEdit: (inst: GameInstance) => void;
  onDelete: (inst: GameInstance) => void;
  onDuplicate: (inst: GameInstance) => void;
  onExportMrpack?: (inst: GameInstance) => void;
  exportingMrpack?: boolean;
  onUpdateInstance: (updated: GameInstance) => void;
  onOpenContentHub: (kind: ContentKind, searchQuery?: string) => void;
  onOpenConsole: () => void;
  onOpenAmigos: () => void;
}

function formatLastPlayed(ts?: number): string {
  if (!ts) return 'Nunca';
  const now = new Date();
  const date = new Date(ts);
  const diffDays = Math.floor((now.setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  if (diffDays <= 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatPlaytime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export const InstanceDetailView: React.FC<InstanceDetailViewProps> = ({
  instance,
  isRunning,
  javaInstalled,
  isWindowsHost,
  localExecutorConnected,
  executorOutdatedHint = false,
  onScanLocalContent,
  onToggleDiskContent,
  onDeleteDiskContent,
  onImportFromMcMods,
  onOpenInstanceFolder,
  onBack,
  onPlay,
  onEdit,
  onDelete,
  onDuplicate,
  onExportMrpack,
  exportingMrpack = false,
  onUpdateInstance,
  onOpenContentHub,
  onOpenConsole,
  onOpenAmigos,
}) => {
  const [mainTab, setMainTab] = useState<DetailMainTab>('content');
  const [contentSubTab, setContentSubTab] = useState<DetailContentKind>('mod');
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [scanningDisk, setScanningDisk] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [executorOutdated, setExecutorOutdated] = useState(false);
  const [mcFallbackItems, setMcFallbackItems] = useState<ScannedLocalContentItem[]>([]);
  const [importingMc, setImportingMc] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [detectedModsDir, setDetectedModsDir] = useState<string | null>(null);
  const [brokenIcons, setBrokenIcons] = useState<Record<string, boolean>>({});
  const iconLookedUpKeysRef = React.useRef<Set<string>>(new Set());

  const reqJava = getRequiredJavaVersion(instance.mcVersion);
  const canScanDisk = isWindowsHost || localExecutorConnected;

  const instanceRef = React.useRef(instance);
  instanceRef.current = instance;

  const runDiskScan = useCallback(
    async (manual = false) => {
      if (!canScanDisk) {
        if (manual) {
          setScanMessage(
            'Conecte o TnTxk Launcher Desktop (Windows) para detectar arquivos da pasta automaticamente, ou arraste o .jar/.zip aqui.'
          );
        }
        return;
      }
      const currentInst = instanceRef.current;
      setScanningDisk(true);
      try {
        const res = await onScanLocalContent(currentInst);
        if (!res.supported) {
          setExecutorOutdated(true);
          if (manual) {
            setScanMessage(
              res.error ||
                'Seu conector local é antigo. Baixe o instalador atualizado (v2.3.7+) para reconhecer mods colados na pasta.'
            );
          }
          return;
        }
        setExecutorOutdated(false);
        if (res.modsDir) setDetectedModsDir(res.modsDir);
        setMcFallbackItems(res.mcFallbackItems || []);
        if (res.ok) {
          if (manual) {
            setScanMessage(
              `Pasta verificada: ${res.items.length} arquivo(s) encontrado(s)${
                res.mcFallbackItems.length > 0
                  ? ` · +${res.mcFallbackItems.length} em .minecraft\\mods`
                  : ''
              }.`
            );
          }
        } else if (manual && res.error) {
          setScanMessage(res.error);
        }
      } finally {
        setScanningDisk(false);
      }
    },
    [canScanDisk, onScanLocalContent]
  );

  // Auto-scan when opening the instance, switching bridge status, or returning to window
  useEffect(() => {
    if (!canScanDisk) return;
    void runDiskScan(false);
    const onFocus = () => void runDiskScan(false);
    const onVis = () => {
      if (document.visibilityState === 'visible') void runDiskScan(false);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [canScanDisk, instance.id, runDiskScan]);

  // Also look up covers on Modrinth for existing local mods missing iconUrl (even before re-scanning)
  useEffect(() => {
    const missing = instance.mods.filter((m) => {
      if (m.iconUrl || (m.kind || 'mod') !== 'mod') return false;
      const key = `${instance.id}::${normalizeModFileKey(m.fileName)}`;
      if (iconLookedUpKeysRef.current.has(key)) return false;
      return true;
    });
    if (missing.length === 0) return;
    missing.forEach((m) => iconLookedUpKeysRef.current.add(`${instance.id}::${normalizeModFileKey(m.fileName)}`));

    let cancelled = false;
    void lookupMissingModIcons(
      missing.map((m) => ({
        fileName: m.fileName,
        name: m.name,
        modId: m.slug || '',
        kind: m.kind || 'mod',
        iconUrl: m.iconUrl,
      }))
    ).then((iconMap) => {
      if (cancelled) return;
      const normMap = new Map<
        string,
        { iconUrl?: string; title?: string; description?: string; slug?: string }
      >();
      for (const [k, v] of Object.entries(iconMap || {})) {
        if (v?.iconUrl) normMap.set(normalizeModFileKey(k), v);
      }
      if (normMap.size === 0) return;
      const latest = instanceRef.current;
      let changed = false;
      const nextMods = latest.mods.map((mod) => {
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
      if (changed) {
        onUpdateInstance({ ...latest, mods: nextMods });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [instance.id, instance.mods, onUpdateInstance]);

  const categorized = useMemo(() => {
    const mods: InstalledMod[] = [];
    const resourcepacks: InstalledMod[] = [];
    const shaders: InstalledMod[] = [];
    const datapacks: InstalledMod[] = [];

    for (const item of instance.mods) {
      const lower = item.fileName.replace(/\.disabled$/i, '').toLowerCase();
      if (item.kind === 'resourcepack' || (lower.endsWith('.zip') && !item.kind)) {
        resourcepacks.push(item);
      } else if (item.kind === 'shader') {
        shaders.push(item);
      } else if (item.kind === 'datapack' || lower.includes('datapack')) {
        datapacks.push(item);
      } else {
        mods.push(item);
      }
    }

    return { mod: mods, resourcepack: resourcepacks, shader: shaders, datapack: datapacks };
  }, [instance.mods]);

  const currentItems = useMemo(() => {
    const list = categorized[contentSubTab] || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.fileName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    );
  }, [categorized, contentSubTab, searchQuery]);

  const handleToggleItem = (modId: string) => {
    const target = instance.mods.find((m) => m.id === modId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    const baseNoDis = target.fileName.replace(/\.disabled$/i, '');
    const nextFileName = nextEnabled ? baseNoDis : `${baseNoDis}.disabled`;

    onUpdateInstance({
      ...instance,
      mods: instance.mods.map((m) =>
        m.id === modId ? { ...m, enabled: nextEnabled, fileName: nextFileName } : m
      ),
    });
    if (canScanDisk) {
      onToggleDiskContent(instance, target, nextEnabled);
    }
  };

  const handleDeleteItem = async (modId: string) => {
    const target = instance.mods.find((m) => m.id === modId);
    if (!target) return;
    if (canScanDisk) {
      const delRes = await onDeleteDiskContent(instance, target);
      if (delRes.deleted) {
        onUpdateInstance({
          ...instanceRef.current,
          mods: instanceRef.current.mods.filter((m) => m.id !== modId),
        });
        setSelectedIds((prev) => prev.filter((id) => id !== modId));
        setScanMessage(`Arquivo "${target.fileName}" apagado da pasta do Windows.`);
      } else {
        const msg = delRes.error || 'Não foi possível apagar o arquivo da pasta.';
        if (executorOutdatedHint || executorOutdated) {
          setScanMessage(`${msg} Atualize o conector Windows para v${CURRENT_APP_VERSION} no botão amarelo acima.`);
        } else {
          setScanMessage(msg);
          if (msg.toLowerCase().includes('não encontrado')) {
            onUpdateInstance({
              ...instanceRef.current,
              mods: instanceRef.current.mods.filter((m) => m.id !== modId),
            });
            setSelectedIds((prev) => prev.filter((id) => id !== modId));
          }
        }
      }
      return;
    }
    onUpdateInstance({
      ...instance,
      mods: instance.mods.filter((m) => m.id !== modId),
    });
    setSelectedIds((prev) => prev.filter((id) => id !== modId));
  };

  const handleBulkToggle = (enable: boolean) => {
    if (selectedIds.length === 0) return;
    const targets = instance.mods.filter((m) => selectedIds.includes(m.id));
    onUpdateInstance({
      ...instance,
      mods: instance.mods.map((m) => {
        if (!selectedIds.includes(m.id)) return m;
        const baseNoDis = m.fileName.replace(/\.disabled$/i, '');
        return { ...m, enabled: enable, fileName: enable ? baseNoDis : `${baseNoDis}.disabled` };
      }),
    });
    if (canScanDisk) {
      targets.forEach((t) => onToggleDiskContent(instance, t, enable));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const targets = instance.mods.filter((m) => selectedIds.includes(m.id));
    if (canScanDisk) {
      let deletedCount = 0;
      const failedNames: string[] = [];
      const removedIds = new Set<string>();
      for (const t of targets) {
        const delRes = await onDeleteDiskContent(instance, t);
        if (delRes.deleted || (delRes.error || '').toLowerCase().includes('não encontrado')) {
          removedIds.add(t.id);
          if (delRes.deleted) deletedCount += 1;
        } else {
          failedNames.push(t.name);
        }
      }
      if (removedIds.size > 0) {
        onUpdateInstance({
          ...instanceRef.current,
          mods: instanceRef.current.mods.filter((m) => !removedIds.has(m.id)),
        });
      }
      setSelectedIds([]);
      if (failedNames.length > 0) {
        setScanMessage(
          `Não foi possível apagar ${failedNames.join(', ')} (feche o Minecraft se estiver aberto ou atualize o conector para v${CURRENT_APP_VERSION}).`
        );
      } else {
        setScanMessage(`${deletedCount} arquivo(s) apagado(s) da pasta do Windows.`);
      }
      return;
    }
    onUpdateInstance({
      ...instance,
      mods: instance.mods.filter((m) => !selectedIds.includes(m.id)),
    });
    setSelectedIds([]);
  };

  const addLocalFilesToState = (files: File[]) => {
    const validFiles = files.filter((f) => /\.(jar|zip)(\.disabled)?$/i.test(f.name));
    if (validFiles.length === 0) return;

    const kindMap: Record<DetailContentKind, ContentKind> = {
      mod: 'mod',
      resourcepack: 'resourcepack',
      shader: 'shader',
      datapack: 'datapack',
    };

    const existingKeys = new Set(
      instance.mods.map((m) => m.fileName.replace(/\.disabled$/i, '').toLowerCase())
    );

    const additions: InstalledMod[] = validFiles
      .filter((file) => !existingKeys.has(file.name.replace(/\.disabled$/i, '').toLowerCase()))
      .map((file, idx) => {
        const isDisabled = /\.disabled$/i.test(file.name);
        const cleanName = file.name.replace(/\.disabled$/i, '').replace(/\.(jar|zip)$/i, '');
        const isZip = file.name.replace(/\.disabled$/i, '').toLowerCase().endsWith('.zip');
        const resolvedKind: ContentKind =
          isZip && contentSubTab === 'mod' ? 'resourcepack' : kindMap[contentSubTab];

        return {
          id: `local-${Date.now()}-${idx}`,
          name: cleanName,
          fileName: file.name,
          version: instance.mcVersion,
          author: 'Arquivo local',
          enabled: !isDisabled,
          source: 'local',
          sizeKb: Math.max(1, Math.round(file.size / 1024)),
          description: `Adicionado manualmente na instância (${file.name}).`,
          kind: resolvedKind,
        };
      });

    if (additions.length === 0) {
      setScanMessage('Esse arquivo já está listado nesta instância.');
      return;
    }

    onUpdateInstance({
      ...instance,
      mods: [...additions, ...instance.mods],
    });
    setScanMessage(`${additions.length} arquivo(s) local(is) adicionado(s) à lista.`);
  };

  const handleUploadLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addLocalFilesToState(files);
    e.target.value = '';
  };

  const handleImportMcMods = async () => {
    if (mcFallbackItems.length === 0) return;
    setImportingMc(true);
    try {
      const ok = await onImportFromMcMods(
        instance,
        mcFallbackItems.map((m) => m.fileName)
      );
      if (ok) {
        setScanMessage(`${mcFallbackItems.length} mod(s) importado(s) de .minecraft\\mods.`);
        setMcFallbackItems([]);
        await runDiskScan(false);
      } else {
        setScanMessage('Não foi possível copiar os mods de .minecraft\\mods agora.');
      }
    } finally {
      setImportingMc(false);
    }
  };

  const instanceFolderName = sanitizeInstanceFolderName(instance.name);
  const windowsPath = instance.skGameDir || `%APPDATA%\\.tntxk\\instances\\${instanceFolderName}`;
  const subFolderForTab: 'mods' | 'resourcepacks' | 'shaderpacks' | 'datapacks' =
    contentSubTab === 'shader'
      ? 'shaderpacks'
      : contentSubTab === 'resourcepack'
        ? 'resourcepacks'
        : contentSubTab === 'datapack'
          ? 'datapacks'
          : 'mods';

  const subTabs: { id: DetailContentKind; label: string; count: number }[] = [
    { id: 'mod', label: 'Mods', count: categorized.mod.length },
    { id: 'resourcepack', label: 'Pacotes de recursos', count: categorized.resourcepack.length },
    { id: 'shader', label: 'Shaders', count: categorized.shader.length },
    { id: 'datapack', label: 'Pacotes de dados', count: categorized.datapack.length },
  ];

  const addKindTarget: ContentKind =
    contentSubTab === 'shader'
      ? 'shader'
      : contentSubTab === 'resourcepack'
        ? 'resourcepack'
        : contentSubTab === 'datapack'
          ? 'datapack'
          : 'mod';

  return (
    <div className="tntxk-3d-enter space-y-5">
      {/* Top Back Action */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>
      </div>

      {/* Hero Instance Summary Card matching SKlauncher screenshot */}
      <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] overflow-visible">
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
              <InstanceIcon iconId={instance.iconId} customUrl={instance.customIconDataUrl} size={48} />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] tabular-nums">
                <span className="text-[var(--accent)] font-semibold">{LOADER_INFO[instance.loader].label}</span>
                <span>|</span>
                <span>MC {instance.mcVersion}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight truncate">
                {instance.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onExportMrpack && (
              <button
                type="button"
                disabled={exportingMrpack}
                onClick={() => onExportMrpack(instance)}
                className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-3 rounded-xl text-amber-100 text-xs sm:text-sm font-semibold whitespace-nowrap disabled:opacity-60 cursor-pointer"
                title="Exportar instância pronta (.mrpack) com mods, versão, configurações e ícone"
              >
                <Share2 className="w-4 h-4 text-[#f5d28a]" />
                <span>{exportingMrpack ? 'Exportando...' : 'Exportar .mrpack'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onPlay(instance)}
              className="inline-flex items-center gap-2.5 px-7 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-bold shadow-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isRunning ? 'Console / Aberto' : 'Jogar'}</span>
            </button>
          </div>
        </div>

        {/* Metadata Strip matching screenshot */}
        <div className="border-t border-[var(--border-hairline)] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] bg-[var(--bg-elevated)]/30 rounded-b-2xl">
          <div className="px-4 py-3">
            <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              STATUS
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
              {isRunning ? 'Executando agora' : 'Pronto para jogar'}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              ÚLTIMA VEZ JOGADO
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
              {formatLastPlayed(instance.lastPlayedAt)}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              TEMPO DE JOGO
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)] font-mono tabular-nums mt-0.5">
              {formatPlaytime(instance.playTimeMinutes)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEdit(instance)}
            className="px-4 py-3 flex flex-col items-center justify-center gap-1 hover:bg-white/[0.04] transition-colors text-center"
          >
            <Settings className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Configurações da Instância
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="w-full h-full px-4 py-3 flex flex-col items-center justify-center gap-1 hover:bg-white/[0.04] transition-colors text-center rounded-br-2xl"
            >
              <MoreVertical className="w-4 h-4 text-[var(--text-secondary)]" />
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">Mais</span>
            </button>

            {moreMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMoreMenuOpen(false)} />
                <div className="absolute right-2 top-full mt-1.5 w-48 rounded-xl launcher-island-solid border border-[var(--border-strong)] shadow-2xl p-1.5 z-40 space-y-0.5">
                  {onExportMrpack && (
                    <button
                      type="button"
                      disabled={exportingMrpack}
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onExportMrpack(instance);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-amber-200 hover:bg-amber-400/10 text-left disabled:opacity-50"
                    >
                      <Share2 className="w-3.5 h-3.5 text-amber-300" />
                      Exportar (.mrpack)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onDuplicate(instance);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--text-primary)] hover:bg-white/[0.06] text-left"
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    Duplicar instância
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onOpenConsole();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--text-primary)] hover:bg-white/[0.06] text-left"
                  >
                    <Terminal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    Console e .bat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onDelete(instance);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Apagar instância
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Primary Section Tabs matching screenshot */}
      <div className="border-b border-[var(--border-hairline)] flex items-center gap-6 overflow-x-auto">
        {[
          { id: 'content' as const, label: 'Conteúdo', icon: Package },
          { id: 'worlds' as const, label: 'Mundos', icon: Globe },
          { id: 'gallery' as const, label: 'Galeria', icon: ImageIcon },
          { id: 'files' as const, label: 'Ficheiros', icon: FolderOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mainTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMainTab(tab.id)}
              className={`inline-flex items-center gap-2 pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[var(--accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent)]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {mainTab === 'content' && (
        <div className="space-y-4">
          {/* Sub-tabs + Search + + Adicionar Toolbar matching screenshot */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBulkMode((v) => !v);
                  setSelectedIds([]);
                }}
                title="Selecionar vários"
                className={`p-2 rounded-xl border transition-colors ${
                  bulkMode
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
              </button>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)]">
                {subTabs.map((st) => {
                  const active = contentSubTab === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setContentSubTab(st.id);
                        setSelectedIds([]);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--text-primary)]'
                          : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{st.label}</span>
                      {st.count > 0 && (
                        <span className="text-[11px] font-mono tabular-nums text-[var(--accent)]">
                          ({st.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
              <div className="relative min-w-[200px] flex-1 sm:w-60">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Procurar ${contentSubTab === 'mod' ? 'mods instalados' : 'itens'}...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] focus:border-[var(--accent-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              <label
                title="Adicionar arquivo .jar ou .zip baixado da internet"
                className="p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <input
                  type="file"
                  multiple
                  accept=".jar,.zip,.disabled"
                  onChange={handleUploadLocalFile}
                  className="hidden"
                />
              </label>

              {canScanDisk && (
                <button
                  type="button"
                  onClick={() => void onOpenInstanceFolder(instance, subFolderForTab)}
                  title={`Abrir pasta ${subFolderForTab} no Windows`}
                  className="p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <FolderOpen className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  void runDiskScan(true);
                }}
                disabled={scanningDisk}
                title="Escanear pasta local e atualizar lista"
                className="p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${scanningDisk ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => onOpenContentHub(addKindTarget)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar</span>
              </button>
            </div>
          </div>

          {scanMessage && (
            <div className="px-4 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
              <span>{scanMessage}</span>
              <button
                type="button"
                onClick={() => setScanMessage(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] font-semibold shrink-0"
              >
                Fechar
              </button>
            </div>
          )}

          {(executorOutdated || executorOutdatedHint) && (
            <div className="px-4 py-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-200 leading-relaxed max-w-2xl">
                Seu conector do Windows está desatualizado (sem a correção de apagar mods da pasta e ler capas embutidas nos .jar). Clique ao lado para baixar o atualizador <strong>v{CURRENT_APP_VERSION}</strong> (ele fecha o conector antigo e ativa o novo automaticamente).
              </div>
              <button
                type="button"
                onClick={() => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
                  const bat = generateWindowsDesktopInstallerBatch(origin, 'modern');
                  const blob = new Blob([bat], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `Instalar-TnTxk-Launcher-v${CURRENT_APP_VERSION}.bat`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  setScanMessage(
                    `Instalar-TnTxk-Launcher-v${CURRENT_APP_VERSION}.bat baixado! Abra o arquivo para reiniciar o conector novo.`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Atualizar conector (v{CURRENT_APP_VERSION})</span>
              </button>
            </div>
          )}

          {mcFallbackItems.length > 0 && contentSubTab === 'mod' && (
            <div className="px-4 py-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[var(--text-primary)] leading-relaxed">
                Encontramos <strong>{mcFallbackItems.length} mod(s)</strong> soltos em{' '}
                <span className="font-mono">%APPDATA%\.minecraft\mods</span> que ainda não estão nesta instância.
              </div>
              <button
                type="button"
                disabled={importingMc}
                onClick={() => void handleImportMcMods()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{importingMc ? 'Importando...' : 'Importar para esta instância'}</span>
              </button>
            </div>
          )}

          {bulkMode && selectedIds.length > 0 && (
            <div className="px-4 py-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {selectedIds.length} item(ns) selecionado(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBulkToggle(true)}
                  className="px-3 py-1 rounded-lg bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  Ativar
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkToggle(false)}
                  className="px-3 py-1 rounded-lg bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Desativar
                </button>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="px-3 py-1 rounded-lg bg-red-600/80 hover:bg-red-500 text-xs font-semibold text-white"
                >
                  Remover
                </button>
              </div>
            </div>
          )}

          {/* Installed Items List with Drag & Drop */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFiles(true);
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFiles(false);
              addLocalFilesToState(Array.from(e.dataTransfer.files || []));
            }}
            className={`rounded-2xl transition-colors ${
              isDraggingFiles ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]' : ''
            }`}
          >
          {currentItems.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[var(--accent)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Nenhum item encontrado em {subTabs.find((t) => t.id === contentSubTab)?.label}
              </div>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Clique em <strong>+ Adicionar</strong> para baixar direto do Modrinth compatível com{' '}
                {LOADER_INFO[instance.loader].label} {instance.mcVersion}, cole seu arquivo na pasta{' '}
                <span className="font-mono text-[var(--text-secondary)]">{detectedModsDir || `${windowsPath}\\${subFolderForTab}`}</span> e clique em atualizar, ou arraste o <strong>.jar</strong> aqui.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenContentHub(addKindTarget)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  Explorar Central de Conteúdo
                </button>
                {canScanDisk && (
                  <button
                    type="button"
                    onClick={() => void runDiskScan(true)}
                    disabled={scanningDisk}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanningDisk ? 'animate-spin' : ''}`} />
                    Escanear pasta
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              {currentItems.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`px-4 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                      item.enabled ? 'hover:bg-white/[0.02]' : 'opacity-60 hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {bulkMode && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIds((prev) =>
                              prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                            )
                          }
                          className="text-[var(--accent)] shrink-0"
                        >
                          {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[var(--text-muted)]" />}
                        </button>
                      )}

                      <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] overflow-hidden flex items-center justify-center shrink-0">
                        {item.iconUrl && !brokenIcons[item.id] ? (
                          <img
                            src={item.iconUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={() => setBrokenIcons((prev) => ({ ...prev, [item.id]: true }))}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-[var(--accent)]" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                            {item.name}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            {item.version || instance.mcVersion}
                          </span>
                          {item.source === 'local' && (
                            <span className="text-[11px] font-medium text-sky-400">
                              · Pasta local
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {item.description || item.fileName}
                          {item.sizeKb ? ` · ${item.sizeKb} KB` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenContentHub(addKindTarget, item.name)}
                        title="Buscar atualizações na Central de Conteúdo"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>

                      {/* Accent Toggle Switch matching screenshot */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.enabled}
                        onClick={() => handleToggleItem(item.id)}
                        title={item.enabled ? 'Desativar' : 'Ativar'}
                        className={`relative w-10 h-5 rounded-full transition-colors ${
                          item.enabled ? 'bg-[var(--accent)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-strong)]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                            item.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        title="Remover da instância"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      )}

      {mainTab === 'worlds' && (
        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Mundos Locais & LAN Offline</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Seus mapas salvos de <span className="font-mono text-[var(--text-primary)]">{instance.name}</span> ficam na pasta{' '}
                <span className="font-mono">{windowsPath}\saves</span>.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAmigos}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Configurar Amigos / LAN
              </button>
              <button
                type="button"
                onClick={() => onPlay(instance)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Abrir Jogo
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">Jogar com amigo pelo seu mundo (sem conta Microsoft):</div>
            <p>
              Abra o mundo no jogo, aperte <span className="font-mono text-[var(--text-primary)]">T</span> e digite{' '}
              <code className="font-mono text-[var(--accent)]">/publish true survival 25565</code> (ou instale o mod{' '}
              <strong>e4mc</strong> na aba Conteúdo).
            </p>
          </div>
        </div>
      )}

      {mainTab === 'gallery' && (
        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-8 text-center space-y-3">
          <ImageIcon className="w-9 h-9 text-[var(--accent)] mx-auto" />
          <div className="text-sm font-bold text-[var(--text-primary)]">Galeria de Capturas (F2)</div>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            As capturas tiradas com a tecla <span className="font-mono text-[var(--text-primary)]">F2</span> dentro do jogo ficam salvas em{' '}
            <span className="font-mono text-[var(--text-primary)]">{windowsPath}\screenshots</span>.
          </p>
        </div>
      )}

      {mainTab === 'files' && (
        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Pasta da Instância no Windows</h2>
              <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5 break-all">{windowsPath}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canScanDisk && (
                <button
                  type="button"
                  onClick={() => void onOpenInstanceFolder(instance, 'root')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Abrir pasta</span>
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(windowsPath);
                    setCopiedPath(true);
                    setTimeout(() => setCopiedPath(false), 1800);
                  } catch {}
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
              >
                {copiedPath ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPath ? 'Caminho copiado!' : 'Copiar caminho'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">Java Necessário</div>
              <div className="font-bold text-[var(--text-primary)] mt-0.5 font-mono">
                Java {reqJava} {javaInstalled ? '(Instalado)' : '(Download automático)'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">Memória RAM</div>
              <div className="font-bold text-[var(--text-primary)] mt-0.5 font-mono tabular-nums">
                {(instance.ramMb / 1024).toFixed(1)} GB ({instance.ramMb} MB)
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">Mod Loader</div>
              <div className="font-bold text-[var(--text-primary)] mt-0.5">
                {LOADER_INFO[instance.loader].label} {instance.loaderVersion || ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEdit(instance)}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
            >
              Editar RAM / JVM Args
            </button>
            <button
              type="button"
              onClick={onOpenConsole}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
            >
              Abrir Console & Script .bat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
