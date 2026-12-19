import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  Copy,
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
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getRequiredJavaVersion, LOADER_INFO } from '../data/launcherCatalog';
import { ContentKind, GameInstance, InstalledMod } from '../types/launcher';
import { InstanceIcon } from './InstanceIcon';

type DetailMainTab = 'content' | 'worlds' | 'gallery' | 'files';
type DetailContentKind = 'mod' | 'resourcepack' | 'shader' | 'datapack';

interface InstanceDetailViewProps {
  instance: GameInstance;
  isRunning: boolean;
  javaInstalled: boolean;
  onBack: () => void;
  onPlay: (inst: GameInstance) => void;
  onEdit: (inst: GameInstance) => void;
  onDelete: (inst: GameInstance) => void;
  onDuplicate: (inst: GameInstance) => void;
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
  onBack,
  onPlay,
  onEdit,
  onDelete,
  onDuplicate,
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

  const reqJava = getRequiredJavaVersion(instance.mcVersion);

  const categorized = useMemo(() => {
    const mods: InstalledMod[] = [];
    const resourcepacks: InstalledMod[] = [];
    const shaders: InstalledMod[] = [];
    const datapacks: InstalledMod[] = [];

    for (const item of instance.mods) {
      const lower = item.fileName.toLowerCase();
      if (item.kind === 'resourcepack' || lower.endsWith('.zip') && !item.kind) {
        resourcepacks.push(item);
      } else if (item.kind === 'shader') {
        shaders.push(item);
      } else if (lower.includes('datapack')) {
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
    onUpdateInstance({
      ...instance,
      mods: instance.mods.map((m) => (m.id === modId ? { ...m, enabled: !m.enabled } : m)),
    });
  };

  const handleDeleteItem = (modId: string) => {
    onUpdateInstance({
      ...instance,
      mods: instance.mods.filter((m) => m.id !== modId),
    });
    setSelectedIds((prev) => prev.filter((id) => id !== modId));
  };

  const handleBulkToggle = (enable: boolean) => {
    if (selectedIds.length === 0) return;
    onUpdateInstance({
      ...instance,
      mods: instance.mods.map((m) => (selectedIds.includes(m.id) ? { ...m, enabled: enable } : m)),
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    onUpdateInstance({
      ...instance,
      mods: instance.mods.filter((m) => !selectedIds.includes(m.id)),
    });
    setSelectedIds([]);
  };

  const handleUploadLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const kindMap: Record<DetailContentKind, ContentKind> = {
      mod: 'mod',
      resourcepack: 'resourcepack',
      shader: 'shader',
      datapack: 'datapack',
    };

    const additions: InstalledMod[] = files.map((file, idx) => ({
      id: `local-${Date.now()}-${idx}`,
      name: file.name.replace(/\.(jar|zip)$/i, ''),
      fileName: file.name,
      version: instance.mcVersion,
      author: 'Arquivo local',
      enabled: true,
      source: 'local',
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      description: `Adicionado manualmente na instância (${file.name}).`,
      kind: kindMap[contentSubTab],
    }));

    onUpdateInstance({
      ...instance,
      mods: [...additions, ...instance.mods],
    });
    e.target.value = '';
  };

  const instanceSlug =
    instance.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'instancia';
  const windowsPath = instance.skGameDir || `%APPDATA%\\.tntxk\\instances\\${instanceSlug}`;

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
    <div className="space-y-5">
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

          <button
            type="button"
            onClick={() => onPlay(instance)}
            className="inline-flex items-center gap-2.5 px-7 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-bold shadow-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isRunning ? 'Console / Aberto' : 'Jogar'}</span>
          </button>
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
                title="Enviar arquivo .jar ou .zip"
                className="p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <input
                  type="file"
                  multiple
                  accept=".jar,.zip"
                  onChange={handleUploadLocalFile}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Atualizar lista"
                className="p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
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

          {/* Installed Items List matching screenshot */}
          {currentItems.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[var(--accent)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Nenhum item encontrado em {subTabs.find((t) => t.id === contentSubTab)?.label}
              </div>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Clique em <strong>+ Adicionar</strong> para baixar mods, shaders ou texturas direto do Modrinth compatíveis com{' '}
                {LOADER_INFO[instance.loader].label} {instance.mcVersion}.
              </p>
              <button
                type="button"
                onClick={() => onOpenContentHub(addKindTarget)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                Explorar Central de Conteúdo
              </button>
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
                        {item.iconUrl ? (
                          <img
                            src={item.iconUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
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
                        </div>
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {item.description || item.fileName}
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
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(windowsPath);
                  setCopiedPath(true);
                  setTimeout(() => setCopiedPath(false), 1800);
                } catch {}
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
            >
              {copiedPath ? 'Caminho copiado!' : 'Copiar caminho'}
            </button>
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
