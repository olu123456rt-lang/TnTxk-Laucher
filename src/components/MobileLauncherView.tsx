import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Gauge,
  Globe,
  Home,
  Info,
  Monitor,
  Package,
  Plus,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { Account, FriendServerEntry, GameInstance } from '../types/launcher';
import { TnTxkLogo } from './TnTxkLogo';
import { InstanceIcon } from './InstanceIcon';
import { GlobalServersExplorer } from './GlobalServersExplorer';
import { CURRENT_APP_VERSION } from '../version';
import { exportInstanceAsMrpack, importInstanceFromMrpackFile } from '../utils/instanceShare';
import {
  MOBILE_ENGINES,
  MOBILE_GPU_PROFILES,
  MOBILE_MC_VERSIONS,
  MOBILE_PERF_PROFILES,
  MOBILE_RAM_OPTIONS,
  MobileEngineId,
  MobileGpuId,
  MobilePerfProfileId,
  buildMobileJvmArgs,
  downloadMobileTurboMrpack,
  getMobileEngineById,
  getMobileGpuById,
  getMobileProfileById,
  getRecommendedMobileRamMb,
} from '../utils/mobileOptimizer';

type MobileTab = 'inicio' | 'instancias' | 'turbo' | 'motores' | 'servidores';

interface MobileLauncherViewProps {
  instances: GameInstance[];
  activeInstance: GameInstance | null;
  activeAccount: Account;
  savedServers: FriendServerEntry[];
  pwaInstallable: boolean;
  pwaInstalled: boolean;
  isIOSDevice: boolean;
  onTriggerPwaInstall: () => void;
  onOpenIOSGuide: () => void;
  onSelectInstance: (id: string) => void;
  onAddInstance: (inst: GameInstance) => void;
  onOpenCreateInstance: () => void;
  onOpenAccountModal: () => void;
  onSaveServer: (srv: FriendServerEntry) => void;
  onSwitchToDesktop: () => void;
  onOpenDownloadSite: () => void;
}

const CHRISTMAS_BG = '/src/assets/images/christmas_hero_bg_1798368075764.jpg';

const NAV_TABS: { id: MobileTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'instancias', label: 'Instâncias', icon: Archive },
  { id: 'turbo', label: 'Turbo FPS', icon: Zap },
  { id: 'motores', label: 'Motores', icon: Smartphone },
  { id: 'servidores', label: 'Servidores', icon: Globe },
];

function extractBase64FromDataUrl(dataUrl?: string): string {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  const idx = dataUrl.indexOf('base64,');
  return idx >= 0 ? dataUrl.slice(idx + 7) : '';
}

