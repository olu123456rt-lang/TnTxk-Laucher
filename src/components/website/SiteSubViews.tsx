import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  RefreshCw,
  Search,
  Server,
  X,
} from 'lucide-react';
import { AppVersionInfo } from '../../version';
import {
  BLOG_POSTS,
  BlogCategory,
  BlogPost,
  ROADMAP_ITEMS,
  RoadmapStatus,
} from '../../data/websiteContent';
import { GlobalServersExplorer } from '../GlobalServersExplorer';

interface ChangelogTabProps {
  latestRelease: AppVersionInfo;
  currentVersion: string;
  checkingUpdate: boolean;
  updateCheckStatus: string | null;
  onCheckUpdate: () => void;
}

export const WebsiteChangelogTab: React.FC<ChangelogTabProps> = ({
  latestRelease,
  currentVersion,
  checkingUpdate,
  updateCheckStatus,
  onCheckUpdate,
}) => {
  const historyList =
    latestRelease.history && latestRelease.history.length > 0
      ? latestRelease.history
      : [
          {
            version: latestRelease.version || currentVersion,
            releasedAt: latestRelease.releasedAt,
            notes:
              latestRelease.highlights && latestRelease.highlights.length > 0
                ? latestRelease.highlights
                : [latestRelease.summary],
          },
        ];

  return (
    <section className="tntxk-3d-enter max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-4 lg:sticky lg:top-24 self-start space-y-5">
          <div className="text-xs font-medium text-[#f0c980]">
            Registro de alterações
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Novidades
          </h1>
          <p className="text-sm text-slate-300/80 leading-relaxed">
            Acompanhe cada atualização lançada para o TnTxk Novo, TnTxk Clássico e este site oficial. Os dados são lidos em tempo real do servidor.
          </p>

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={onCheckUpdate}
              disabled={checkingUpdate}
              className="tntxk-btn-3d-pine inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span>{checkingUpdate ? 'Verificando...' : 'Verificar atualização'}</span>
            </button>
            {updateCheckStatus && (
              <p className="text-xs text-slate-300 leading-relaxed">{updateCheckStatus}</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="relative pl-6 sm:pl-8 border-l border-white/[0.1] space-y-10">
            {historyList.map((entry, idx) => (
              <article key={`${entry.version}-${idx}`} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[29px] sm:-left-[37px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#060b0a] ${
                    idx === 0 ? 'bg-[#dc2626]' : 'bg-slate-600'
                  }`}
                />
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
                    v{entry.version}
                  </h2>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {entry.releasedAt}
                  </span>
                  {idx === 0 && (
                    <span className="text-xs font-medium text-[#f0c980]">· Versão atual</span>
                  )}
                </div>

                <div className="tntxk-3d-card p-5 sm:p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08]">
                  <ul className="space-y-2.5">
                    {entry.notes.map((note, noteIdx) => (
                      <li
                        key={noteIdx}
                        className="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed"
                      >
                        <Check className="w-4 h-4 text-[#f0c980] shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const ROADMAP_GROUPS: { id: RoadmapStatus; label: string; subtitle: string; dotColor: string }[] = [
  {
    id: 'andamento',
    label: 'Em andamento',
    subtitle: 'Recursos em desenvolvimento ativo neste momento.',
    dotColor: 'bg-sky-400',
  },
  {
    id: 'planejado',
    label: 'Planejado',
    subtitle: 'Melhorias previstas para as próximas versões do TnTxk.',
    dotColor: 'bg-amber-400',
  },
  {
    id: 'lancado',
    label: 'Já lançado',
    subtitle: 'Entregas reais que já estão funcionando no launcher e no site.',
    dotColor: 'bg-emerald-400',
  },
];

export const WebsiteRoadmapTab: React.FC = () => {
  return (
    <section className="tntxk-3d-enter max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-12">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#f0c980]">
          Direção do projeto
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
          Roteiro de desenvolvimento
        </h1>
        <p className="text-sm sm:text-base text-slate-300/80 leading-relaxed">
          Transparência sobre o que já entregamos, o que está sendo construído agora e o que vem a seguir no TnTxk Launcher.
        </p>
      </div>

      <div className="space-y-12">
        {ROADMAP_GROUPS.map((group) => {
          const items = ROADMAP_ITEMS.filter((i) => i.status === group.id);
          if (items.length === 0) return null;
          return (
            <div key={group.id} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${group.dotColor}`} aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-white">{group.label}</h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {items.length}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{group.subtitle}</p>
              </div>

              <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="tntxk-3d-card p-6 rounded-2xl bg-[#0c1412] border border-white/[0.08] flex flex-col gap-3"
                  >
                    <div className="text-xs font-mono text-slate-400">{item.versionOrEta}</div>
                    <h3 className="font-display text-lg font-bold text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-300/80 leading-relaxed">{item.description}</p>
                    <ul className="pt-2 space-y-1.5 border-t border-white/[0.06] mt-auto">
                      {item.highlights.map((h) => (
                        <li key={h} className="text-xs text-slate-300 flex items-start gap-2">
                          <span className="text-[#f0c980] mt-0.5">·</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

interface WebsiteServersTabProps {
  onEnterLauncher?: () => void;
}

export const WebsiteServersTab: React.FC<WebsiteServersTabProps> = ({ onEnterLauncher }) => {
  return (
    <section className="tntxk-3d-enter max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#f0c980] inline-flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" />
            <span>Diretório ao vivo</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Servidores verificados
          </h1>
          <p className="text-sm text-slate-300/80 leading-relaxed">
            Explore mais de 1.500 servidores reais com filtros por região, modo de jogo, versão e suporte a PC + Celular. Copie o IP ou abra o launcher para entrar.
          </p>
        </div>

        {onEnterLauncher && (
          <button
            type="button"
            onClick={onEnterLauncher}
            className="tntxk-btn-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold whitespace-nowrap self-start md:self-auto cursor-pointer"
          >
            <span>Abrir Launcher para entrar</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Scope dark + 3D+2D Christmas launcher variables so GlobalServersExplorer matches the site & launcher */}
      <div className="dark tntxk-launcher-3d rounded-2xl bg-[#0a1210] border border-amber-200/18 p-4 sm:p-6 shadow-[0_24px_56px_-22px_rgba(0,0,0,0.9)]" data-accent="red">
        <GlobalServersExplorer
          activeInstance={null}
          savedServers={[]}
          disableSkinForMultiplayer={false}
          onSaveServer={() => onEnterLauncher?.()}
          onLaunchServer={() => onEnterLauncher?.()}
        />
      </div>
    </section>
  );
};

export const WebsiteBlogTab: React.FC = () => {
  const [category, setCategory] = useState<'tudo' | BlogCategory>('tudo');
  const [query, setQuery] = useState('');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLOG_POSTS.filter((post) => {
      if (category !== 'tudo' && post.category !== category) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        (post.versionTag || '').toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <section className="tntxk-3d-enter max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#f0c980] inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Blog e guias</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Guias e notas de versão
          </h1>
          <p className="text-sm sm:text-base text-slate-300/80 leading-relaxed">
            Tutoriais rápidos para Windows, Android e Java, além dos resumos das principais atualizações do TnTxk Launcher.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div
            role="tablist"
            aria-label="Filtrar artigos"
            className="inline-flex items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]"
          >
            {(
              [
                { id: 'tudo', label: 'Tudo' },
                { id: 'guias', label: 'Guias' },
                { id: 'versoes', label: 'Versões' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  category === tab.id
                    ? 'tntxk-btn-3d text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar guia..."
              aria-label="Buscar artigo ou guia"
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0c1412] border border-white/[0.09] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-200/40"
            />
          </div>
        </div>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#0c1412] border border-white/[0.08] text-center text-sm text-slate-400">
          Nenhum artigo encontrado para essa busca.
        </div>
      ) : (
        <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="tntxk-3d-card group p-6 rounded-2xl bg-[#0c1412] hover:bg-[#111c19] border border-white/[0.08] hover:border-amber-200/25 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <span className={post.category === 'versoes' ? 'text-[#f0c980]' : 'text-emerald-400'}>
                  {post.category === 'versoes' ? 'Versão' : 'Guia'}
                </span>
                <span>·</span>
                <span className="tabular-nums">{post.date}</span>
                {post.versionTag && (
                  <>
                    <span>·</span>
                    <span className="text-slate-300 tabular-nums">{post.versionTag}</span>
                  </>
                )}
              </div>

              <h2 className="font-display text-lg font-bold text-white leading-snug group-hover:text-[#f5dfb2] transition-colors">
                {post.title}
              </h2>

              <p className="text-sm text-slate-400 leading-relaxed flex-1">{post.excerpt}</p>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-slate-500 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {post.readTime} de leitura
                </span>
                <button
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="text-white hover:text-[#f0c980] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  Ler artigo
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePost(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-modal-title"
        >
          <div
            className="tntxk-3d-enter w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#0c1412] border border-amber-200/25 shadow-[0_32px_68px_-20px_rgba(0,0,0,0.95)] p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                  <span className={activePost.category === 'versoes' ? 'text-[#f0c980]' : 'text-emerald-400'}>
                    {activePost.category === 'versoes' ? 'Versão' : 'Guia'}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3 h-3" />
                    {activePost.date}
                  </span>
                  <span>·</span>
                  <span>{activePost.readTime}</span>
                </div>
                <h2
                  id="blog-modal-title"
                  className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
                >
                  {activePost.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePost(null)}
                aria-label="Fechar artigo"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5 text-sm text-slate-300 leading-relaxed">
              {activePost.sections.map((sec, idx) => (
                <div key={idx} className="space-y-3">
                  {sec.heading && (
                    <h3 className="font-display text-lg font-bold text-white pt-1">{sec.heading}</h3>
                  )}
                  {sec.paragraphs.map((p, pIdx) => (
                    <p key={pIdx}>{p}</p>
                  ))}
                  {sec.bullets && (
                    <ul className="space-y-2 pl-1">
                      {sec.bullets.map((b, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2.5 text-slate-200">
                          <Check className="w-4 h-4 text-[#f0c980] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex justify-end">
              <button
                type="button"
                onClick={() => setActivePost(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white text-xs font-semibold cursor-pointer"
              >
                Fechar leitura
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
