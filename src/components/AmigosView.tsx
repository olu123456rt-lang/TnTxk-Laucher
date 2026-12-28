import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Play,
  Plus,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { LOADER_INFO } from '../data/launcherCatalog';
import {
  Account,
  FriendServerEntry,
  GameInstance,
  InstalledMod,
} from '../types/launcher';
import { GlobalServersExplorer } from './GlobalServersExplorer';
import { InstanceIcon } from './InstanceIcon';

interface AmigosViewProps {
  instances: GameInstance[];
  activeInstance: GameInstance | null;
  activeAccount: Account;
  savedServers: FriendServerEntry[];
  disableSkinForMultiplayer: boolean;
  onToggleDisableSkinForMultiplayer: (val: boolean) => void;
  onSelectInstance: (id: string) => void;
  onUpdateInstance: (updated: GameInstance) => void;
  onQuickRenameAccount: (newNick: string) => string | null;
  onOpenAccountModal: () => void;
  onLaunchWithMultiplayer: (
    instance: GameInstance,
    options: { serverAddress?: string; disableSkinInjector?: boolean }
  ) => void;
  onSaveServer: (entry: FriendServerEntry) => void;
  onDeleteServer: (id: string) => void;
}

export const AmigosView: React.FC<AmigosViewProps> = ({
  instances,
  activeInstance,
  activeAccount,
  savedServers,
  disableSkinForMultiplayer,
  onToggleDisableSkinForMultiplayer,
  onSelectInstance,
  onUpdateInstance,
  onQuickRenameAccount,
  onOpenAccountModal,
  onLaunchWithMultiplayer,
  onSaveServer,
  onDeleteServer,
}) => {
  const [viewTab, setViewTab] = useState<'world' | 'friends'>('world');
  const [friendAddress, setFriendAddress] = useState('');
  const [friendLabel, setFriendLabel] = useState('');
  const [quickNick, setQuickNick] = useState('');
  const [nickError, setNickError] = useState('');
  const [nickSaved, setNickSaved] = useState(false);

  const [installingNetMod, setInstallingNetMod] = useState(false);
  const [netModStatus, setNetModStatus] = useState<string | null>(null);
  const [recommendedSlug, setRecommendedSlug] = useState<'e4mc' | 'world-host'>('e4mc');
  const [checkingModSupport, setCheckingModSupport] = useState(false);
  const [hasCompatibleOnlineMod, setHasCompatibleOnlineMod] = useState(true);
  const [copiedFirewallCmd, setCopiedFirewallCmd] = useState(false);
  const [copiedPublishCmd, setCopiedPublishCmd] = useState(false);
  const [installingSkinMod, setInstallingSkinMod] = useState(false);
  const [skinModStatus, setSkinModStatus] = useState<string | null>(null);

  const installedMods = activeInstance?.mods || [];
  const hasLanTunnelMod = installedMods.some(
    (m) =>
      m.enabled &&
      (m.slug === 'e4mc' ||
        m.slug === 'world-host' ||
        m.fileName.toLowerCase().includes('e4mc') ||
        m.fileName.toLowerCase().includes('world-host'))
  );
  const hasSkinRestorerMod = installedMods.some(
    (m) =>
      m.enabled &&
      (m.slug === 'skinrestorer' ||
        m.slug === 'skinsrestorer' ||
        m.fileName.toLowerCase().includes('skinrestorer') ||
        m.fileName.toLowerCase().includes('skinsrestorer'))
  );

  const isDefaultNick =
    activeAccount.username.trim().toLowerCase() === 'tntxkplayer';

  // Verifica se e4mc ou world-host possui versão real para a versão atual
  useEffect(() => {
    if (!activeInstance) return;
    let active = true;
    const loaderToCheck =
      activeInstance.loader === 'vanilla' ? 'fabric' : activeInstance.loader;
    setCheckingModSupport(true);
    setNetModStatus(null);

    fetch(
      `/api/mods/search?type=mod&q=e4mc&loader=${encodeURIComponent(
        loaderToCheck
      )}&version=${encodeURIComponent(activeInstance.mcVersion)}`
    )
      .then((r) => r.json())
      .then(async (data) => {
        if (!active) return;
        const hits: Array<{ slug?: string }> = Array.isArray(data?.hits)
          ? data.hits
          : [];
        if (hits.some((h) => h.slug === 'e4mc')) {
          setRecommendedSlug('e4mc');
          setHasCompatibleOnlineMod(true);
          return;
        }
        const whRes = await fetch(
          `/api/mods/search?type=mod&q=world-host&loader=${encodeURIComponent(
            loaderToCheck
          )}&version=${encodeURIComponent(activeInstance.mcVersion)}`
        ).then((r) => r.json());
        if (!active) return;
        const whHits: Array<{ slug?: string }> = Array.isArray(whRes?.hits)
          ? whRes.hits
          : [];
        if (whHits.some((h) => h.slug === 'world-host')) {
          setRecommendedSlug('world-host');
          setHasCompatibleOnlineMod(true);
        } else {
          setRecommendedSlug('e4mc');
          setHasCompatibleOnlineMod(false);
        }
      })
      .catch(() => {
        if (active) setHasCompatibleOnlineMod(true);
      })
      .finally(() => {
        if (active) setCheckingModSupport(false);
      });

    return () => {
      active = false;
    };
  }, [activeInstance?.id, activeInstance?.mcVersion, activeInstance?.loader]);

  const handleSaveQuickNick = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onQuickRenameAccount(quickNick);
    if (err) {
      setNickError(err);
      return;
    }
    setNickError('');
    setQuickNick('');
    setNickSaved(true);
    setTimeout(() => setNickSaved(false), 2500);
  };

  const handleInstallMultiplayerMod = async () => {
    if (!activeInstance || installingNetMod) return;
    setInstallingNetMod(true);
    setNetModStatus(null);

    try {
      let targetLoader = activeInstance.loader;
      let targetLoaderVer = activeInstance.loaderVersion;

      if (targetLoader === 'vanilla') {
        const res = await fetch(
          `/api/loaders?loader=fabric&mcVersion=${encodeURIComponent(
            activeInstance.mcVersion
          )}`
        );
        const data = await res.json();
        const best = Array.isArray(data?.versions) ? data.versions[0] : null;
        const bestVersion = typeof best === 'string' ? best : best?.version;
        if (!bestVersion) {
          setNetModStatus(
            `O Fabric ainda não está disponível para ${activeInstance.mcVersion}. Use Radmin VPN + Abrir para LAN no Vanilla.`
          );
          return;
        }
        targetLoader = 'fabric';
        targetLoaderVer = bestVersion;
      }

      const nextMods: InstalledMod[] = [...activeInstance.mods];
      const modSlug = recommendedSlug;

      if (
        targetLoader === 'fabric' &&
        !nextMods.some(
          (m) =>
            m.slug === 'fabric-api' ||
            m.fileName.toLowerCase().includes('fabric-api')
        )
      ) {
        nextMods.push({
          id: `mod-fabric-api-${Date.now()}`,
          name: 'Fabric API',
          fileName: `fabric-api-${activeInstance.mcVersion}.jar`,
          version: activeInstance.mcVersion,
          author: 'modmuss50',
          enabled: true,
          source: 'catalog',
          sizeKb: 2100,
          description: 'Biblioteca necessária para mods no Fabric.',
          kind: 'mod',
          slug: 'fabric-api',
        });
      }

      if (
        !nextMods.some(
          (m) =>
            m.slug === modSlug || m.fileName.toLowerCase().includes(modSlug)
        )
      ) {
        nextMods.push({
          id: `mod-${modSlug}-${Date.now()}`,
          name:
            modSlug === 'e4mc'
              ? 'e4mc (Jogar com Amigos LAN)'
              : 'World Host (Multiplayer Direto)',
          fileName: `${modSlug}-${activeInstance.mcVersion}.jar`,
          version: activeInstance.mcVersion,
          author: modSlug === 'e4mc' ? 'vgskye' : 'Gaming32',
          enabled: true,
          source: 'catalog',
          sizeKb: 480,
          description:
            modSlug === 'e4mc'
              ? 'Libera um link público ao clicar em Abrir para LAN.'
              : 'Permite convidar amigos direto pelo mundo singleplayer.',
          kind: 'mod',
          slug: modSlug,
        });
      }

      onUpdateInstance({
        ...activeInstance,
        loader: targetLoader,
        loaderVersion: targetLoaderVer,
        mods: nextMods,
      });

      setNetModStatus(
        `${
          modSlug === 'e4mc' ? 'e4mc' : 'World Host'
        } adicionado! Ao abrir seu mundo, clique em "Abrir para LAN" e envie o link para seu amigo.`
      );
    } catch {
      setNetModStatus('Não foi possível consultar o loader agora. Tente novamente.');
    } finally {
      setInstallingNetMod(false);
    }
  };

  const handleInstallSkinRestorer = async () => {
    if (!activeInstance) return;
    setInstallingSkinMod(true);
    setSkinModStatus(null);
    try {
      const targetLoader =
        activeInstance.loader === 'vanilla' ? 'fabric' : activeInstance.loader;
      let targetLoaderVer = activeInstance.loaderVersion;
      if (activeInstance.loader === 'vanilla') {
        const res = await fetch(
          `/api/loaders?loader=fabric&version=${encodeURIComponent(activeInstance.mcVersion)}`
        );
        const data = await res.json();
        targetLoaderVer = data.versions?.[0]?.version || 'latest';
      }

      const searchRes = await fetch(
        `/api/mods/search?type=mod&q=skinrestorer&loader=${encodeURIComponent(
          targetLoader
        )}&version=${encodeURIComponent(activeInstance.mcVersion)}`
      ).then((r) => r.json());
      const hits: Array<{ slug?: string }> = Array.isArray(searchRes?.hits)
        ? searchRes.hits
        : [];
      const found = hits.some((h) => h.slug === 'skinrestorer');
      if (!found) {
        setSkinModStatus(
          `Não foi encontrada versão do Skin Restorer para ${activeInstance.mcVersion} (${targetLoader}).`
        );
        return;
      }

      const nextMods: InstalledMod[] = [...installedMods];
      if (
        targetLoader === 'fabric' &&
        !nextMods.some(
          (m) => m.slug === 'fabric-api' || m.fileName.toLowerCase().includes('fabric-api')
        )
      ) {
        nextMods.push({
          id: `mod-fabric-api-${Date.now()}`,
          name: 'Fabric API',
          fileName: `fabric-api-${activeInstance.mcVersion}.jar`,
          version: activeInstance.mcVersion,
          author: 'modmuss50',
          enabled: true,
          source: 'catalog',
          sizeKb: 2100,
          description: 'Biblioteca necessária para mods no Fabric.',
          kind: 'mod',
          slug: 'fabric-api',
        });
      }

      if (!hasSkinRestorerMod) {
        nextMods.push({
          id: `mod-skinrestorer-${Date.now()}`,
          name: 'Skin Restorer (Skins em LAN & Online)',
          fileName: `skinrestorer-${activeInstance.mcVersion}.jar`,
          version: activeInstance.mcVersion,
          author: 'Lionarius',
          enabled: true,
          source: 'catalog',
          sizeKb: 620,
          description: 'Sincroniza skins para jogadores Originais e SKlauncher na sua LAN/e4mc.',
          kind: 'mod',
          slug: 'skinrestorer',
        });
      }

      onUpdateInstance({
        ...activeInstance,
        loader: targetLoader,
        loaderVersion: targetLoaderVer,
        mods: nextMods,
      });
      setSkinModStatus(
        'Skin Restorer instalado! Ao abrir sua LAN, use /skin set mojang <nick> ou /skin set web classic <link.png> para todos verem sua skin.'
      );
    } catch {
      setSkinModStatus('Falha ao consultar o Modrinth agora. Tente novamente.');
    } finally {
      setInstallingSkinMod(false);
    }
  };

  const handleConnectDirect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInstance) return;
    const addr = friendAddress.trim();
    if (!addr) return;
    onLaunchWithMultiplayer(activeInstance, {
      serverAddress: addr,
      disableSkinInjector: disableSkinForMultiplayer,
    });
  };

  const handleAddSavedServer = () => {
    const addr = friendAddress.trim();
    if (!addr) return;
    onSaveServer({
      id: `srv-${Date.now()}`,
      name: friendLabel.trim() || addr,
      address: addr,
      mcVersion: activeInstance?.mcVersion,
      addedAt: Date.now(),
    });
    setFriendLabel('');
  };

  const handleCopyFirewallCommand = async () => {
    const cmd = `Get-ChildItem "$env:APPDATA\\.tntxk\\runtime" -Recurse -Filter "java*.exe" | ForEach-Object { New-NetFirewallRule -DisplayName "TnTxk-$($_.BaseName)" -Direction Inbound -Program $_.FullName -Action Allow -Profile Any -ErrorAction SilentlyContinue }`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedFirewallCmd(true);
      setTimeout(() => setCopiedFirewallCmd(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="tntxk-3d-enter space-y-6">
      {/* Header & Instance Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Servidores & Amigos
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Conexão direta, correção de rede IPv4/UUID e hospedagem sem Hamachi ou servidor pago
          </p>
        </div>

        {instances.length > 0 && activeInstance && (
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={activeInstance.id}
              onChange={(e) => onSelectInstance(e.target.value)}
              className="px-3.5 py-2.5 bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-xl text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
              aria-label="Selecionar instância para jogar com amigos"
            >
              {instances.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.mcVersion} · {LOADER_INFO[i.loader].label})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Sub-navigation switcher: 1,500+ Global Servers vs Amigos / LAN */}
      <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] gap-1">
        <button
          type="button"
          onClick={() => setViewTab('world')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            viewTab === 'world'
              ? 'bg-[var(--accent)] text-white'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          Servidores do Mundo (1.500+)
        </button>
        <button
          type="button"
          onClick={() => setViewTab('friends')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            viewTab === 'friends'
              ? 'bg-[var(--accent)] text-white'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Amigos / LAN & Salvos ({savedServers.length})
        </button>
      </div>

      {viewTab === 'world' ? (
        <GlobalServersExplorer
          activeInstance={activeInstance}
          savedServers={savedServers}
          disableSkinForMultiplayer={disableSkinForMultiplayer}
          onSaveServer={onSaveServer}
          onLaunchServer={onLaunchWithMultiplayer}
        />
      ) : (
        <>
      {/* Live Preflight Check Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Account & Nick Check */}
        <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isDefaultNick
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    : 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                }`}
              >
                {isDefaultNick ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <UserCheck className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  Nick atual: {activeAccount.username}
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {activeAccount.type === 'microsoft'
                    ? 'Conta Microsoft · Entra em servidores originais e LAN'
                    : 'Modo Offline · Entra em LAN, e4mc, Radmin e servidores sem verificação original'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenAccountModal}
              className="px-3 py-1.5 bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] rounded-xl border border-[var(--border-hairline)] whitespace-nowrap shrink-0 transition-colors"
            >
              Trocar conta
            </button>
          </div>

          {isDefaultNick ? (
            <form
              onSubmit={handleSaveQuickNick}
              className="pt-2 border-t border-white/10 space-y-2"
            >
              <p className="text-xs text-amber-300 leading-relaxed">
                Você está com o nick padrão <span className="font-mono">TnTxkPlayer</span>. Se o seu amigo também não mudou o nick, o jogo bloqueia a entrada dos dois ao mesmo tempo.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickNick}
                  onChange={(e) => setQuickNick(e.target.value)}
                  placeholder="Digite seu nick (ex: LuizGamer)"
                  maxLength={16}
                  className="flex-1 px-3 py-2 bg-[#0B0E14] border border-white/15 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  Salvar nick
                </button>
              </div>
              {nickError && (
                <p className="text-xs text-red-400">{nickError}</p>
              )}
            </form>
          ) : (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                {nickSaved
                  ? 'Nick atualizado! Agora seu amigo e você têm nicks únicos.'
                  : 'UUID Offline Mojang e rede IPv4 configurados automaticamente.'}
              </span>
            </div>
          )}
        </div>

        {/* Internet LAN Tunnel Mod Status */}
        {activeInstance && (
          <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <InstanceIcon
                  iconId={activeInstance.iconId}
                  customUrl={activeInstance.customIconDataUrl}
                  size={40}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {activeInstance.name}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                    {activeInstance.mcVersion} · {LOADER_INFO[activeInstance.loader].label} ·{' '}
                    {hasLanTunnelMod ? 'e4mc / Host pronto' : 'Sem mod de link LAN'}
                  </div>
                </div>
              </div>
            </div>

            {hasLanTunnelMod ? (
              <div className="pt-2 border-t border-[var(--border-hairline)] text-xs text-emerald-400 leading-relaxed">
                Tudo pronto para hospedar! Entre no seu mundo, aperte <span className="font-mono text-[var(--text-primary)]">ESC → Abrir para LAN</span> e envie o link que aparecer no chat para o seu amigo.
              </div>
            ) : (
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2.5">
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {activeInstance.loader === 'vanilla'
                    ? 'No Vanilla, "Abrir para LAN" só funciona na mesma casa/Wi-Fi. Para seu amigo entrar de qualquer lugar sem Hamachi, ative Fabric + e4mc:'
                    : hasCompatibleOnlineMod
                      ? `Adicione o mod ${recommendedSlug === 'e4mc' ? 'e4mc' : 'World Host'} para transformar seu "Abrir para LAN" em um endereço para amigos da internet:`
                      : `Para ${activeInstance.mcVersion}, conectem via mesma rede Wi-Fi, Radmin VPN ou servidor compatível.`}
                </p>

                {hasCompatibleOnlineMod && (
                  <button
                    type="button"
                    disabled={installingNetMod || checkingModSupport}
                    onClick={handleInstallMultiplayerMod}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {installingNetMod
                      ? 'Configurando...'
                      : activeInstance.loader === 'vanilla'
                        ? `Ativar Fabric + Instalar ${recommendedSlug === 'e4mc' ? 'e4mc' : 'World Host'}`
                        : `Instalar ${recommendedSlug === 'e4mc' ? 'e4mc' : 'World Host'} nesta instância`}
                  </button>
                )}

                {netModStatus && (
                  <p className="text-xs text-[var(--accent)] leading-relaxed">{netModStatus}</p>
                )}
              </div>
            )}

            {/* Skin Restorer 1-Click & SKlauncher / Original compatibility note */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Skins visíveis na LAN</strong>{' '}
                    (para SKlauncher e Minecraft Original)
                  </span>
                </div>
                {hasSkinRestorerMod ? (
                  <span className="text-[11px] font-semibold text-emerald-400">
                    Skin Restorer ativo
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={installingSkinMod}
                    onClick={handleInstallSkinRestorer}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-input)] hover:border-[var(--accent-border)] disabled:opacity-60 text-[var(--text-primary)] text-[11px] font-semibold rounded-lg border border-[var(--border-hairline)] transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    {installingSkinMod ? 'Instalando...' : 'Instalar Skin Restorer'}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                O erro de conexão na LAN com skin ativa foi corrigido na <strong className="text-[var(--text-primary)]">v2.3.12</strong>. A skin local (<span className="font-mono">127.0.0.1</span>) e capas offline aparecem só na sua tela porque ficam no seu PC. Para amigos no <strong className="text-[var(--text-primary)]">SKlauncher</strong> e <strong className="text-[var(--text-primary)]">Minecraft Original</strong> verem skins na sua LAN sem instalar nada, ative o <strong className="text-[var(--text-primary)]">Skin Restorer</strong> e use <span className="font-mono text-[var(--text-primary)]">/skin set mojang &lt;nick&gt;</span> ou <span className="font-mono text-[var(--text-primary)]">/skin set web classic &lt;url.png&gt;</span>.
              </p>
              {skinModStatus && (
                <p className="text-[11px] text-emerald-400 leading-relaxed">{skinModStatus}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main 2-Column Split: Join Friend vs Host / Troubleshoot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Entrar no mundo ou servidor do amigo */}
        <section className="lg:col-span-6 bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Entrar no mundo ou servidor do amigo
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Cole o IP ou link (e4mc, Aternos, Radmin VPN ou LAN) para conectar direto ao abrir o jogo
              </p>
            </div>
          </div>

          <form onSubmit={handleConnectDirect} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Endereço / IP do amigo
              </label>
              <input
                type="text"
                value={friendAddress}
                onChange={(e) => setFriendAddress(e.target.value)}
                placeholder="Ex: dragon-fly.e4mc.link ou meuamigo.aternos.me"
                className="w-full px-3.5 py-2.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xl text-sm text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={friendLabel}
                onChange={(e) => setFriendLabel(e.target.value)}
                placeholder="Nome para salvar (opcional, ex: Mundo do João)"
                className="flex-1 px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
              />
              <button
                type="button"
                disabled={!friendAddress.trim()}
                onClick={handleAddSavedServer}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] disabled:opacity-50 text-[var(--text-primary)] text-xs font-semibold rounded-xl border border-[var(--border-hairline)] whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Salvar IP
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer">
              <input
                type="checkbox"
                checked={disableSkinForMultiplayer}
                onChange={(e) => onToggleDisableSkinForMultiplayer(e.target.checked)}
                className="mt-0.5 accent-[var(--accent)]"
              />
              <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-[var(--text-primary)] block">Desativar skin local temporariamente</strong>
                Deixe desmarcado para sua skin aparecer no jogo e no LAN. Só marque se algum servidor externo específico recusar conexão.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={!activeInstance || !friendAddress.trim()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Conectar no Amigo Agora
              </button>

              {activeInstance && (
                <button
                  type="button"
                  onClick={() =>
                    onLaunchWithMultiplayer(activeInstance, {
                      disableSkinInjector: disableSkinForMultiplayer,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold rounded-xl border border-[var(--border-hairline)] transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4" />
                  Abrir sem IP fixo
                </button>
              )}
            </div>
          </form>

          {/* Saved Friend Servers */}
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
            <div className="text-xs font-semibold text-[var(--text-muted)]">
              Endereços salvos ({savedServers.length})
            </div>
            {savedServers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nenhum servidor salvo ainda. Digite um IP acima e clique em "Salvar IP" para conectar com 1 clique depois.
              </p>
            ) : (
              <div className="space-y-2">
                {savedServers.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {srv.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] font-mono truncate">
                        {srv.address}
                        {srv.mcVersion ? ` · MC ${srv.mcVersion}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!activeInstance}
                        onClick={() =>
                          activeInstance &&
                          onLaunchWithMultiplayer(activeInstance, {
                            serverAddress: srv.address,
                            disableSkinInjector: disableSkinForMultiplayer,
                          })
                        }
                        className="px-3 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteServer(srv.id)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-red-400 rounded-md hover:bg-red-500/10 transition-colors"
                        title="Remover endereço"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: How to host & fix common multiplayer errors */}
        <section className="lg:col-span-6 bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Por que não conecta com amigo e como resolver
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Checklist rápido para nunca mais dar erro de conexão
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--accent-border)] space-y-2">
              <div className="font-semibold text-[var(--accent)]">
                Comando dentro do Minecraft para jogar LAN Offline (todas as versões)
              </div>
              <p className="text-[var(--text-secondary)]">
                Dentro do seu mundo (aperte <span className="font-mono text-[var(--text-primary)]">T</span> para abrir o chat), digite o comando abaixo para abrir o LAN sem precisar de conta Microsoft:
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)]">
                <code className="font-mono text-[var(--accent)] text-xs">
                  /publish true survival 25565
                </code>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText('/publish true survival 25565');
                      setCopiedPublishCmd(true);
                      setTimeout(() => setCopiedPublishCmd(false), 2000);
                    } catch {}
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold rounded border border-[var(--border-hairline)] whitespace-nowrap"
                >
                  {copiedPublishCmd ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copiar comando
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Em versões antigas (1.3 até 1.19.2), use apenas <span className="font-mono text-[var(--text-primary)]">/publish</span> ou <span className="font-mono text-[var(--text-primary)]">ESC → Abrir para LAN</span>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                1. "Failed to verify username" / "Sessão inválida"
              </div>
              <p className="text-[var(--text-muted)]">
                O servidor do seu amigo exige conta original (<span className="font-mono text-[var(--text-primary)]">online-mode=true</span>). Se vocês usam Modo Offline, o dono precisa ativar a opção <strong className="text-[var(--text-primary)]">Pirata</strong> no painel do servidor (ex: Aternos → Opções → Pirata) ou hospedar pelo mundo local usando <strong className="text-[var(--text-primary)]">e4mc / Abrir para LAN</strong>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                2. "Connection timed out: getsockopt" / "Não encontra LAN"
              </div>
              <p className="text-[var(--text-muted)]">
                Se vocês não estão na mesma casa, clicar apenas em "Abrir para LAN" não funciona sem <strong className="text-[var(--text-primary)]">e4mc</strong> ou <strong className="text-[var(--text-primary)]">Radmin VPN</strong>. Também verifique se o Firewall do Windows não bloqueou o Java quando o jogo abriu pela primeira vez.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleCopyFirewallCommand}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-input)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold rounded-lg border border-[var(--border-hairline)] transition-colors whitespace-nowrap"
                >
                  {copiedFirewallCmd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Comando copiado! Cole no PowerShell Admin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar comando para liberar Firewall do Java
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                3. "Incompatible versions" / "Mod list mismatch"
              </div>
              <p className="text-[var(--text-muted)]">
                Os dois precisam jogar na <strong className="text-[var(--text-primary)]">mesma versão do Minecraft</strong> (ex: ambos em {activeInstance?.mcVersion || '1.21.4'}). Se o servidor tiver mods de conteúdo (Create, Waystones, etc.), os dois precisam ter os mesmos mods. Mods só visuais (Sodium, Iris, Shaders, Resource Packs, e4mc no cliente) não atrapalham.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1">
              <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                4. Resumo para jogar em 1 minuto (sem pagar nada)
              </div>
              <p className="text-[var(--text-muted)]">
                No PC de quem vai criar o mundo: instale o <strong className="text-[var(--text-primary)]">e4mc</strong> nesta aba → abra o jogo → entre no mapa → <strong className="text-[var(--text-primary)]">ESC → Abrir para LAN</strong> → copie o link <span className="font-mono text-[var(--text-primary)]">*.e4mc.link</span> do chat e mande para seu amigo colar aqui em <strong className="text-[var(--text-primary)]">Entrar no mundo do amigo</strong>.
              </p>
            </div>
          </div>
        </section>
      </div>
        </>
      )}
    </div>
  );
};
