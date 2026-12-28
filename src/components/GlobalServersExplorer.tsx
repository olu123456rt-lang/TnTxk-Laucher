import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Play,
  Search,
  Server,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { FriendServerEntry, GameInstance } from '../types/launcher';

export interface GlobalServerItem {
  id: string;
  name: string;
  address: string;
  description: string;
  primaryVersion: string;
  versionRange: string;
  minecraftVersions: string[];
  primaryRegion: string;
  regions: string[];
  languages: string[];
  primaryGameType: string;
  gameTypes: string[];
  crossplay: boolean;
  logoUrl: string;
  bannerUrl: string;
  primaryColor: string;
  website?: string;
  discord?: string;
}

interface DirectoryResponse {
  total: number;
  filteredTotal: number;
  page: number;
  totalPages: number;
  limit: number;
  gameTypes: { name: string; count: number }[];
  servers: GlobalServerItem[];
}

interface LiveStatusResponse {
  online: boolean;
  playersOnline: number;
  playersMax: number;
  versionName: string;
  motdClean: string;
  iconDataUrl?: string;
}

const REGION_OPTIONS = [
  { id: 'ALL', label: 'Todo o Mundo' },
  { id: 'BR', label: 'Brasil / Português' },
  { id: 'SA', label: 'América do Sul' },
  { id: 'NA', label: 'América do Norte' },
  { id: 'EU', label: 'Europa' },
  { id: 'AS', label: 'Ásia' },
  { id: 'OC', label: 'Oceania' },
];

const REGION_LABELS: Record<string, string> = {
  NA: 'NA',
  EU: 'EU',
  SA: 'SA',
  AS: 'Ásia',
  OC: 'OC',
  GLOBAL: 'Global',
};

const GAME_TYPE_LABELS_PT: Record<string, string> = {
  Survival: 'Survival',
  PvP: 'PvP',
  Skyblock: 'Skyblock',
  Minigames: 'Minigames',
  Creative: 'Criativo',
  OneBlock: 'OneBlock',
  Lifesteal: 'Lifesteal',
  Prison: 'Prison',
  Factions: 'Factions',
  Practice: 'Practice',
  BoxPvP: 'BoxPvP',
  Parkour: 'Parkour',
  Anarchy: 'Anarquia',
  Roleplay: 'Roleplay',
  Bedwars: 'BedWars',
  KitPvP: 'KitPvP',
  UHC: 'UHC',
  SMP: 'SMP',
  Vanilla: 'Vanilla',
  Hardcore: 'Hardcore',
  Adventure: 'Aventura',
  Tycoon: 'Tycoon',
  HCF: 'HCF',
};

const VERSION_FILTER_OPTIONS = [
  { id: '', label: 'Qualquer versão' },
  { id: '26.', label: '26.x' },
  { id: '1.21', label: '1.21.x' },
  { id: '1.20', label: '1.20.x' },
  { id: '1.19', label: '1.19.x' },
  { id: '1.18', label: '1.18.x' },
  { id: '1.16.5', label: '1.16.5' },
  { id: '1.12.2', label: '1.12.2' },
  { id: '1.8.9', label: '1.8.9' },
];