export const MobileLauncherView: React.FC<MobileLauncherViewProps> = ({
  instances,
  activeInstance,
  activeAccount,
  savedServers,
  pwaInstallable,
  pwaInstalled,
  isIOSDevice,
  onTriggerPwaInstall,
  onOpenIOSGuide,
  onSelectInstance,
  onAddInstance,
  onOpenCreateInstance,
  onOpenAccountModal,
  onSaveServer,
  onSwitchToDesktop,
  onOpenDownloadSite,
}) => {
  const [tab, setTab] = useState<MobileTab>('inicio');
  const [selectedProfile, setSelectedProfile] = useState<MobilePerfProfileId>('ultra_leve');
  const [selectedEngine, setSelectedEngine] = useState<MobileEngineId>('mojolauncher');
  const [selectedGpu, setSelectedGpu] = useState<MobileGpuId>('adreno');
  const [deviceRamGb, setDeviceRamGb] = useState<number>(4);
  const [mcVersion, setMcVersion] = useState<string>(() => {
    const v = activeInstance?.mcVersion || '1.21.4';
    return (MOBILE_MC_VERSIONS as readonly string[]).includes(v) ? v : '1.21.4';
  });
  const [includeInstanceMods, setIncludeInstanceMods] = useState<boolean>(true);
  const [resolutionScale, setResolutionScale] = useState<60 | 75 | 100>(60);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedJvm, setCopiedJvm] = useState(false);
  const [downloadedGuide, setDownloadedGuide] = useState<{
    fileName: string;
    resolvedFiles: number;
  } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const profile = useMemo(() => getMobileProfileById(selectedProfile), [selectedProfile]);
  const engine = useMemo(() => getMobileEngineById(selectedEngine), [selectedEngine]);
  const gpu = useMemo(() => getMobileGpuById(selectedGpu), [selectedGpu]);
  const allocatedRamMb = useMemo(() => getRecommendedMobileRamMb(deviceRamGb), [deviceRamGb]);
  const jvmArgs = useMemo(
    () => buildMobileJvmArgs(deviceRamGb, selectedProfile),
    [deviceRamGb, selectedProfile]
  );

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  const handleSelectProfile = (id: MobilePerfProfileId) => {
    setSelectedProfile(id);
    const p = getMobileProfileById(id);
    setResolutionScale(p.resolutionScale);
  };

  const handleCopyJvm = async () => {
    try {
      await navigator.clipboard.writeText(jvmArgs);
      setCopiedJvm(true);
      window.setTimeout(() => setCopiedJvm(false), 2000);
      showNotice('ok', 'Flags JVM copiadas! Cole nas configurações do MojoLauncher, Zalith ou PojavLauncher.');
    } catch {
      showNotice('err', 'Não foi possível copiar automaticamente. Selecione e copie o texto abaixo.');
    }
  };

  const handleGenerateTurboMrpack = async (sourceInstance?: GameInstance | null) => {
    if (busy) return;
    setBusy(true);
    try {
      const target = sourceInstance ?? activeInstance;
      const customMods =
        includeInstanceMods && target && target.mods.length > 0
          ? target.mods
              .filter((m) => m.enabled && m.slug)
              .map((m) => ({
                slug: m.slug,
                kind: m.kind || 'mod',
                name: m.name,
                enabled: true,
              }))
          : [];

      const res = await downloadMobileTurboMrpack({
        instanceName: target?.name || 'Survival Mobile',
        mcVersion: sourceInstance?.mcVersion || mcVersion,
        loader: 'fabric',
        perfProfile: selectedProfile,
        targetEngine: selectedEngine,
        gpuType: selectedGpu,
        deviceRamGb,
        resolutionScale,
        mods: customMods,
        includeOptimizationStack: true,
        skinBase64: extractBase64FromDataUrl(activeAccount.customSkinDataUrl),
      });

      setDownloadedGuide({
        fileName: res.fileName,
        resolvedFiles: res.resolvedFiles,
      });
      showNotice(
        'ok',
        `Pacote ${res.fileName} baixado (${res.resolvedFiles} mod(s) reais). Siga o passo a passo na tela para abrir no ${engine.name}!`
      );
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error ? err.message : 'Falha ao gerar o pacote .mrpack otimizado.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportSingleInstance = async (inst: GameInstance) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await exportInstanceAsMrpack(inst);
      showNotice(
        'ok',
        `Instância "${inst.name}" exportada (${res.fileName}) com ${res.resolvedDownloadsCount} arquivo(s) Modrinth.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Erro ao exportar instância.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportMrpack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    try {
      const res = await importInstanceFromMrpackFile(file);
      onAddInstance(res.instance);
      onSelectInstance(res.instance.id);
      showNotice('ok', `Instância "${res.instance.name}" importada com sucesso!`);
      setTab('instancias');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Arquivo .mrpack inválido.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateQuickMobileInstance = () => {
    const now = Date.now();
    const inst: GameInstance = {
      id: `mob-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Mobile ${profile.shortName} ${mcVersion}`,
      mcVersion,
      loader: 'fabric',
      loaderVersion: mcVersion.startsWith('1.21') ? '0.16.10' : '0.16.9',
      iconId: 'grass',
      ramMb: allocatedRamMb,
      jvmArgs,
      mods: profile.mods.map((m, idx) => ({
        id: `mob-m-${now}-${idx}`,
        name: m.label,
        fileName: `${m.slug}.jar`,
        version: mcVersion,
        author: 'Modrinth',
        enabled: true,
        source: 'catalog',
        sizeKb: 0,
        description: m.note,
        kind: m.kind || 'mod',
        slug: m.slug,
      })),
      playTimeMinutes: 0,
      createdAt: now,
    };
    onAddInstance(inst);
    onSelectInstance(inst.id);
    showNotice('ok', `Instância "${inst.name}" criada pronta para celular!`);
  };

  return (
    <div
      className="dark tntxk-launcher-3d relative min-h-screen w-full text-slate-100 overflow-x-hidden pb-24"
      data-accent="red"
    >
      {/* Background festive winter scene */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <img
          src={CHRISTMAS_BG}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-28 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060b0a]/85 via-[#070f0d]/92 to-[#050908]" />
      </div>

      {/* Hidden .mrpack file input */}
      <input
        ref={importInputRef}
        type="file"
        accept=".mrpack,.zip"
        onChange={handleImportMrpack}
        className="hidden"
      />

      {/* Sticky Mobile Top Bar */}
      <header className="sticky top-0 z-30 border-b border-amber-200/15 bg-[#07100e]/92 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 h-15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TnTxkLogo size={32} roundedClass="rounded-xl" />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white leading-none truncate">
                TnTxk Celular
              </div>
              <div className="text-[10px] font-mono text-[#f0c980] leading-tight mt-0.5 truncate">
                v{CURRENT_APP_VERSION} · Turbo FPS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-white cursor-pointer"
              title="Trocar conta"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="max-w-[78px] truncate">{activeAccount.username}</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToDesktop}
              className="p-2 rounded-xl bg-white/[0.05] border border-white/[0.09] text-slate-300 hover:text-white cursor-pointer"
              title="Abrir versão PC"
              aria-label="Abrir versão PC"
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Mobile Content */}
      <main className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        {notice && (
          <div
            className={`p-3.5 rounded-2xl border text-xs leading-relaxed flex items-start gap-2.5 ${
              notice.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-400/35 text-emerald-100'
                : 'bg-rose-950/60 border-rose-400/35 text-rose-100'
            }`}
          >
            {notice.type === 'ok' ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* TAB: INÍCIO */}
        {tab === 'inicio' && (
          <div className="space-y-4">
            {/* Hero Active Instance Card */}
            <section className="tntxk-3d-card rounded-3xl p-5 bg-[#0c1614]/90 border border-amber-200/20 shadow-[0_20px_48px_-18px_rgba(0,0,0,0.85)] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <InstanceIcon
                    iconId={activeInstance?.iconId || 'tnt'}
                    customUrl={activeInstance?.customIconDataUrl}
                    size={52}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[#f0c980] flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Pronto para Android</span>
                    </div>
                    <h1 className="font-display text-xl font-bold text-white truncate">
                      {activeInstance?.name || 'Minecraft Mobile'}
                    </h1>
                    <p className="text-xs text-slate-300/80 truncate">
                      MC {mcVersion} · Fabric · {profile.shortName} · {engine.name}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-mono font-semibold text-emerald-300 shrink-0">
                  {profile.fpsGoal}
                </span>
              </div>

              {/* Main CTA */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerateTurboMrpack(activeInstance)}
                className="tntxk-btn-3d-emerald w-full py-4 rounded-2xl text-white font-display font-bold text-base flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                <Package className="w-5 h-5" />
                <span>
                  {busy
                    ? 'Gerando pacote FPS...'
                    : `Baixar .mrpack p/ ${engine.shortName}`}
                </span>
              </button>

              {/* Inline warning so user never taps .mrpack directly in Downloads */}
              <div className="p-3 rounded-2xl bg-amber-950/35 border border-amber-300/25 text-xs text-amber-100/95 leading-relaxed space-y-2">
                <div className="font-bold text-[#f0c980]">
                  Importante: o .mrpack não abre clicando em Downloads
                </div>
                <div className="text-[11px] text-slate-200">
                  1. Instale o <strong className="text-white">{engine.name}</strong> (APK oficial, 1 única vez).<br />
                  2. Abra o <strong className="text-white">{engine.name}</strong> → toque em <strong className="text-white">Importar Modpack</strong> → escolha o arquivo baixado.
                </div>
                <a
                  href={engine.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#dc2626]/90 hover:bg-[#dc2626] text-white text-[11px] font-bold"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Baixar {engine.name} (APK oficial)</span>
                </a>
              </div>

              {/* Secondary quick actions */}
              <div className="grid grid-cols-2 gap-2.5">
                {!pwaInstalled && pwaInstallable ? (
                  <button
                    type="button"
                    onClick={onTriggerPwaInstall}
                    className="tntxk-btn-3d py-2.5 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Instalar App</span>
                  </button>
                ) : isIOSDevice && !pwaInstalled ? (
                  <button
                    type="button"
                    onClick={onOpenIOSGuide}
                    className="tntxk-btn-3d py-2.5 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Adicionar no iPhone</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('turbo')}
                    className="tntxk-btn-3d py-2.5 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Ajustar FPS</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTab('motores')}
                  className="tntxk-btn-3d-pine py-2.5 px-3 rounded-xl text-amber-50 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Abrir {engine.shortName}</span>
                </button>
              </div>
            </section>

            {/* Quick FPS Profile Picker */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                  <Gauge className="w-4 h-4 text-[#f0c980]" />
                  <span>Modo de Desempenho</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('turbo')}
                  className="text-xs text-[#f0c980] font-medium cursor-pointer"
                >
                  Personalizar →
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {MOBILE_PERF_PROFILES.map((p) => {
                  const active = selectedProfile === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProfile(p.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-950/70 border-emerald-400/50 shadow-[0_10px_24px_-12px_rgba(16,185,129,0.55)]'
                          : 'bg-[#0b1311]/90 border-white/[0.08] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className={`text-xs font-bold ${active ? 'text-emerald-300' : 'text-white'}`}>
                        {p.shortName}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{p.ramRange}</div>
                      <div className="text-[10px] font-mono text-[#f0c980] mt-1">{p.renderDistance} chunks</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Quick Engine Status */}
            <section className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Como o TnTxk roda no celular</span>
                  </div>
                  <p className="text-xs text-slate-300/80 leading-relaxed">
                    O Android precisa de um motor nativo Java (como <strong className="text-white">MojoLauncher</strong>, <strong className="text-white">Zalith 2</strong> ou <strong className="text-white">PojavLauncher</strong>) para executar o Minecraft Java. O TnTxk Celular prepara tudo pronto: mods de FPS, <span className="font-mono text-amber-200">options.txt</span>, <span className="font-mono text-amber-200">sodium-options.json</span>, flags JVM e sua skin em um único arquivo <span className="font-mono text-emerald-300">.mrpack</span>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {MOBILE_ENGINES.map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => setSelectedEngine(eng.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      selectedEngine === eng.id
                        ? 'bg-[#dc2626]/25 border-[#dc2626]/60 text-white'
                        : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                    }`}
                  >
                    {eng.name}
                  </button>
                ))}
              </div>
            </section>

            {/* Quick Shortcuts */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenDownloadSite}
                className="p-3.5 rounded-2xl bg-[#0b1311]/90 border border-white/[0.08] flex items-center gap-2.5 text-left cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#f0c980] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Site Oficial</div>
                  <div className="text-[10px] text-slate-400">Novidades e PC</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('servidores')}
                className="p-3.5 rounded-2xl bg-[#0b1311]/90 border border-white/[0.08] flex items-center gap-2.5 text-left cursor-pointer"
              >
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">1.502 Servidores</div>
                  <div className="text-[10px] text-slate-400">Filtro PC + Celular</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* TAB: INSTÂNCIAS */}
        {tab === 'instancias' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-xl font-bold text-white">Suas Instâncias</h1>
                <p className="text-xs text-slate-400">Sincronizadas com o TnTxk Novo e Clássico</p>
              </div>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                disabled={busy}
                className="tntxk-btn-3d-pine px-3 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCreateQuickMobileInstance}
                className="tntxk-btn-3d-emerald py-2.5 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Criar Turbo {profile.shortName}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreateInstance}
                className="tntxk-btn-3d py-2.5 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Personalizada</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {instances.map((inst) => {
                const isActive = activeInstance?.id === inst.id;
                return (
                  <div
                    key={inst.id}
                    className={`rounded-2xl p-4 border transition-all space-y-3 ${
                      isActive
                        ? 'bg-[#0e1b17] border-emerald-400/45'
                        : 'bg-[#0b1311]/90 border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <InstanceIcon
                        iconId={inst.iconId}
                        customUrl={inst.customIconDataUrl}
                        size={42}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-sm text-white truncate">
                          {inst.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">
                          {inst.mcVersion} · {inst.loader} · {inst.mods.length} mod(s)
                        </div>
                      </div>
                      {isActive && (
                        <span className="text-[10px] font-mono text-emerald-300 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/25">
                          Ativa
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectInstance(inst.id)}
                          className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-white cursor-pointer"
                        >
                          Selecionar
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleGenerateTurboMrpack(inst)}
                        className="tntxk-btn-3d-emerald px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Zap className="w-3 h-3" />
                        <span>Pack Mobile FPS</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleExportSingleInstance(inst)}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Exportar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: TURBO FPS */}
        {tab === 'turbo' && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#f0c980]" />
                <span>Motor Turbo FPS</span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Monta seu pacote .mrpack já ajustado para zero travamento no Android
              </p>
            </div>

            {/* MC Version */}
            <div className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-2.5">
              <div className="text-xs font-bold text-white">Versão do Minecraft</div>
              <div className="flex flex-wrap gap-1.5">
                {MOBILE_MC_VERSIONS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMcVersion(v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                      mcVersion === v
                        ? 'bg-[#dc2626] border-amber-200/40 text-white'
                        : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Perf Profile */}
            <div className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-2.5">
              <div className="text-xs font-bold text-white">Perfil de FPS</div>
              <div className="space-y-2">
                {MOBILE_PERF_PROFILES.map((p) => {
                  const active = selectedProfile === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProfile(p.id)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-950/60 border-emerald-400/50'
                          : 'bg-white/[0.02] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{p.name}</span>
                        <span className="text-[10px] font-mono text-[#f0c980]">{p.fpsGoal}</span>
                      </div>
                      <p className="text-xs text-slate-300/80 mt-1">{p.description}</p>
                      <div className="text-[11px] font-mono text-slate-400 mt-1.5">
                        {p.renderDistance} chunks · Sim {p.simulationDistance} · {p.mods.length} mods de otimização
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* GPU + RAM */}
            <div className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-3">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#f0c980]" />
                <span>Hardware do Celular</span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-400">Placa de vídeo (GPU)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MOBILE_GPU_PROFILES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGpu(g.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                        selectedGpu === g.id
                          ? 'bg-amber-500/15 border-amber-300/45 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{g.name}</div>
                      <div className="text-[10px] text-slate-400">{g.recommendedRenderer}</div>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-emerald-300/90 leading-relaxed pt-1">
                  {gpu.tip}
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Memória RAM do celular</span>
                  <span className="font-mono text-[#f0c980]">
                    Alocar {allocatedRamMb} MB no Java
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MOBILE_RAM_OPTIONS.map((gb) => (
                    <button
                      key={gb}
                      type="button"
                      onClick={() => setDeviceRamGb(gb)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                        deviceRamGb === gb
                          ? 'bg-emerald-600 border-emerald-300/40 text-white'
                          : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                      }`}
                    >
                      {gb} GB
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] text-slate-400">Escala de resolução recomendada</div>
                <div className="grid grid-cols-3 gap-2">
                  {([60, 75, 100] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => setResolutionScale(scale)}
                      className={`py-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                        resolutionScale === scale
                          ? 'bg-white/[0.12] border-amber-200/45 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                      }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>

              {activeInstance && activeInstance.mods.length > 0 && (
                <label className="flex items-center gap-2 pt-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInstanceMods}
                    onChange={(e) => setIncludeInstanceMods(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>
                    Incluir mods ativos de <strong>{activeInstance.name}</strong>
                  </span>
                </label>
              )}
            </div>

            {/* JVM Flags Copy Card */}
            <div className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">Flags JVM Anti-Travamento</div>
                <button
                  type="button"
                  onClick={() => void handleCopyJvm()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                >
                  {copiedJvm ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedJvm ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <textarea
                readOnly
                value={jvmArgs}
                rows={3}
                aria-label="Flags JVM otimizadas"
                className="w-full rounded-xl bg-[#050908] border border-white/[0.08] p-2.5 text-[11px] font-mono text-emerald-200 resize-none"
              />
            </div>

            {/* Bundled Mods Preview */}
            <div className="rounded-2xl p-4 bg-[#0b1311]/90 border border-white/[0.09] space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Package className="w-4 h-4 text-emerald-400" />
                <span>Mods reais incluídos ({profile.mods.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {profile.mods.map((m) => (
                  <div
                    key={m.slug}
                    className="px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-white truncate">{m.label}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">{m.note}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Download Action */}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerateTurboMrpack(activeInstance)}
              className="tntxk-btn-3d-emerald w-full py-4 rounded-2xl text-white font-display font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>
                {busy
                  ? 'Resolvendo mods e gerando...'
                  : `Baixar .mrpack (${profile.shortName} · MC ${mcVersion})`}
              </span>
            </button>
          </div>
        )}

        {/* TAB: MOTORES ANDROID */}
        {tab === 'motores' && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-xl font-bold text-white">TnTxk APK & Motores Android</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Gere o seu próprio APK do TnTxk (base MojoLauncher) ou instale um motor pronto oficial
              </p>
            </div>

            {/* Real Standalone APK Build Kit (GitHub Actions + MojoLauncher) */}
            <article className="rounded-2xl p-4 bg-[#140e10]/95 border border-[#dc2626]/45 space-y-3">
              <div className="text-[10px] font-mono text-[#f0c980]">
                Fica na aba de apps do celular · Igual ao MojoLauncher
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                TnTxk-Launcher.apk (Baixa e abre tudo sozinho)
              </h2>
              <p className="text-xs text-slate-300/90 leading-relaxed">
                O <strong className="text-white">TnTxk-Launcher-Android.apk</strong> fica instalado na <strong className="text-white">aba de aplicativos do seu celular</strong> com o ícone TNT do TnTxk. Quando você cria uma instância e aperta Jogar, ele <strong className="text-emerald-300">baixa Java, Minecraft, bibliotecas, Fabric/Forge e mods sozinho</strong> e abre o jogo direto dentro dele — exatamente igual ao MojoLauncher!
              </p>
              <ol className="text-xs text-slate-200 space-y-1 list-decimal list-inside">
                <li>Envie a <strong>v2.3.28</strong> para o seu GitHub → aba <strong>Actions</strong></li>
                <li>Clique em <strong>Build TnTxk Android APK (Base MojoLauncher)</strong> → <strong>Run workflow</strong></li>
                <li>Espere ficar verde, baixe <strong>TnTxk-Launcher-Android.apk</strong> em Artifacts e instale no celular</li>
              </ol>
              <a
                href={`/api/mobile/apk-kit?ramGb=${deviceRamGb}&gpu=${selectedGpu}`}
                className="tntxk-btn-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Kit APK (.zip)</span>
              </a>
            </article>

            <div className="space-y-3">
              {MOBILE_ENGINES.map((eng) => {
                const selected = selectedEngine === eng.id;
                return (
                  <article
                    key={eng.id}
                    className={`rounded-2xl p-4 border space-y-3 ${
                      selected
                        ? 'bg-[#0e1b17] border-emerald-400/45'
                        : 'bg-[#0b1311]/90 border-white/[0.09]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono text-[#f0c980]">{eng.badge}</div>
                        <h2 className="font-display text-lg font-bold text-white">{eng.name}</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedEngine(eng.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          selected
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                            : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
                        }`}
                      >
                        {selected ? 'Padrão' : 'Usar este'}
                      </button>
                    </div>

                    <p className="text-xs text-slate-300/85 leading-relaxed">{eng.description}</p>

                    <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                      {eng.importSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={eng.releaseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tntxk-btn-3d-emerald inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Baixar APK oficial</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEngine(eng.id);
                          setTab('turbo');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-white cursor-pointer"
                      >
                        Gerar .mrpack para {eng.shortName}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: SERVIDORES */}
        {tab === 'servidores' && (
          <div className="space-y-3">
            <div>
              <h1 className="font-display text-xl font-bold text-white">Servidores PC + Celular</h1>
              <p className="text-xs text-slate-400">
                Copie o IP e conecte direto pelo MojoLauncher, Zalith 2 ou PojavLauncher
              </p>
            </div>
            <div className="rounded-2xl bg-[#0a1210]/95 border border-white/[0.08] p-3">
              <GlobalServersExplorer
                activeInstance={activeInstance}
                savedServers={savedServers}
                disableSkinForMultiplayer={false}
                onSaveServer={onSaveServer}
                onLaunchServer={() => setTab('inicio')}
              />
            </div>
          </div>
        )}
      </main>

      {/* Fixed Touch-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="Navegação do TnTxk Celular"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-amber-200/15 bg-[#060d0b]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-5 h-16 px-1">
          {NAV_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 transition-all cursor-pointer ${
                  active ? 'text-[#f0c980] bg-white/[0.06]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      {/* Post-download clear guide modal */}
      {downloadedGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0b1512] border border-amber-200/30 shadow-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-emerald-400">
                  Download concluído · {downloadedGuide.resolvedFiles} mod(s) reais
                </div>
                <h2 className="font-display text-lg font-bold text-white leading-snug mt-0.5">
                  Como abrir o Minecraft agora
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDownloadedGuide(null)}
                aria-label="Fechar guia"
                className="p-1.5 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-950/45 border border-amber-300/35 text-xs text-amber-100 leading-relaxed">
              <strong className="text-[#f0c980]">NÃO clique no arquivo em Downloads do celular.</strong> O Android não abre arquivos <span className="font-mono">.mrpack</span> sozinho — você precisa importar dentro do <strong>{engine.name}</strong>.
            </div>

            <div className="text-[11px] font-mono text-slate-300 bg-[#050908] border border-white/[0.08] rounded-xl px-3 py-2 break-all">
              {downloadedGuide.fileName}
            </div>

            <ol className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#dc2626] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div className="space-y-1.5 flex-1">
                  <div>
                    Se ainda não tem o <strong>{engine.name}</strong>, baixe e instale o APK oficial:
                  </div>
                  <a
                    href={engine.releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tntxk-btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Baixar {engine.name} (APK)</span>
                  </a>
                </div>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  Abra o app <strong>{engine.name}</strong> → toque em <strong>Criar perfil / Importar Modpack</strong> → selecione o arquivo <span className="font-mono text-emerald-300">{downloadedGuide.fileName}</span>.
                </div>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-amber-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div className="space-y-1.5 flex-1">
                  <div>
                    Use <strong>{allocatedRamMb} MB</strong> de RAM, renderizador <strong>{gpu.recommendedRenderer}</strong> e cole as flags JVM:
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyJvm()}
                    className="tntxk-btn-3d-pine inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedJvm ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJvm ? 'Flags JVM copiadas!' : 'Copiar flags JVM'}</span>
                  </button>
                </div>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setDownloadedGuide(null)}
              className="w-full py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-white text-xs font-bold cursor-pointer"
            >
              Entendi, fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
