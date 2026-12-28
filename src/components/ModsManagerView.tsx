import React, { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  FolderUp,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  BUILTIN_MODPACKS_CATALOG,
  BUILTIN_MODS_CATALOG,
  BUILTIN_RESOURCEPACKS_CATALOG,
  BUILTIN_SHADERS_CATALOG,
  LOADER_INFO,
} from '../data/launcherCatalog';
import {
  CatalogMod,
  ContentKind,
  GameInstance,
  InstalledMod,
  ModLoader,
} from '../types/launcher';
import { ScanInstanceContentResult } from '../utils/localModsSync';
import { InstanceIcon } from './InstanceIcon';
import { ContentFilterState } from './RightPanel';

interface ModsManagerViewProps {
  instances: GameInstance[];
  selectedInstanceId: string;
  onSelectInstance: (id: string) => void;
  onUpdateInstance: (updated: GameInstance) => void;
  filters?: ContentFilterState;
  onChangeFilters?: (next: ContentFilterState) => void;
  canScanLocalContent?: boolean;
  onScanLocalContent?: (inst: GameInstance) => Promise<ScanInstanceContentResult>;
  onToggleDiskContent?: (inst: GameInstance, item: InstalledMod, nextEnabled: boolean) => void;
  onDeleteDiskContent?: (inst: GameInstance, item: InstalledMod) => Promise<unknown> | void;
}

const FEATURED_ARTWORK: Record<string, string> = {
  'fabulously-optimized': '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
  'simply-optimized': '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
  'complementary-reimagined': '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
  'bsl-shaders': '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
  create: '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
  'xaeros-minimap': '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
  'fresh-animations': '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
  waystones: '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
  additive: '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
  iris: '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
  sodium: '/src/assets/images/tntxk_backdrop_1797423259511.jpg',
};

const CATEGORY_TABS: {
  id: ContentKind;
  label: string;
  singular: string;
  accept: string;
  uploadLabel: string;
  searchPlaceholder: string;
  emptyText: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'modpack',
    label: 'Modpack',
    singular: 'modpack',
    accept: '.mrpack,.zip',
    uploadLabel: 'Adicionar .mrpack',
    searchPlaceholder: 'Pesquisar modpacks (Fabulously Optimized, Simply Optimized, Additive...)',
    emptyText: 'Nenhum modpack instalado ainda. Instale pelo catálogo ou envie .mrpack.',
    icon: Boxes,
  },
  {
    id: 'mod',
    label: 'Mod',
    singular: 'mod',
    accept: '.jar',
    uploadLabel: 'Adicionar .jar',
    searchPlaceholder: 'Pesquisar mods (Sodium, Iris, Create, Minimap, JEI, Waystones...)',
    emptyText: 'Nenhum mod instalado ainda. Instale pelo catálogo ou envie arquivos .jar.',
    icon: Package,
  },
  {
    id: 'resourcepack',
    label: 'Resource Pack',
    singular: 'resource pack',
    accept: '.zip',
    uploadLabel: 'Adicionar .zip',
    searchPlaceholder: 'Pesquisar pacotes de recursos (Fresh Animations, Faithful, Better Leaves...)',
    emptyText: 'Nenhum resource pack instalado ainda.',
    icon: ImageIcon,
  },
  {
    id: 'shader',
    label: 'Shaders',
    singular: 'shader',
    accept: '.zip',
    uploadLabel: 'Adicionar Shader (.zip)',
    searchPlaceholder: 'Pesquisar shaders (Complementary, BSL, Solas, MakeUp...)',
    emptyText: 'Nenhum shader instalado ainda.',
    icon: Sparkles,
  },
  {
    id: 'datapack',
    label: 'Pacotes de dados',
    singular: 'pacote de dados',
    accept: '.zip',
    uploadLabel: 'Adicionar .zip',
    searchPlaceholder: 'Pesquisar data packs (Terralith, Incendium, Nullscape...)',
    emptyText: 'Nenhum pacote de dados instalado ainda.',
    icon: FileCode2,
  },
];

function getLoaderDisplayName(loader: string): string {
  if (loader === 'quilt') return 'Quilt';
  if (loader === 'legacy-fabric') return 'Legacy Fabric';
  if (loader === 'all') return 'Todos';
  if (loader in LOADER_INFO) return LOADER_INFO[loader as ModLoader].label;
  return loader;
}

