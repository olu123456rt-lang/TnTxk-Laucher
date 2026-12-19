import React from 'react';
import { ArrowUpRight, Copy, Check, Globe, Shield, Shirt, Terminal, Users } from 'lucide-react';
import { ContentKind, ModLoader } from '../types/launcher';

export interface ContentFilterState {
  source: 'all' | 'modrinth' | 'curseforge';
  kind: ContentKind;
  mcVersion: string;
  loader: ModLoader | 'quilt' | 'legacy-fabric' | 'all';
  category: string;
}

interface RightPanelProps {
  activeTab: string;
  transparentIslands: boolean;
  availableVersions: string[];
  contentFilters: ContentFilterState;
  onChangeContentFilters: (next: ContentFilterState) => void;
  serverFilterOfflineOnly: boolean;
  onToggleServerFilterOfflineOnly: (val: boolean) => void;
  serverRegionFilter: string;
  onChangeServerRegionFilter: (val: string) => void;
  onNavigateTab: (tab: 'home' | 'instances' | 'amigos' | 'mods' | 'console' | 'skins' | 'java') => void;
  onOpenSettings: () => void;
}

const NEWS_ITEMS = [
  {
    id: 'n1',
    title: 'Minecraft Java 26.4 & Java 25',
    date: 'SUA CONTA OFFLINE & SKIN',
    image: '/src/assets/images/modpack_shaders_valley_1797535324203.jpg',
    tab: 'instances' as const,
  },
  {
    id: 'n2',
    title: 'Halloween nos Realms & Mapas',
    date: 'EVENTO DA COMUNIDADE',
    image: '/src/assets/images/news_realms_castle_1797535325297.jpg',
    tab: 'mods' as const,
  },
  {
    id: 'n3',
    title: 'Modpacks com Shaders em 1 Clique',
    date: 'CENTRAL DE CONTEÚDO',
    image: '/src/assets/images/modpack_creature_forest_1797535324845.jpg',
    tab: 'mods' as const,
  },
  {
    id: 'n4',
    title: 'Jogue em LAN com Amigos (e4mc)',
    date: 'MULTIJOGADOR OFFLINE',
    image: '/src/assets/images/modpack_blossom_castle_1797535324843.jpg',
    tab: 'amigos' as const,
  },
];

