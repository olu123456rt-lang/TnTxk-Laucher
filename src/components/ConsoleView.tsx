import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Play,
  RefreshCw,
  Smartphone,
  Square,
  Terminal,
  Trash2,
} from 'lucide-react';
import { getRequiredJavaVersion, LOADER_INFO } from '../data/launcherCatalog';
import { Account, GameInstance } from '../types/launcher';
import {
  generateAndroidMobileExecutorBridge,
  generateAndroidMobileInstanceScript,
  getMobileExecutorSetupCommand,
  MobilePerfProfile,
} from '../utils/mobileExecutorGenerator';
import {
  generateSelfContainedBatchLauncher,
  generateWindowsExecutorBridgeScript,
  generateWindowsPowerShellScript,
} from '../utils/powershellGenerator';

export interface MobileDeviceSpecs {
  totalRamMb: number;
  availRamMb: number;
  recommendedRamMb: number;
  cpuCores: number;
  javaVersion: number;
  hasTermuxX11: boolean;
  detectedAndroidLaunchers: Array<{ id: string; label: string; mcDir: string }>;
}

export interface MobilePrepareState {
  status: 'idle' | 'preparing' | 'ready' | 'error';
  progressPct: number;
  stageText: string;
  preparedVersions: string[];
  exportingMrpack?: boolean;
  lastSummary?: {
    mcVersion: string;
    loaderLabel: string;
    clientSizeMb: number;
    librariesCount: number;
    assetsCount: number;
    modsCount: number;
  };
}

export interface ConsoleSession {
  jobId: string | null;
  instanceName: string;
  mcVersion: string;
  loaderLabel: string;
  status: 'idle' | 'waiting_executor' | 'launching' | 'running' | 'exited' | 'error';
  exitCode: number | null;
  logs: string[];
  waitingForExecutor: boolean;
  lightweightMode: boolean;
}

interface ConsoleViewProps {
  activeInstance: GameInstance | null;
  account: Account;
  devicePlatform: 'pc' | 'mobile';
  isWindowsHost: boolean;
  localExecutorConnected: boolean;
  mobileExecutorConnected: boolean;
  mobileSpecs: MobileDeviceSpecs | null;
  mobilePerfProfile: MobilePerfProfile;
  mobilePrepareState: MobilePrepareState;
  executorSupportsEmbeddedLogs: boolean;
  session: ConsoleSession;
  onStartLaunch: (instance: GameInstance, lightweightMode: boolean) => void;
  onStopLaunch: () => void;
  onClearLogs: () => void;
  onCheckExecutor: () => Promise<boolean>;
  onCheckMobileExecutor: () => Promise<boolean>;
  onPrepareMobile: (instance: GameInstance) => void;
  onExportMobileMrpack: (instance: GameInstance) => void;
  onToggleLightweight: (val: boolean) => void;
  onChangeMobilePerfProfile: (profile: MobilePerfProfile) => void;
}