const ServerLogo: React.FC<{ server: GlobalServerItem; sizeClass?: string }> = ({
  server,
  sizeClass = 'w-12 h-12',
}) => {
  const [stage, setStage] = useState<'primary' | 'mcsrv' | 'fallback'>(
    server.logoUrl ? 'primary' : 'mcsrv'
  );

  useEffect(() => {
    setStage(server.logoUrl ? 'primary' : 'mcsrv');
  }, [server.id, server.logoUrl]);

  if (stage === 'fallback') {
    return (
      <div
        className={`${sizeClass} rounded-xl border border-white/15 flex items-center justify-center shrink-0 bg-[#111524]`}
        style={{ backgroundColor: `${server.primaryColor}25` }}
      >
        <Server className="w-5 h-5 text-white/80" />
      </div>
    );
  }

  const src =
    stage === 'primary'
      ? server.logoUrl
      : `https://api.mcsrvstat.us/icon/${encodeURIComponent(server.address)}`;

  return (
    <img
      src={src}
      alt={`Ícone do servidor ${server.name}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStage((prev) => (prev === 'primary' ? 'mcsrv' : 'fallback'))}
      className={`${sizeClass} rounded-xl object-cover border border-white/15 bg-[#0e111d] shrink-0`}
    />
  );
};

interface GlobalServersExplorerProps {
  activeInstance: GameInstance | null;
  savedServers: FriendServerEntry[];
  disableSkinForMultiplayer: boolean;
  onSaveServer: (entry: FriendServerEntry) => void;
  onLaunchServer: (
    instance: GameInstance,
    options: { serverAddress?: string; disableSkinInjector?: boolean }
  ) => void;
}

export const GlobalServersExplorer: React.FC<GlobalServersExplorerProps> = ({
  activeInstance,
  savedServers,
  disableSkinForMultiplayer,
  onSaveServer,
  onLaunchServer,
}) => {
  const [queryInput, setQueryInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [region, setRegion] = useState('ALL');
  const [gameType, setGameType] = useState('ALL');
  const [versionFilter, setVersionFilter] = useState('');
  const [crossplayOnly, setCrossplayOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  const [selectedServer, setSelectedServer] = useState<GlobalServerItem | null>(null);
  const [liveStatus, setLiveStatus] = useState<LiveStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Debounce search query
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(queryInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [queryInput]);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '24',
        region,
        gameType,
      });
      if (searchQuery) params.set('q', searchQuery);
      if (versionFilter) params.set('version', versionFilter);
      if (crossplayOnly) params.set('crossplay', 'true');

      const res = await fetch(`/api/servers/directory?${params.toString()}`);
      if (!res.ok) throw new Error('Falha ao carregar lista de servidores');
      const json = (await res.json()) as DirectoryResponse;
      setData(json);
    } catch {
      setError('Não foi possível carregar os servidores agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }, [page, region, gameType, searchQuery, versionFilter, crossplayOnly]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  const openServerDetails = async (srv: GlobalServerItem) => {
    setSelectedServer(srv);
    setLiveStatus(null);
    setLoadingStatus(true);
    try {
      const res = await fetch(
        `/api/servers/status?ip=${encodeURIComponent(srv.address)}`
      );
      if (res.ok) {
        const st = (await res.json()) as LiveStatusResponse;
        setLiveStatus(st);
      }
    } catch {
      // keep modal open even if live status ping times out
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(ip);
      window.setTimeout(() => setCopiedIp((cur) => (cur === ip ? null : cur)), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const isSaved = (address: string) =>
    savedServers.some((s) => s.address.toLowerCase() === address.toLowerCase());

  const handleSave = (srv: GlobalServerItem) => {
    if (isSaved(srv.address)) return;
    onSaveServer({
      id: `srv-global-${srv.id}-${Date.now()}`,
      name: srv.name,
      address: srv.address,
      mcVersion: srv.primaryVersion || activeInstance?.mcVersion,
      addedAt: Date.now(),
    });
  };

  const startIdx = data && data.filteredTotal > 0 ? (data.page - 1) * data.limit + 1 : 0;
  const endIdx =
    data && data.filteredTotal > 0
      ? Math.min(data.page * data.limit, data.filteredTotal)
      : 0;

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Buscar servidor por nome, IP ou modo (ex: Hypixel, Skyblock, Brasil, Survival...)"
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xl text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
            />
          </div>

          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar servidores por região"
            className="px-3 py-2.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xl text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
          >
            {REGION_OPTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          <select
            value={versionFilter}
            onChange={(e) => {
              setVersionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar servidores por versão do Minecraft"
            className="px-3 py-2.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xl text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
          >
            {VERSION_FILTER_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
            {[
              'ALL',
              'Survival',
              'PvP',
              'Skyblock',
              'Minigames',
              'Lifesteal',
              'OneBlock',
              'Prison',
              'Practice',
              'Creative',
              'Factions',
              'Anarchy',
              'Parkour',
              'BoxPvP',
              'Roleplay',
            ].map((mode) => {
              const active = gameType === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setGameType(mode);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode === 'ALL' ? 'Todos' : GAME_TYPE_LABELS_PT[mode] || mode}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setCrossplayOnly((prev) => !prev);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              crossplayOnly
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            PC + Celular
          </button>
        </div>
      </div>

      {/* Results Count Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] px-1">
        <div>
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
              Buscando servidores do mundo inteiro...
            </span>
          ) : data ? (
            <>
              Mostrando <strong className="text-[var(--text-primary)]">{startIdx}–{endIdx}</strong> de{' '}
              <strong className="text-[var(--text-primary)]">
                {data.filteredTotal.toLocaleString('pt-BR')}
              </strong>{' '}
              servidores encontrados ({data.total.toLocaleString('pt-BR')} no catálogo global)
            </>
          ) : null}
        </div>
        {(searchQuery || region !== 'ALL' || gameType !== 'ALL' || versionFilter || crossplayOnly) && (
          <button
            type="button"
            onClick={() => {
              setQueryInput('');
              setSearchQuery('');
              setRegion('ALL');
              setGameType('ALL');
              setVersionFilter('');
              setCrossplayOnly(false);
              setPage(1);
            }}
            className="text-[var(--accent)] hover:underline font-semibold"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="p-5 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchDirectory}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Server Cards Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] animate-pulse"
            />
          ))}
        </div>
      ) : data && data.servers.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-center space-y-2">
          <Globe className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Nenhum servidor encontrado com esses filtros
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Tente outro nome, limpe a versão ou mude a região para Todo o Mundo.
          </p>
        </div>
      ) : (
        <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data?.servers.map((srv) => {
            const saved = isSaved(srv.address);
            const isPtBr =
              srv.languages.includes('pt-BR') || srv.languages.includes('pt-PT');
            return (
              <article
                key={srv.id}
                className="tntxk-3d-card group rounded-2xl bg-[var(--bg-input)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] overflow-hidden flex flex-col transition-colors"
              >
                {/* Banner with real server art + logo */}
                <div className="relative h-24 w-full overflow-hidden bg-[#0e111f]">
                  {srv.bannerUrl ? (
                    <img
                      src={srv.bannerUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-55 group-hover:opacity-75 group-hover:scale-105 transition-all duration-300"
                    />
                  ) : (
                    <div
                      className="w-full h-full opacity-50"
                      style={{
                        background: `linear-gradient(135deg, ${srv.primaryColor}66 0%, #0e111f 100%)`,
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-input)] via-[var(--bg-input)]/45 to-transparent" />

                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    {isPtBr && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600/85 text-white text-[10px] font-bold">
                        BR / PT
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-black/65 border border-white/15 text-[10px] font-semibold text-white">
                      {REGION_LABELS[srv.primaryRegion] || srv.primaryRegion}
                    </span>
                    {srv.crossplay && (
                      <span
                        title="Funciona no PC e Celular (Bedrock)"
                        className="px-1.5 py-0.5 rounded-md bg-sky-600/80 text-white text-[10px] font-bold inline-flex items-center gap-0.5"
                      >
                        <Smartphone className="w-2.5 h-2.5" />
                        Cross
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-2 left-3.5 right-3.5 flex items-end gap-3">
                    <ServerLogo server={srv} sizeClass="w-12 h-12" />
                    <div className="min-w-0 pb-0.5">
                      <h3 className="text-sm font-bold text-white truncate drop-shadow">
                        {srv.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopyIp(srv.address)}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-white/80 hover:text-white truncate max-w-full"
                        title="Clique para copiar o IP"
                      >
                        <span className="truncate">{srv.address}</span>
                        {copiedIp === srv.address ? (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60 shrink-0" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div className="p-3.5 flex-1 flex flex-col gap-3">
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed min-h-[34px]">
                    {srv.description || 'Servidor público de Minecraft Java Edition.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[10px] font-mono font-semibold text-[var(--accent)]">
                      MC {srv.versionRange}
                    </span>
                    {srv.gameTypes.slice(0, 3).map((gt) => (
                      <span
                        key={gt}
                        className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-secondary)]"
                      >
                        {GAME_TYPE_LABELS_PT[gt] || gt}
                      </span>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="mt-auto pt-2 border-t border-[var(--border-hairline)] flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!activeInstance}
                      onClick={() =>
                        activeInstance &&
                        onLaunchServer(activeInstance, {
                          serverAddress: srv.address,
                          disableSkinInjector: disableSkinForMultiplayer,
                        })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => openServerDetails(srv)}
                      className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
                    >
                      Ver mais
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(srv)}
                      disabled={saved}
                      title={saved ? 'Já salvo nos seus IPs' : 'Salvar servidor'}
                      className={`p-2 rounded-xl border transition-colors ${
                        saved
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:border-[var(--border-strong)] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
            Página <strong className="text-[var(--text-primary)]">{data.page}</strong> de{' '}
            <strong className="text-[var(--text-primary)]">{data.totalPages}</strong>
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages || loading}
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:border-[var(--border-strong)] transition-colors"
          >
            Próxima
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Server Detail Modal with Live Status Ping */}
      {selectedServer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSelectedServer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl launcher-island-solid border border-[var(--border-strong)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header banner */}
            <div className="relative h-32 w-full bg-[#0e111f] overflow-hidden shrink-0">
              {selectedServer.bannerUrl && (
                <img
                  src={selectedServer.bannerUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-65"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#101321] via-[#101321]/50 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedServer(null)}
                aria-label="Fechar detalhes do servidor"
                className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-5 right-5 flex items-end gap-3.5">
                <ServerLogo server={selectedServer} sizeClass="w-14 h-14" />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white truncate">{selectedServer.name}</h2>
                  <div className="flex items-center gap-2 text-xs font-mono text-white/85">
                    <span>{selectedServer.address}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyIp(selectedServer.address)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px]"
                    >
                      {copiedIp === selectedServer.address ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copiar IP
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Live Status Bar */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                {loadingStatus ? (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                    Consultando jogadores online agora...
                  </div>
                ) : liveStatus ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          liveStatus.online ? 'bg-emerald-400' : 'bg-red-400'
                        }`}
                      />
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {liveStatus.online ? 'Online agora' : 'Offline no momento'}
                      </span>
                      {liveStatus.versionName && (
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          · {liveStatus.versionName}
                        </span>
                      )}
                    </div>
                    {liveStatus.online && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 tabular-nums">
                        <Users className="w-3.5 h-3.5" />
                        {liveStatus.playersOnline.toLocaleString('pt-BR')} /{' '}
                        {liveStatus.playersMax.toLocaleString('pt-BR')} jogadores
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-[var(--text-muted)]">
                    Não foi possível consultar o status ao vivo agora.
                  </div>
                )}
              </div>

              {/* Description / MOTD */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[var(--text-primary)]">O que tem no servidor</div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {selectedServer.description || 'Servidor público de Minecraft Java Edition.'}
                </p>
                {liveStatus?.motdClean && (
                  <p className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-lg p-2.5 whitespace-pre-wrap">
                    {liveStatus.motdClean}
                  </p>
                )}
              </div>

              {/* Game Modes */}
              {selectedServer.gameTypes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[var(--text-primary)]">Modos de jogo</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedServer.gameTypes.map((gt) => (
                      <span
                        key={gt}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)]"
                      >
                        {GAME_TYPE_LABELS_PT[gt] || gt}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Supported Versions */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Versões que conseguem entrar ({selectedServer.versionRange})
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                  {selectedServer.minecraftVersions.length > 0 ? (
                    selectedServer.minecraftVersions.map((ver) => (
                      <span
                        key={ver}
                        className="px-2 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-mono text-[var(--accent)]"
                      >
                        {ver}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">
                      {selectedServer.primaryVersion || 'Consulte dentro do jogo'}
                    </span>
                  )}
                </div>
              </div>

              {/* External links */}
              {(selectedServer.website || selectedServer.discord) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {selectedServer.website && (
                    <a
                      href={selectedServer.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Site oficial
                    </a>
                  )}
                  {selectedServer.discord && (
                    <a
                      href={selectedServer.discord}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-xs font-semibold text-indigo-300 hover:bg-indigo-600/30"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Discord
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/30 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleSave(selectedServer)}
                disabled={isSaved(selectedServer.address)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-60"
              >
                {isSaved(selectedServer.address) ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Salvo
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" />
                    Salvar IP
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={!activeInstance}
                onClick={() => {
                  if (!activeInstance) return;
                  onLaunchServer(activeInstance, {
                    serverAddress: selectedServer.address,
                    disableSkinInjector: disableSkinForMultiplayer,
                  });
                  setSelectedServer(null);
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-bold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Entrar neste Servidor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