const PlatformCircleBadge: React.FC<{ isCurseForge: boolean }> = ({ isCurseForge }) => (
  <span
    title={isCurseForge ? 'CurseForge' : 'Modrinth'}
    className={`w-7 h-7 rounded-full flex items-center justify-center shadow-lg border ${
      isCurseForge
        ? 'bg-zinc-950/85 border-orange-500/40 text-orange-400'
        : 'bg-zinc-950/85 border-emerald-500/40 text-emerald-400'
    }`}
  >
    {isCurseForge ? (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
        <path d="M18.9 7.3H14V5H4v2.3c0 2.5 1.8 4.6 4.2 5l-.8 3.2H5.5V19h11.6v-3.5h-1.9l-.8-3.1c2.5-.4 4.5-2.5 4.5-5.1z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.8 11.7-1.6.9-1.5-2.6a3.4 3.4 0 0 1-3.3 1.8l-.8 2.9-1.8-.5.9-3.1a3.5 3.5 0 0 1-1.3-4.6 3.5 3.5 0 0 1 4.6-1.4l.8-1.4 1.6.9-.8 1.4a3.4 3.4 0 0 1 1.4 3.4l2.9-.7.4 1.8-2.6.6z" />
      </svg>
    )}
  </span>
);

function buildPaginationSequence(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (currentPage <= 3) {
    pages.push(2, 3, 4, 'ellipsis', totalPages);
  } else if (currentPage >= totalPages - 2) {
    pages.push('ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
  } else {
    pages.push('ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages);
  }
  return pages;
}

function formatDownloads(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

export const ModsManagerView: React.FC<ModsManagerViewProps> = ({
  instances,
  selectedInstanceId,
  onSelectInstance,
  onUpdateInstance,
  filters,
  onChangeFilters,
  canScanLocalContent = false,
  onScanLocalContent,
  onToggleDiskContent,
  onDeleteDiskContent,
}) => {
  const activeInstance = instances.find((i) => i.id === selectedInstanceId) || instances[0] || null;
  const [localCategory, setLocalCategory] = useState<ContentKind>('mod');
  const [scanningLocal, setScanningLocal] = useState(false);
  const activeCategory = filters?.kind || localCategory;

  const setActiveCategory = (kind: ContentKind) => {
    setLocalCategory(kind);
    if (filters && onChangeFilters) {
      onChangeFilters({ ...filters, kind });
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'downloads' | 'name'>('downloads');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showInstalledOnly, setShowInstalledOnly] = useState(false);

  const [remoteItems, setRemoteItems] = useState<CatalogMod[]>([]);
  const [searching, setSearching] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 21;
  const [totalHits, setTotalHits] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const topAnchorRef = React.useRef<HTMLDivElement | null>(null);
  const [loaderSwitchError, setLoaderSwitchError] = useState<string | null>(null);
  const [switchingLoader, setSwitchingLoader] = useState<ModLoader | null>(null);

  const currentTab = CATEGORY_TABS.find((t) => t.id === activeCategory) || CATEGORY_TABS[1];
  const effectiveSource = filters?.source || 'all';
  const effectiveLoader =
    filters?.loader && filters.loader !== 'all'
      ? filters.loader
      : activeInstance?.loader || 'fabric';
  const effectiveVersion = filters?.mcVersion || activeInstance?.mcVersion || '1.21.4';
  const [sourceCounts, setSourceCounts] = useState<{ modrinth: number; curseforge: number }>({
    modrinth: 0,
    curseforge: 0,
  });

  // Reset to page 1 when search, category, loader, version, source, or sort changes
  useEffect(() => {
    setPage(1);
  }, [
    searchQuery,
    activeCategory,
    activeInstance?.id,
    effectiveLoader,
    effectiveVersion,
    effectiveSource,
    filters?.category,
    sortBy,
  ]);

  useEffect(() => {
    if (!activeInstance) {
      setRemoteItems([]);
      setTotalHits(0);
      setTotalPages(1);
      return;
    }
    if (activeInstance.loader === 'vanilla' && (activeCategory === 'mod' || activeCategory === 'modpack')) {
      setRemoteItems([]);
      setTotalHits(0);
      setTotalPages(1);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setSearching(true);
      const qCombined = searchQuery.trim();
      const params = new URLSearchParams({
        type: activeCategory,
        q: qCombined,
        loader: effectiveLoader,
        version: effectiveVersion,
        source: effectiveSource,
        category: filters?.category || '',
        sort: sortBy,
        page: String(page),
        pageSize: String(pageSize),
      });
      fetch(`/api/mods/search?${params.toString()}`)
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          if (Array.isArray(data.mods) && data.mods.length > 0) {
            setRemoteItems(data.mods);
          } else {
            setRemoteItems([]);
          }
          setTotalHits(typeof data.totalHits === 'number' ? data.totalHits : (data.mods?.length || 0));
          setTotalPages(typeof data.totalPages === 'number' ? data.totalPages : 1);
          if (data.sources) {
            setSourceCounts({
              modrinth: Number(data.sources.modrinthTotal ?? data.sources.modrinth ?? 0),
              curseforge: Number(data.sources.curseforgeTotal ?? data.sources.curseforge ?? 0),
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRemoteItems([]);
            setTotalHits(0);
            setTotalPages(1);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    searchQuery,
    activeCategory,
    activeInstance?.id,
    effectiveLoader,
    effectiveVersion,
    effectiveSource,
    filters?.category,
    activeInstance?.loader,
    sortBy,
    page,
  ]);

  const catalogResults = useMemo(() => {
    if (!activeInstance) return [];
    let base: CatalogMod[];
    if (remoteItems.length > 0) {
      base = [...remoteItems];
    } else if (page === 1 && !searching) {
      const builtin =
        activeCategory === 'shader'
          ? BUILTIN_SHADERS_CATALOG
          : activeCategory === 'modpack'
          ? BUILTIN_MODPACKS_CATALOG
          : activeCategory === 'resourcepack'
          ? BUILTIN_RESOURCEPACKS_CATALOG
          : activeCategory === 'datapack'
          ? []
          : BUILTIN_MODS_CATALOG;
      const q = searchQuery.trim().toLowerCase();
      base = builtin.filter((m) => {
        const loaderOk =
          activeCategory === 'shader' ||
          activeCategory === 'resourcepack' ||
          activeCategory === 'datapack' ||
          effectiveLoader === 'vanilla' ||
          !m.supportedLoaders ||
          m.supportedLoaders.includes(effectiveLoader as ModLoader);
        const queryOk =
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          m.author.toLowerCase().includes(q);
        return loaderOk && queryOk;
      });
    } else {
      base = [];
    }

    if (sortBy === 'name') {
      base.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      base.sort((a, b) => b.downloads - a.downloads);
    }
    return base;
  }, [remoteItems, searchQuery, activeCategory, activeInstance, effectiveLoader, sortBy, page, searching]);

  if (!activeInstance) {
    return (
      <div className="p-10 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-center">
        <Package className="w-10 h-10 text-[var(--text-muted)] mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Nenhuma instância disponível</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Crie uma instância na Biblioteca para instalar modpacks, mods, shaders e recursos.
        </p>
      </div>
    );
  }

  const countsByKind: Record<ContentKind, number> = {
    mod: activeInstance.mods.filter((m) => (m.kind || 'mod') === 'mod').length,
    shader: activeInstance.mods.filter((m) => m.kind === 'shader').length,
    modpack: activeInstance.mods.filter((m) => m.kind === 'modpack').length,
    resourcepack: activeInstance.mods.filter((m) => m.kind === 'resourcepack').length,
    datapack: activeInstance.mods.filter((m) => m.kind === 'datapack').length,
  };

  const installedForCategory = activeInstance.mods.filter(
    (m) => (m.kind || 'mod') === activeCategory
  );

  const handleInstallCatalogItem = (item: CatalogMod) => {
    const kind = item.kind || activeCategory;
    if (
      activeInstance.mods.some(
        (m) => (m.kind || 'mod') === kind && m.name.toLowerCase() === item.name.toLowerCase()
      )
    ) {
      return;
    }
    const newEntry: InstalledMod = {
      id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: item.name,
      fileName: item.fileName,
      version: activeInstance.mcVersion,
      author: item.author,
      enabled: true,
      source: 'catalog',
      sizeKb: Math.floor(Math.random() * 2400) + 420,
      description: item.summary,
      kind,
      slug: item.slug,
      iconUrl: item.iconUrl || item.bannerUrl,
    };
    onUpdateInstance({
      ...activeInstance,
      mods: [newEntry, ...activeInstance.mods],
    });
  };

  const handleQuickInstallIris = () => {
    const itemsToAdd: InstalledMod[] = [];
    if (!activeInstance.mods.some((m) => m.slug === 'sodium' || m.name.toLowerCase().includes('sodium'))) {
      itemsToAdd.push({
        id: `mod-${Date.now()}-sod`,
        name: 'Sodium',
        fileName: `sodium-${activeInstance.mcVersion}-${activeInstance.loader}.jar`,
        version: activeInstance.mcVersion,
        author: 'jellysquid3',
        enabled: true,
        source: 'catalog',
        sizeKb: 1180,
        description: 'Motor de renderização moderno necessário para o Iris Shaders.',
        kind: 'mod',
        slug: 'sodium',
      });
    }
    if (!activeInstance.mods.some((m) => m.slug === 'iris' || m.name.toLowerCase().includes('iris'))) {
      itemsToAdd.push({
        id: `mod-${Date.now()}-iris`,
        name: 'Iris Shaders',
        fileName: `iris-${activeInstance.mcVersion}-${activeInstance.loader}.jar`,
        version: activeInstance.mcVersion,
        author: 'coderbot',
        enabled: true,
        source: 'catalog',
        sizeKb: 2240,
        description: 'Ativa suporte a Shaders no Fabric e NeoForge.',
        kind: 'mod',
        slug: 'iris',
      });
    }
    if (itemsToAdd.length > 0) {
      onUpdateInstance({
        ...activeInstance,
        mods: [...itemsToAdd, ...activeInstance.mods],
      });
    }
  };

  const handleUploadLocalFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const uploaded: InstalledMod[] = Array.from(files).map((file, idx) => ({
      id: `local-${activeCategory}-${Date.now()}-${idx}`,
      name: file.name.replace(/\.(jar|zip|mrpack)$/i, ''),
      fileName: file.name,
      version: activeInstance.mcVersion,
      author: 'Arquivo Local',
      enabled: true,
      source: 'local',
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      description: `${currentTab.singular} adicionado manualmente do seu computador.`,
      kind: activeCategory,
    }));

    onUpdateInstance({
      ...activeInstance,
      mods: [...uploaded, ...activeInstance.mods],
    });
    e.target.value = '';
  };

  const toggleItem = (itemId: string) => {
    const target = activeInstance.mods.find((m) => m.id === itemId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    const baseNoDis = target.fileName.replace(/\.disabled$/i, '');
    onUpdateInstance({
      ...activeInstance,
      mods: activeInstance.mods.map((m) =>
        m.id === itemId ? { ...m, enabled: nextEnabled, fileName: nextEnabled ? baseNoDis : `${baseNoDis}.disabled` } : m
      ),
    });
    if (canScanLocalContent && onToggleDiskContent) {
      onToggleDiskContent(activeInstance, target, nextEnabled);
    }
  };

  const deleteItem = (itemId: string) => {
    const target = activeInstance.mods.find((m) => m.id === itemId);
    onUpdateInstance({
      ...activeInstance,
      mods: activeInstance.mods.filter((m) => m.id !== itemId),
    });
    if (target && canScanLocalContent && onDeleteDiskContent) {
      onDeleteDiskContent(activeInstance, target);
    }
  };

  const handleScanLocal = async () => {
    if (!canScanLocalContent || !onScanLocalContent) return;
    setScanningLocal(true);
    try {
      await onScanLocalContent(activeInstance);
    } finally {
      setScanningLocal(false);
    }
  };

  const switchVanillaLoader = async (loader: ModLoader) => {
    setLoaderSwitchError(null);
    setSwitchingLoader(loader);
    try {
      const res = await fetch(
        `/api/loaders?mcVersion=${encodeURIComponent(activeInstance.mcVersion)}&loader=${encodeURIComponent(
          loader
        )}`
      );
      const data = await res.json();
      if (!data.supported || !Array.isArray(data.versions) || data.versions.length === 0) {
        setLoaderSwitchError(
          data.reason || `${LOADER_INFO[loader].label} não é compatível com Minecraft ${activeInstance.mcVersion}.`
        );
        return;
      }
      onUpdateInstance({
        ...activeInstance,
        loader,
        loaderVersion: data.versions[0],
      });
    } catch {
      setLoaderSwitchError(`Não foi possível consultar builds de ${LOADER_INFO[loader].label}.`);
    } finally {
      setSwitchingLoader(null);
    }
  };

  const needsLoaderForCurrentTab =
    activeInstance.loader === 'vanilla' && (activeCategory === 'mod' || activeCategory === 'modpack');

  const hasIrisInstalled = activeInstance.mods.some(
    (m) => (m.kind || 'mod') === 'mod' && (m.slug === 'iris' || m.name.toLowerCase().includes('iris'))
  );

  const effectiveTotal = totalHits > 0 ? totalHits : catalogResults.length;
  const startItemIndex = effectiveTotal === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItemIndex = Math.min(effectiveTotal, (page - 1) * pageSize + catalogResults.length);

  const handleGoToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    if (clamped === page) return;
    setPage(clamped);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={topAnchorRef} className="space-y-5">
      {/* Header matching Central de Conteúdo screenshot */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Central de Conteúdo
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Encontre e instale modpacks, mods, shaders e recursos em{' '}
            <span className="text-[var(--text-primary)] font-medium">{activeInstance.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeInstance.id}
            onChange={(e) => onSelectInstance(e.target.value)}
            aria-label="Selecionar instância destino"
            className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
          >
            {instances.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} ({inst.mcVersion} · {LOADER_INFO[inst.loader].label})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowInstalledOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
              showInstalledOnly
                ? 'bg-[var(--accent)] border-transparent text-white'
                : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Instalados ({installedForCategory.length})
          </button>

          {!needsLoaderForCurrentTab && (
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors whitespace-nowrap">
              <FolderUp className="w-3.5 h-3.5 text-[var(--accent)]" />
              {currentTab.uploadLabel}
              <input
                type="file"
                accept={currentTab.accept}
                multiple
                onChange={handleUploadLocalFiles}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Category Switch Bar + Search Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={currentTab.searchPlaceholder}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] focus:border-[var(--accent-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(tab.id);
                    setShowInstalledOnly(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap border ${
                    active
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">
                    {countsByKind[tab.id]}
                  </span>
                </button>
              );
            })}

            {activeCategory === 'shader' &&
              (activeInstance.loader === 'fabric' || activeInstance.loader === 'neoforge') &&
              !hasIrisInstalled && (
                <button
                  type="button"
                  onClick={handleQuickInstallIris}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ativar Iris + Sodium
                </button>
              )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'downloads' | 'name')}
              aria-label="Ordenar conteúdo"
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
            >
              <option value="downloads">Downloads</option>
              <option value="name">Nome (A-Z)</option>
            </select>

            <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'
                }`}
                aria-label="Grade"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'
                }`}
                aria-label="Lista"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Installed drawer / view */}
      {showInstalledOnly ? (
        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <InstanceIcon iconId={activeInstance.iconId} customUrl={activeInstance.customIconDataUrl} size={28} />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {currentTab.label} instalados em {activeInstance.name}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {canScanLocalContent && onScanLocalContent && (
                <button
                  type="button"
                  onClick={() => void handleScanLocal()}
                  disabled={scanningLocal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scanningLocal ? 'animate-spin' : ''}`} />
                  <span>Escanear pasta</span>
                </button>
              )}
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {installedForCategory.filter((m) => m.enabled).length}/{installedForCategory.length} ativos
              </span>
            </div>
          </div>

          {installedForCategory.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <currentTab.icon className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <p className="text-xs text-[var(--text-muted)]">{currentTab.emptyText}</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] max-h-[460px] overflow-y-auto">
              {installedForCategory.map((item) => (
                <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] overflow-hidden flex items-center justify-center shrink-0">
                      {item.iconUrl ? (
                        <img
                          src={item.iconUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <currentTab.icon className="w-4 h-4 text-[var(--accent)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          item.enabled ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] line-through'
                        }`}
                      >
                        {item.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] font-mono truncate tabular-nums">
                        {item.fileName} · {item.sizeKb} KB
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        item.enabled
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {item.enabled ? 'Ativo' : 'Desativado'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="p-1.5 text-[var(--text-muted)] hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                      title="Remover"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : needsLoaderForCurrentTab ? (
        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-8 text-center space-y-4">
          <Wrench className="w-9 h-9 text-amber-400 mx-auto" />
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Esta instância está usando Vanilla
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto mt-1">
              Mods e Modpacks exigem Fabric, Forge ou NeoForge. Shaders e Resource Packs funcionam diretamente na aba ao lado.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {(['fabric', 'neoforge', 'forge'] as ModLoader[]).map((ldr) => (
              <button
                key={ldr}
                type="button"
                disabled={switchingLoader !== null}
                onClick={() => switchVanillaLoader(ldr)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--accent)] hover:text-white border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
              >
                {switchingLoader === ldr ? 'Verificando...' : `Converter para ${LOADER_INFO[ldr].label}`}
              </button>
            ))}
          </div>
          {loaderSwitchError && (
            <p className="text-xs text-red-400 max-w-md mx-auto">{loaderSwitchError}</p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick Platform Bar (Todos / Modrinth / CurseForge) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>
                <strong className="text-sm text-[var(--text-primary)]">{currentTab.label}</strong>{' '}
                <span className="tabular-nums">
                  ({effectiveTotal.toLocaleString('pt-BR')} resultados)
                </span>
                {searching ? ' · atualizando...' : ''}
              </span>

              {filters && onChangeFilters && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)]">
                  {(
                    [
                      { id: 'all', label: 'Modrinth + CurseForge' },
                      {
                        id: 'modrinth',
                        label: `Modrinth${sourceCounts.modrinth ? ` (${sourceCounts.modrinth.toLocaleString('pt-BR')})` : ''}`,
                      },
                      {
                        id: 'curseforge',
                        label: `CurseForge${sourceCounts.curseforge ? ` (${sourceCounts.curseforge.toLocaleString('pt-BR')})` : ''}`,
                      },
                    ] as const
                  ).map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => onChangeFilters({ ...filters, source: src.id })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        effectiveSource === src.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {getLoaderDisplayName(effectiveLoader)} · MC {effectiveVersion}
            </span>
          </div>

          {/* Recommendations Strip (shown on page 1 when not filtering by text) */}
          {page === 1 && !searchQuery.trim() && catalogResults.some((c) => c.recommended || c.downloads >= 2_500_000) && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    Recomendações para {getLoaderDisplayName(effectiveLoader)} {effectiveVersion}
                  </h2>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">Destaques Modrinth & CurseForge</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {catalogResults
                  .filter((c) => c.recommended || c.downloads >= 2_500_000)
                  .slice(0, 3)
                  .map((rec, rIdx) => {
                    const recKind = rec.kind || activeCategory;
                    const recInstalled = activeInstance.mods.some(
                      (m) => (m.kind || 'mod') === recKind && m.name.toLowerCase() === rec.name.toLowerCase()
                    );
                    const fallbackArt = [
                      '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
                      '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
                      '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
                    ][rIdx % 3];
                    const recBanner = rec.bannerUrl || FEATURED_ARTWORK[rec.slug] || fallbackArt;
                    const recIcon = rec.iconUrl || recBanner;
                    const isCF = rec.source === 'curseforge';

                    return (
                      <div
                        key={`rec-${rec.id}`}
                        className="rounded-2xl bg-[var(--bg-input)] border border-[var(--accent-border)]/60 p-3 flex items-center gap-3 hover:border-[var(--accent)] transition-colors"
                      >
                        <img
                          src={recIcon}
                          alt={rec.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10 bg-[var(--bg-elevated)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wide ${
                                isCF ? 'text-orange-400' : 'text-emerald-400'
                              }`}
                            >
                              {isCF ? 'CurseForge' : 'Modrinth'}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono tabular-nums">
                              · {formatDownloads(rec.downloads)}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {rec.name}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            por {rec.author}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={recInstalled}
                          onClick={() => handleInstallCatalogItem(rec)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                            recInstalled
                              ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                              : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                          }`}
                        >
                          {recInstalled ? 'Instalado' : 'Instalar'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </section>
          )}

          {catalogResults.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-10 text-center text-xs text-[var(--text-muted)]">
              Nenhum {currentTab.singular} encontrado para esta busca. Tente outro termo ou versão.
            </div>
          ) : viewMode === 'grid' ? (
            <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalogResults.map((item) => {
                const itemKind = item.kind || activeCategory;
                const isInstalled = activeInstance.mods.some(
                  (m) => (m.kind || 'mod') === itemKind && m.name.toLowerCase() === item.name.toLowerCase()
                );
                const bannerArt = item.bannerUrl || FEATURED_ARTWORK[item.slug] || '';
                const squareIcon = item.iconUrl || '';
                const isCurseForge = item.source === 'curseforge';

                return (
                  <article
                    key={item.id}
                    className="tntxk-3d-card rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] overflow-hidden flex flex-col justify-between transition-colors group"
                  >
                    <div>
                      {/* Cover banner (or dotted fallback matching Continuity) + overlapping square icon */}
                      <div className="relative h-36 overflow-hidden bg-[var(--bg-elevated)]">
                        {bannerArt ? (
                          <>
                            <img
                              src={bannerArt}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-input)] via-black/25 to-black/10" />
                          </>
                        ) : (
                          <>
                            <div className="w-full h-full bg-[var(--bg-elevated)] [background-image:radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:12px_12px]" />
                            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-input)]/85 via-transparent to-transparent" />
                          </>
                        )}

                        {/* Top-right compact circular source badge */}
                        <div className="absolute top-2.5 right-2.5">
                          <PlatformCircleBadge isCurseForge={isCurseForge} />
                        </div>

                        {/* Bottom-left square cover icon */}
                        <div className="absolute bottom-2.5 left-3.5 w-14 h-14 rounded-xl overflow-hidden border-2 border-[var(--bg-input)] shadow-xl bg-[var(--bg-elevated)] flex items-center justify-center">
                          {squareIcon ? (
                            <img
                              src={squareIcon}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <currentTab.icon className="w-6 h-6 text-[var(--accent)]" />
                          )}
                        </div>
                      </div>

                      <div className="p-4 pt-2 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                            {item.name}
                          </h3>
                          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                            {formatDownloads(item.downloads)}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed min-h-[2rem]">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--text-muted)] truncate">
                        por {item.author}
                      </span>
                      <button
                        type="button"
                        disabled={isInstalled}
                        onClick={() => handleInstallCatalogItem(item)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                          isInstalled
                            ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                            : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                        }`}
                      >
                        {isInstalled ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Instalado
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            Instalar
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {catalogResults.map((item, idx) => {
                const itemKind = item.kind || activeCategory;
                const isInstalled = activeInstance.mods.some(
                  (m) => (m.kind || 'mod') === itemKind && m.name.toLowerCase() === item.name.toLowerCase()
                );
                const thumb =
                  item.iconUrl ||
                  item.bannerUrl ||
                  FEATURED_ARTWORK[item.slug] ||
                  [
                    '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
                    '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
                    '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
                  ][idx % 3];
                const isCF = item.source === 'curseforge';

                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <img
                        src={thumb}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/10 bg-[var(--bg-elevated)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {item.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              isCF ? 'text-orange-400' : 'text-emerald-400'
                            }`}
                          >
                            {isCF ? 'CurseForge' : 'Modrinth'}
                          </span>
                          <span className="text-xs text-[var(--text-muted)] truncate">· por {item.author}</span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">{item.summary}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                        {formatDownloads(item.downloads)}
                      </span>
                      <button
                        type="button"
                        disabled={isInstalled}
                        onClick={() => handleInstallCatalogItem(item)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          isInstalled
                            ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                            : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                        }`}
                      >
                        {isInstalled ? 'Instalado' : 'Instalar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom Result Counter + Pagination Bar matching SKlauncher Central de Conteúdo */}
          {effectiveTotal > 0 && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[var(--text-muted)] tabular-nums">
                Mostrando{' '}
                <strong className="text-[var(--text-primary)] font-semibold">
                  {startItemIndex}-{endItemIndex}
                </strong>{' '}
                de{' '}
                <strong className="text-[var(--text-primary)] font-semibold">
                  {effectiveTotal.toLocaleString('pt-BR')}
                </strong>
              </div>

              <nav
                aria-label="Paginação de conteúdo"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)]"
              >
                <button
                  type="button"
                  disabled={page <= 1 || searching}
                  onClick={() => handleGoToPage(page - 1)}
                  aria-label="Página anterior"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {buildPaginationSequence(page, totalPages).map((entry, idx) =>
                  entry === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="w-8 h-8 flex items-center justify-center text-xs text-[var(--text-muted)] select-none"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      disabled={searching}
                      onClick={() => handleGoToPage(entry)}
                      aria-current={page === entry ? 'page' : undefined}
                      className={`min-w-[2rem] h-8 px-2 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        page === entry
                          ? 'bg-[var(--text-primary)] text-[var(--bg-input)] shadow-sm font-bold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {entry}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={page >= totalPages || searching}
                  onClick={() => handleGoToPage(page + 1)}
                  aria-label="Próxima página"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