export const ConsoleView: React.FC<ConsoleViewProps> = ({
  activeInstance,
  account,
  devicePlatform,
  isWindowsHost,
  localExecutorConnected,
  mobileExecutorConnected,
  mobileSpecs,
  mobilePerfProfile,
  mobilePrepareState,
  executorSupportsEmbeddedLogs,
  session,
  onStartLaunch,
  onStopLaunch,
  onClearLogs,
  onCheckExecutor,
  onCheckMobileExecutor,
  onPrepareMobile,
  onExportMobileMrpack,
  onToggleLightweight,
  onChangeMobilePerfProfile,
}) => {
  const [subTab, setSubTab] = useState<'terminal' | 'code'>('terminal');
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMsCode, setCopiedMsCode] = useState(false);
  const [copiedExecCmd, setCopiedExecCmd] = useState(false);
  const [showMobileCmdPreview, setShowMobileCmdPreview] = useState(false);
  const [showAdvancedTermux, setShowAdvancedTermux] = useState(false);
  const logsEndRef = useRef<HTMLDivElement | null>(null);

  const copyTextSafe = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through to textarea copy
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const isMobileMode = devicePlatform === 'mobile';

  useEffect(() => {
    if (subTab === 'terminal') {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [session.logs.length, subTab]);

  const ps1Script = useMemo(() => {
    if (!activeInstance || isMobileMode) return '';
    return generateWindowsPowerShellScript(activeInstance, account, {
      autoDownloadJava: true,
      reuseMinecraftDir: true,
      lightweightMode: session.lightweightMode,
    });
  }, [activeInstance, account, session.lightweightMode, isMobileMode]);

  const mobileShellScript = useMemo(() => {
    if (!activeInstance || !isMobileMode) return '';
    return generateAndroidMobileInstanceScript(activeInstance, account, {
      perfProfile: mobilePerfProfile,
    });
  }, [activeInstance, account, mobilePerfProfile, isMobileMode]);

  const activeEngineCode = isMobileMode ? mobileShellScript : ps1Script;

  const msDeviceAuth = useMemo(() => {
    let url = '';
    let code = '';
    for (const line of session.logs) {
      const linkMatch = line.match(/Entre no link:\s*(https?:\/\/\S+)/i);
      if (linkMatch) url = linkMatch[1];
      const codeMatch = line.match(/Digite o codigo:\s*([A-Z0-9-]+)/i);
      if (codeMatch) code = codeMatch[1];
    }
    return url && code ? { url, code } : null;
  }, [session.logs]);

  const downloadFile = (content: string, fileName: string) => {
    const isBatch = fileName.toLowerCase().endsWith('.bat');
    const isShell = fileName.toLowerCase().endsWith('.sh');
    const bom = isBatch || isShell ? '' : '\uFEFF';
    const normalized = isShell ? content.replace(/\r\n/g, '\n') : content;
    const blob = new Blob([bom + normalized], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleDownloadExecutor = () => {
    if (isMobileMode) {
      const shBridge = generateAndroidMobileExecutorBridge(window.location.origin);
      downloadFile(shBridge, 'TnTxk-Mobile-Executor.sh');
      onCheckMobileExecutor();
      return;
    }
    const psBridge = generateWindowsExecutorBridgeScript(window.location.origin);
    const batBridge = generateSelfContainedBatchLauncher(psBridge);
    downloadFile(batBridge, 'TnTxk-Executor.bat');
    onCheckExecutor();
  };

  const mobileSetupCmd = useMemo(
    () => (isMobileMode ? getMobileExecutorSetupCommand(window.location.origin) : ''),
    [isMobileMode]
  );

  const handleCopyTermuxCommand = async () => {
    const ok = await copyTextSafe(mobileSetupCmd);
    if (ok) {
      setCopiedExecCmd(true);
      setTimeout(() => setCopiedExecCmd(false), 2500);
    } else {
      setShowMobileCmdPreview(true);
    }
  };

  const handleCopyExecutorPowerShell = async () => {
    const psBridge = generateWindowsExecutorBridgeScript(window.location.origin);
    const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -Command "$f = Get-ChildItem \\"$env:USERPROFILE\\Downloads\\TnTxk-Executor*.bat\\" | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $f) { Write-Host 'Baixe o TnTxk-Executor.bat primeiro!' -ForegroundColor Red } else { Unblock-File -LiteralPath $f.FullName -ErrorAction SilentlyContinue; & cmd.exe /c \\"\`"$($f.FullName)\`\"\\" }"`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedExecCmd(true);
      setTimeout(() => setCopiedExecCmd(false), 2500);
    } catch {
      try {
        await navigator.clipboard.writeText(psBridge);
        setCopiedExecCmd(true);
        setTimeout(() => setCopiedExecCmd(false), 2500);
      } catch {}
    }
  };

  const handleDownloadInstanceRunner = () => {
    if (!activeInstance || !activeEngineCode) return;
    const safeSlug =
      activeInstance.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'instancia';
    if (isMobileMode) {
      downloadFile(activeEngineCode, `TnTxk-Mobile-${safeSlug}.sh`);
    } else {
      downloadFile(generateSelfContainedBatchLauncher(activeEngineCode), `TnTxk-${safeSlug}.bat`);
    }
  };

  const handleCopyLogs = async () => {
    if (await copyTextSafe(session.logs.join('\n'))) {
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 1800);
    }
  };

  const handleCopyCode = async () => {
    if (!activeEngineCode) return;
    if (await copyTextSafe(activeEngineCode)) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const getLineColor = (line: string) => {
    if (/(\[ERRO|Exception|Error|encerrado com codigo [^0])/i.test(line)) {
      return 'text-red-400';
    }
    if (/(\[Pronto\]|Abrindo janela do Minecraft|Autenticado como|encerrado normalmente|sincronizada)/i.test(line)) {
      return 'text-emerald-400';
    }
    if (/(\[Fabric|\[forge\]|\[neoforge\]|\[Microsoft\]|Digite o codigo|\[RAM Mobile\])/i.test(line)) {
      return 'text-amber-300';
    }
    if (/(\[TnTxk|\[Java\]|\[Mojang\]|\[Conte|\[Executor\]|\[Android Runtime\]|\[Otimiza)/i.test(line)) {
      return 'text-sky-300';
    }
    return 'text-slate-300';
  };

  const isRunning = session.status === 'running' || session.status === 'launching';
  const needsPcExecutorUpdate = !isMobileMode && !isWindowsHost && localExecutorConnected && !executorSupportsEmbeddedLogs;
  const needsPcExecutorInstall = !isMobileMode && !isWindowsHost && !localExecutorConnected;
  const needsMobileExecutorInstall = isMobileMode && !mobileExecutorConnected;

  return (
    <div className="tntxk-3d-enter space-y-5">
      {/* Top Control Header */}
      <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {isMobileMode ? (
              <Smartphone className="w-5 h-5 text-emerald-400" />
            ) : (
              <Terminal className="w-5 h-5 text-[var(--accent)]" />
            )}
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {isMobileMode
                ? 'Executor Mobile Android (Leve para Celular)'
                : 'Console Integrado (Sem Janela Preta)'}
            </h2>
            <span
              className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                session.status === 'running' || session.status === 'launching'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : session.status === 'error' || (session.exitCode !== null && session.exitCode !== 0)
                  ? 'bg-red-500/15 text-red-400 border-red-500/30'
                  : session.status === 'waiting_executor'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : isMobileMode && mobileExecutorConnected
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {session.status === 'running'
                ? 'Executando'
                : session.status === 'launching'
                ? 'Iniciando...'
                : session.status === 'waiting_executor'
                ? 'Aguardando Executor'
                : session.status === 'error' || (session.exitCode !== null && session.exitCode !== 0)
                ? `Encerrado (${session.exitCode ?? 1})`
                : session.status === 'exited'
                ? 'Finalizado'
                : isMobileMode && mobileExecutorConnected
                ? 'Celular Conectado'
                : 'Pronto'}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {session.instanceName ? (
              <>
                Instância atual: <span className="text-[var(--text-primary)] font-medium">{session.instanceName}</span> ·{' '}
                {session.mcVersion} ({session.loaderLabel})
              </>
            ) : activeInstance ? (
              <>
                Instância selecionada: <span className="text-[var(--text-primary)] font-medium">{activeInstance.name}</span> ·{' '}
                {activeInstance.mcVersion} ({LOADER_INFO[activeInstance.loader].label}) · Java{' '}
                {getRequiredJavaVersion(activeInstance.mcVersion)}
              </>
            ) : (
              'Selecione ou crie uma instância para iniciar o Minecraft aqui dentro.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[var(--bg-elevated)] p-1 rounded-xl border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setSubTab('terminal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                subTab === 'terminal'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Console ao Vivo
            </button>
            <button
              type="button"
              onClick={() => setSubTab('code')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                subTab === 'code'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              {isMobileMode ? 'Script Android (.sh)' : 'Código PowerShell'}
            </button>
          </div>

          {activeInstance && (
            <>
              {isRunning ? (
                <button
                  type="button"
                  onClick={onStopLaunch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Parar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartLaunch(activeInstance, session.lightweightMode)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-xl transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isMobileMode ? 'Abrir no Celular' : 'Abrir Minecraft'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Executor Hardware Specs & Tuning Card when connected */}
      {isMobileMode && mobileExecutorConnected && mobileSpecs && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
              <Smartphone className="w-4 h-4" />
              Executor Mobile Conectado (127.0.0.1:25596)
            </div>
            <p className="text-xs text-slate-300">
              Aparelho: {mobileSpecs.cpuCores} núcleos · RAM {mobileSpecs.availRamMb}MB livre / {mobileSpecs.totalRamMb}MB ·
              Limite seguro: <strong className="text-white">{mobileSpecs.recommendedRamMb}MB</strong>
              {mobileSpecs.detectedAndroidLaunchers.length > 0
                ? ` · Detectado: ${mobileSpecs.detectedAndroidLaunchers.map((r) => r.label).join(', ')}`
                : mobileSpecs.javaVersion
                ? ` · OpenJDK ${mobileSpecs.javaVersion}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(['ultra_leve', 'equilibrado'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeMobilePerfProfile(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  mobilePerfProfile === preset
                    ? 'bg-emerald-600 text-white border-transparent'
                    : 'bg-[#0B0E14] text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {preset === 'ultra_leve' ? 'Ultra Leve (4 chunks)' : 'Equilibrado (6 chunks)'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Real Mobile Minecraft Java Flow (Honest .mrpack + Zalith/PojavLauncher or Termux) */}
      {isMobileMode && !mobileExecutorConnected && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 space-y-3.5">
          {mobilePrepareState.status === 'preparing' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-emerald-200 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Preparando pacote real do Minecraft Java para o celular...
                </h3>
                <span className="text-xs font-mono font-bold text-emerald-300">
                  {mobilePrepareState.progressPct}%
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Baixando manifesto oficial da Mojang, loader, mods do Modrinth, otimização leve (4 chunks · 45 FPS) e sua skin...
              </p>
              <div className="h-2.5 w-full rounded-full bg-[#0B0E14] overflow-hidden border border-white/10">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, Math.min(100, mobilePrepareState.progressPct))}%` }}
                />
              </div>
              <div className="text-[11px] font-mono text-sky-300">
                {mobilePrepareState.stageText}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-emerald-200 flex items-center gap-2">
                    <Smartphone className="w-4 h-4" />
                    Como abrir o Minecraft Java de verdade no celular
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Um site/navegador no celular <strong className="text-white">não consegue rodar Java nem abrir o Minecraft sozinho</strong> — para jogar direto em um app no Android é obrigatório um app nativo (APK) com Java e OpenGL embutidos:
                  </p>
                  <ol className="text-xs text-slate-300 leading-relaxed space-y-1 list-decimal list-inside">
                    <li>
                      Baixe e instale uma vez o <strong className="text-white">MojoLauncher</strong> ou <strong className="text-white">Zalith Launcher 2</strong> (APKs oficiais abaixo).
                    </li>
                    <li>
                      Se quiser levar seus mods, modo leve e skin, toque em <strong className="text-emerald-300">Baixar Pacote (.mrpack)</strong>.
                    </li>
                    <li>
                      <strong className="text-amber-300">NÃO clique no .mrpack em Downloads:</strong> abra o MojoLauncher/Zalith 2 → toque em <strong className="text-white">Importar Modpack (.mrpack)</strong> → escolha o arquivo.
                    </li>
                  </ol>
                </div>

                {activeInstance && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportMobileMrpack(activeInstance)}
                      disabled={mobilePrepareState.exportingMrpack}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shadow"
                    >
                      <Download className="w-4 h-4" />
                      {mobilePrepareState.exportingMrpack ? 'Gerando .mrpack...' : 'Baixar Pacote (.mrpack)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrepareMobile(activeInstance)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-[#161D2A] hover:bg-[#1E2738] text-sky-300 text-xs font-semibold rounded-lg border border-sky-500/30 transition-colors whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Verificar Versão
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-[#0B0E14]/80 border border-white/10 rounded-lg p-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-300 mr-1">
                  Baixar app nativo Java no Android:
                </span>
                <a
                  href="https://github.com/MojoLauncher/MojoLauncher/releases/latest"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  MojoLauncher APK
                </a>
                <a
                  href="https://github.com/ZalithLauncher/ZalithLauncher2/releases/latest"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Zalith Launcher 2 APK
                </a>
                <a
                  href="https://github.com/PojavLauncherTeam"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#161D2A] hover:bg-[#1E2738] text-slate-200 text-xs font-semibold rounded-lg border border-white/15 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  PojavLauncher
                </a>
              </div>

              {mobilePrepareState.lastSummary && (
                <div className="bg-[#0B0E14]/80 border border-white/10 rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
                  <span>
                    Versão: <strong className="text-white">MC {mobilePrepareState.lastSummary.mcVersion}</strong> ({mobilePrepareState.lastSummary.loaderLabel})
                  </span>
                  <span>
                    Client Mojang: <strong className="text-emerald-300">{mobilePrepareState.lastSummary.clientSizeMb} MB</strong>
                  </span>
                  <span>
                    Libs/Assets: <strong className="text-white">{mobilePrepareState.lastSummary.librariesCount + mobilePrepareState.lastSummary.assetsCount}</strong>
                  </span>
                  <span>
                    Mods: <strong className="text-sky-300">{mobilePrepareState.lastSummary.modsCount}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Desempenho Mobile:</span>
              {(['ultra_leve', 'equilibrado'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeMobilePerfProfile(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    mobilePerfProfile === preset
                      ? 'bg-[var(--accent)] text-white border-transparent'
                      : 'bg-[#0B0E14] text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {preset === 'ultra_leve' ? 'Ultra Leve (4 chunks)' : 'Equilibrado (6 chunks)'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedTermux((v) => !v)}
              className="text-[11px] text-slate-400 hover:text-slate-200 underline"
            >
              {showAdvancedTermux ? 'Ocultar Termux (avançado)' : 'Modo Termux (avançado)'}
            </button>
          </div>

          {showAdvancedTermux && (
            <div className="bg-[#0B0E14]/90 border border-white/10 rounded-lg p-3.5 space-y-3">
              <div className="text-xs text-slate-300 leading-relaxed">
                Opcional (somente para quem usa Termux no Android): copie o comando, segure na tela preta do Termux → Paste → Enter.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyTermuxCommand}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg"
                >
                  {copiedExecCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedExecCmd ? 'Copiado!' : 'Copiar Comando (Termux)'}
                </button>
                <button
                  type="button"
                  onClick={() => onCheckMobileExecutor()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#161D2A] text-sky-300 text-xs font-semibold rounded-lg border border-sky-500/30"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Testar Conexão
                </button>
                <button
                  type="button"
                  onClick={() => setShowMobileCmdPreview((v) => !v)}
                  className="px-3 py-2 bg-[#161D2A] text-slate-300 text-xs rounded-lg border border-white/15"
                >
                  {showMobileCmdPreview ? 'Ocultar comando' : 'Ver comando'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExecutor}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#161D2A] text-slate-300 text-xs rounded-lg border border-white/15"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Baixar .sh
                </button>
              </div>
              {showMobileCmdPreview && (
                <input
                  type="text"
                  readOnly
                  value={mobileSetupCmd}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full px-2.5 py-1.5 bg-[#111620] border border-white/10 rounded font-mono text-[11px] text-emerald-300 select-all outline-none"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* PC Executor Setup or Update Banner */}
      {needsPcExecutorInstall && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-amber-200">
              {session.waitingForExecutor
                ? 'Aguardando você abrir o TnTxk-Executor.bat no Windows...'
                : 'Conecte o TnTxk-Executor.bat (1 vez) para abrir o Minecraft direto sem tela preta'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Baixe e abra o <span className="font-mono text-white">TnTxk-Executor.bat</span> uma única vez no PC.
              Se o Windows mostrar aviso azul, clique em <strong className="text-white">Mais informações → Executar assim mesmo</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadExecutor}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Baixar TnTxk-Executor.bat
            </button>
            <button
              type="button"
              onClick={handleCopyExecutorPowerShell}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#161D2A] hover:bg-[#1E2738] text-slate-200 text-xs font-semibold rounded-lg border border-white/15 transition-colors whitespace-nowrap"
              title="Se o Windows bloquear o .bat, copie e cole no Win+R"
            >
              {copiedExecCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedExecCmd ? 'Comando copiado!' : 'Abrir via Win+R'}
            </button>
          </div>
        </div>
      )}

      {needsPcExecutorUpdate && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-amber-200">
              Atualize o TnTxk-Executor.bat para ocultar a tela preta
            </h3>
            <p className="text-xs text-slate-300">
              O Executor antigo ainda abre a janela do PowerShell. Baixe e abra a nova versão uma vez (feche a antiga
              antes) para tudo rodar escondido dentro desta aba.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadExecutor}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-lg transition-colors shrink-0"
          >
            <Download className="w-4 h-4" />
            Atualizar TnTxk-Executor.bat
          </button>
        </div>
      )}

      {/* Microsoft Device Code Card */}
      {msDeviceAuth && (
        <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-sky-200">Login Microsoft pendente</div>
            <p className="text-xs text-slate-300">
              Acesse o link abaixo e digite o código{' '}
              <span className="font-mono font-bold text-emerald-300 px-1.5 py-0.5 bg-black/40 rounded">
                {msDeviceAuth.code}
              </span>{' '}
              para concluir a entrada na conta Microsoft.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(msDeviceAuth.code);
                  setCopiedMsCode(true);
                  setTimeout(() => setCopiedMsCode(false), 1800);
                } catch {}
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B0E14] hover:bg-white/5 border border-white/10 text-xs font-semibold text-slate-200 rounded-lg"
            >
              {copiedMsCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedMsCode ? 'Copiado' : 'Copiar código'}
            </button>
            <a
              href={msDeviceAuth.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir Login
            </a>
          </div>
        </div>
      )}

      {subTab === 'terminal' ? (
        <div className="bg-[#080B10] border border-white/10 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#111620] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-300">
                Saída do {isMobileMode ? 'Executor Mobile' : 'Executor & Minecraft'} ({session.logs.length} linhas)
              </span>
              {!isMobileMode && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={session.lightweightMode}
                    onChange={(e) => onToggleLightweight(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Modo Econômico
                </label>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLogs}
                disabled={session.logs.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0B0E14] hover:bg-white/5 disabled:opacity-40 border border-white/10 rounded text-xs text-slate-300 transition-colors"
              >
                {copiedLogs ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLogs ? 'Copiado' : 'Copiar'}
              </button>
              <button
                type="button"
                onClick={onClearLogs}
                disabled={session.logs.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0B0E14] hover:bg-white/5 disabled:opacity-40 border border-white/10 rounded text-xs text-slate-300 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar
              </button>
            </div>
          </div>

          <div className="p-4 h-[440px] overflow-y-auto font-mono text-xs leading-relaxed space-y-1">
            {session.logs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2">
                {isMobileMode ? (
                  <Smartphone className="w-8 h-8 text-emerald-500/70" />
                ) : (
                  <Terminal className="w-8 h-8 text-slate-600" />
                )}
                <p>Nenhum log ainda.</p>
                <p className="text-[11px] max-w-md">
                  {isMobileMode
                    ? 'Quando você clicar em Jogar no Celular, o Executor Mobile prepara RAM segura, gráficos leves, mods e abre o jogo no Android mostrando os logs aqui.'
                    : 'Quando você clicar em Jogar, o processo roda oculto no Windows e tudo que antes aparecia na tela preta aparece aqui dentro em tempo real.'}
                </p>
              </div>
            ) : (
              session.logs.map((line, i) => (
                <div key={i} className={`whitespace-pre-wrap break-all ${getLineColor(line)}`}>
                  {line}
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>
        </div>
      ) : (
        <div className="bg-[#080B10] border border-white/10 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#111620] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono text-slate-300">
              {isMobileMode
                ? `Script Android gerado para ${activeInstance ? activeInstance.name : 'instância'}`
                : `Script PowerShell gerado para ${activeInstance ? activeInstance.name : 'instância'}`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                disabled={!activeEngineCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0B0E14] hover:bg-white/5 disabled:opacity-40 border border-white/10 rounded text-xs text-slate-300 transition-colors"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copiado' : 'Copiar código'}
              </button>
              <button
                type="button"
                onClick={handleDownloadInstanceRunner}
                disabled={!activeEngineCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 rounded text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {isMobileMode ? 'Baixar .sh' : 'Baixar .bat'}
              </button>
            </div>
          </div>
          <pre className="p-4 h-[440px] overflow-auto font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre">
            {activeEngineCode || '# Selecione uma instância para visualizar o código do motor.'}
          </pre>
        </div>
      )}
    </div>
  );
};