export const RightPanel: React.FC<RightPanelProps> = ({
  activeTab,
  transparentIslands,
  availableVersions,
  contentFilters,
  onChangeContentFilters,
  serverFilterOfflineOnly,
  onToggleServerFilterOfflineOnly,
  serverRegionFilter,
  onChangeServerRegionFilter,
  onNavigateTab,
}) => {
  const [copiedCmd, setCopiedCmd] = React.useState(false);

  const islandClass = `rounded-2xl ${
    transparentIslands ? 'launcher-island launcher-island-blur' : 'launcher-island-solid'
  }`;

  if (activeTab === 'mods') {
    const contentKinds: { id: ContentKind; label: string }[] = [
      { id: 'mod', label: 'Mods' },
      { id: 'modpack', label: 'Modpacks' },
      { id: 'resourcepack', label: 'Pacotes de recursos' },
      { id: 'shader', label: 'Shaders' },
      { id: 'datapack', label: 'Pacotes de dados' },
    ];
    const loaderOptions: { id: ContentFilterState['loader']; label: string }[] = [
      { id: 'fabric', label: 'Fabric' },
      { id: 'legacy-fabric', label: 'Legacy Fabric' },
      { id: 'forge', label: 'Forge' },
      { id: 'neoforge', label: 'NeoForge' },
      { id: 'quilt', label: 'Quilt' },
      { id: 'all', label: 'Todos' },
    ];
    const categories = [
      { id: '', label: 'Todas' },
      { id: 'adventure', label: 'Aventura' },
      { id: 'cursed', label: 'Cursed' },
      { id: 'optimization', label: 'Otimização' },
      { id: 'technology', label: 'Tecnologia' },
      { id: 'magic', label: 'Magia' },
      { id: 'utility', label: 'Utilidade' },
      { id: 'mobs', label: 'Mobs' },
      { id: 'decoration', label: 'Decoração' },
    ];

    return (
      <aside className={`w-full xl:w-[290px] shrink-0 p-4 flex flex-col justify-between gap-5 ${islandClass}`}>
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Filtros</h2>
            <button
              type="button"
              onClick={() =>
                onChangeContentFilters({
                  source: 'all',
                  kind: 'mod',
                  mcVersion: '',
                  loader: 'all',
                  category: '',
                })
              }
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              Limpar
            </button>
          </div>

          {/* Fonte */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">FONTE</div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => onChangeContentFilters({ ...contentFilters, source: 'all' })}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  contentFilters.source === 'all'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => onChangeContentFilters({ ...contentFilters, source: 'modrinth' })}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  contentFilters.source === 'modrinth'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Modrinth
              </button>
              <button
                type="button"
                onClick={() => onChangeContentFilters({ ...contentFilters, source: 'curseforge' })}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  contentFilters.source === 'curseforge'
                    ? 'bg-orange-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                CurseForge
              </button>
            </div>
          </div>

          {/* Tipo de Conteúdo */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
              TIPO DE CONTEÚDO
            </div>
            <div className="flex flex-wrap gap-1.5">
              {contentKinds.map((k) => {
                const active = contentFilters.kind === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => onChangeContentFilters({ ...contentFilters, kind: k.id })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Versão do Jogo */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
              VERSÃO DO JOGO
            </div>
            <select
              value={contentFilters.mcVersion}
              onChange={(e) => onChangeContentFilters({ ...contentFilters, mcVersion: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="">Usar versão da instância</option>
              {availableVersions.slice(0, 25).map((v) => (
                <option key={v} value={v}>
                  Minecraft {v}
                </option>
              ))}
            </select>
          </div>

          {/* Mod Loaders */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">MOD LOADERS</div>
            <div className="grid grid-cols-2 gap-1.5">
              {loaderOptions.map((ldr) => {
                const active = contentFilters.loader === ldr.id;
                return (
                  <button
                    key={ldr.id}
                    type="button"
                    onClick={() => onChangeContentFilters({ ...contentFilters, loader: ldr.id })}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors truncate ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {ldr.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categorias */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">CATEGORIAS</div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const active = contentFilters.category === cat.id;
                return (
                  <button
                    key={cat.id || 'all'}
                    type="button"
                    onClick={() => onChangeContentFilters({ ...contentFilters, category: cat.id })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>TnTxk · luigifgiko</span>
          <button
            type="button"
            onClick={() => onNavigateTab('console')}
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            Console
          </button>
        </div>
      </aside>
    );
  }

  if (activeTab === 'amigos') {
    return (
      <aside className={`w-full xl:w-[290px] shrink-0 p-4 flex flex-col justify-between gap-5 ${islandClass}`}>
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Filtros & LAN</h2>
            <Globe className="w-4 h-4 text-[var(--accent)]" />
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">REGIÃO</div>
            <select
              value={serverRegionFilter}
              onChange={(e) => onChangeServerRegionFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="all">Todas as Regiões</option>
              <option value="br">Brasil / América do Sul</option>
              <option value="global">Global</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
              TIPO DE CONTA
            </div>
            <button
              type="button"
              onClick={() => onToggleServerFilterOfflineOnly(!serverFilterOfflineOnly)}
              className={`w-full px-3 py-2 rounded-xl border text-left text-xs font-medium transition-colors ${
                serverFilterOfflineOnly
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              {serverFilterOfflineOnly ? 'Compatível Offline (Ativo)' : 'Mostrar Todos'}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="text-xs font-semibold text-[var(--text-primary)]">Comando rápido no chat</div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              No seu mundo aberto, cole no chat para liberar LAN sem erro para amigos offline:
            </p>
            <div className="font-mono text-[11px] px-2.5 py-2 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] break-all">
              /publish true survival 25565
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText('/publish true survival 25565').catch(() => {});
                setCopiedCmd(true);
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCmd ? 'Copiado!' : 'Copiar /publish'}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
          TnTxk Launcher · Criador: <span className="text-[var(--text-primary)] font-semibold">luigifgiko</span>
        </div>
      </aside>
    );
  }

  return (
    <aside className={`w-full xl:w-[290px] shrink-0 p-4 flex flex-col justify-between gap-5 ${islandClass}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">Notícias & Atalhos</h2>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Minecraft Java</span>
        </div>

        <div className="space-y-3">
          {NEWS_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="w-full flex items-center gap-3 p-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-left transition-colors group"
            >
              <img
                src={item.image}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-16 h-11 rounded-lg object-cover shrink-0 border border-white/10"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
                  {item.title}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">{item.date}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Creator & Tools Island matching "Xyrios" card in screenshots */}
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src="/src/assets/images/tntxk_tnt_logo_1797602250208.jpg"
                alt="TnTxk"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-md object-cover border border-white/10"
              />
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)] leading-tight">TnTxk Hub</div>
                <div className="text-[11px] text-[var(--text-muted)] leading-tight">
                  Criador: <span className="text-[var(--text-primary)] font-semibold">luigifgiko</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('skins')}
              className="p-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--accent)] text-[var(--text-secondary)] hover:text-white transition-colors"
              title="Abrir Personalização"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Personalize sua skin offline, instale modpacks com shaders e jogue com amigos em LAN em qualquer versão.
          </p>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab('skins')}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-lg bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Shirt className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Skins</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('amigos')}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-lg bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Amigos</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('console')}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-lg bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              <span>Console</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 pt-1 text-[var(--text-muted)]">
          <button
            type="button"
            onClick={() => onNavigateTab('java')}
            className="text-[11px] hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1"
          >
            <Shield className="w-3.5 h-3.5" />
            Java & Sistema
          </button>
        </div>
      </div>
    </aside>
  );
};
