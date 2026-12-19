import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileTerminal,
  Play,
  RefreshCw,
  Square,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { getRequiredJavaVersion, LOADER_INFO } from '../data/launcherCatalog';
import { Account, GameInstance } from '../types/launcher';
import {
  generateSelfContainedBatchLauncher,
  generateTnTxkDesktopGuiScript,
  generateWindowsExecutorBridgeScript,
  generateWindowsPowerShellScript,
} from '../utils/powershellGenerator';
import { InstanceIcon } from './InstanceIcon';

interface LaunchConsoleModalProps {
  isOpen: boolean;
  instance: GameInstance | null;
  account: Account;
  isWindowsHost: boolean;
  localExecutorConnected: boolean;
  onCheckExecutor: () => Promise<boolean>;
  onClose: () => void;
}

export const LaunchConsoleModal: React.FC<LaunchConsoleModalProps> = ({
  isOpen,
  instance,
  account,
  isWindowsHost,
  localExecutorConnected,
  onCheckExecutor,
  onClose,
}) => {
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'preparing' | 'running' | 'error'>('preparing');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [showScriptPreview, setShowScriptPreview] = useState(false);
  const [lightweightMode, setLightweightMode] = useState(true);
  const [waitingForExecutor, setWaitingForExecutor] = useState(false);
  const launchedRef = useRef(false);

  const safeSlug = useMemo(() => {
    if (!instance) return 'instancia';
    return (
      instance.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'instancia'
    );
  }, [instance]);

  const ps1FileName = `tntxk-${safeSlug}.ps1`;
  const ps1Script = useMemo(() => {
    if (!instance) return '';
    return generateWindowsPowerShellScript(instance, account, {
      autoDownloadJava: true,
      reuseMinecraftDir: true,
      lightweightMode,
    });
  }, [instance, account, lightweightMode]);

  const runCommand = `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force; & "$env:USERPROFILE\\Downloads\\${ps1FileName}"`;

  useEffect(() => {
    if (!isOpen || !instance) {
      launchedRef.current = false;
      setWaitingForExecutor(false);
      return;
    }

    const javaVer = getRequiredJavaVersion(instance.mcVersion);
    const activeMods = instance.mods.filter((m) => m.enabled);
    const loaderLabel = LOADER_INFO[instance.loader].label;

    const endpoint = isWindowsHost
      ? '/api/windows/execute-ps'
      : localExecutorConnected
      ? 'http://127.0.0.1:25595/launch'
      : null;

    if (endpoint) {
      if (launchedRef.current) return;
      launchedRef.current = true;
      setWaitingForExecutor(false);
      setStatus('preparing');
      setProgress(65);
      setLogs([
        `[TnTxk] Confirmado! Abrindo "${instance.name}" (${instance.mcVersion} · ${loaderLabel}) no seu PC...`,
        `[Auth] Conta: ${account.username} (${account.type === 'microsoft' ? 'Microsoft' : 'Offline'})`,
        `[Java] Requer Java ${javaVer} · Modo Econômico: ${lightweightMode ? 'Ativo' : 'Completo'}`,
        localExecutorConnected && !isWindowsHost
          ? `[Executor] Conectado em 127.0.0.1:25595 — iniciando Minecraft diretamente no Windows...`
          : `[Windows] Host Windows detectado — iniciando Minecraft diretamente no PC...`,
      ]);

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptName: `tntxk-${safeSlug}`,
          scriptContent: ps1Script,
        }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Erro ao executar no Windows');
          setProgress(100);
          setStatus('running');
          setLogs((prev) => [
            ...prev,
            `[PowerShell] Iniciado no PC: ${data.scriptPath}`,
            `[Pronto] O Minecraft está abrindo fora do navegador direto no seu computador!`,
          ]);
        })
        .catch((err) => {
          launchedRef.current = false;
          setStatus('error');
          setLogs((prev) => [
            ...prev,
            `[Erro] ${err instanceof Error ? err.message : 'Falha ao conectar ao Executor local.'}`,
          ]);
        });
      return;
    }

    setStatus('preparing');
    setProgress(45);
    setLogs([
      `[TnTxk] "${instance.name}" (${instance.mcVersion} · ${loaderLabel}) pronto para abrir no seu PC.`,
      `[Auth] Conta: ${account.username} (${account.type === 'microsoft' ? 'Microsoft' : 'Offline'}) · Java ${javaVer}`,
      activeMods.length > 0
        ? `[Conteúdo] ${activeMods.length} item(ns) ativo(s): ${activeMods.map((m) => m.name).join(', ')}`
        : `[Conteúdo] Nenhum mod/shader/modpack adicional.`,
      `[Executor] Baixe e abra o TnTxk-Executor.bat uma única vez: assim que você abrir no Windows, o jogo abre automático no seu PC!`,
    ]);
  }, [
    isOpen,
    instance,
    account,
    isWindowsHost,
    localExecutorConnected,
    ps1Script,
    safeSlug,
    lightweightMode,
  ]);

  // Auto-detect when user opens TnTxk-Executor.bat after downloading
  useEffect(() => {
    if (!isOpen || !waitingForExecutor || localExecutorConnected || isWindowsHost) return;
    const timer = setInterval(() => {
      onCheckExecutor();
    }, 1500);
    return () => clearInterval(timer);
  }, [isOpen, waitingForExecutor, localExecutorConnected, isWindowsHost, onCheckExecutor]);

  if (!isOpen || !instance) return null;

  const javaVer = getRequiredJavaVersion(instance.mcVersion);

  const downloadFile = (content: string, fileName: string, mime = 'text/plain;charset=utf-8') => {
    const crlf = content.replace(/\r?\n/g, '\r\n');
    const bomContent = fileName.endsWith('.ps1') ? `\uFEFF${crlf}` : crlf;
    const blob = new Blob([bomContent], { type: fileName.endsWith('.bat') ? 'application/octet-stream' : mime });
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
    downloadFile(
      generateSelfContainedBatchLauncher(
        generateWindowsExecutorBridgeScript(window.location.origin)
      ),
      'TnTxk-Executor.bat'
    );
    setWaitingForExecutor(true);
    setLogs((prev) => [
      ...prev,
      `[Aguardando] Arquivo TnTxk-Executor.bat baixado! Clique 2x nele no seu Windows — assim que abrir, o Minecraft inicia no PC automaticamente.`,
    ]);
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(runCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const isConnected = isWindowsHost || localExecutorConnected;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-[#111620] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <InstanceIcon iconId={instance.iconId} customUrl={instance.customIconDataUrl} size={38} />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white truncate">{instance.name}</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {instance.mcVersion} · {LOADER_INFO[instance.loader].label} · Java {javaVer} · {account.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-slate-200">
                {status === 'preparing' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    {isConnected
                      ? 'Abrindo Minecraft direto no seu PC...'
                      : waitingForExecutor
                      ? 'Aguardando você abrir o TnTxk-Executor.bat no Windows...'
                      : 'Conecte o Executor do Windows (1ª vez)'}
                  </>
                ) : status === 'running' ? (
                  <>
                    <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                    Minecraft iniciado fora do navegador no seu PC!
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5 text-red-400" /> Erro ao conectar no PC
                  </>
                )}
              </span>
              <span className="font-mono text-emerald-400 tabular-nums">{progress}%</span>
            </div>

            <div className="h-2 w-full bg-[#0B0E14] rounded-full overflow-hidden border border-white/5">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="h-36 overflow-y-auto bg-[#07090D] border border-white/10 rounded-lg p-3.5 font-mono text-xs text-slate-300 space-y-1.5 leading-relaxed">
            {logs.map((line, i) => (
              <div
                key={i}
                className={
                  line.includes('[Pronto]') || line.includes('[PowerShell]')
                    ? 'text-emerald-300'
                    : line.includes('[Erro]')
                    ? 'text-red-400'
                    : line.includes('[Aguardando]')
                    ? 'text-amber-300'
                    : line.includes('[Auth]') || line.includes('[Executor]')
                    ? 'text-sky-300'
                    : 'text-slate-300'
                }
              >
                {line}
              </div>
            ))}
          </div>

          {/* Windows PC Direct Runner Panel */}
          <div className="p-4 rounded-xl bg-[#0B0E14] border border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileTerminal className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">
                  {isConnected
                    ? 'Minecraft abrindo no Windows (1 Clique ativo)'
                    : 'Abrir Minecraft direto no seu PC'}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lightweightMode}
                    onChange={(e) => setLightweightMode(e.target.checked)}
                    className="accent-emerald-500 rounded"
                  />
                  <span>Modo Econômico (economiza ~400MB)</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowScriptPreview((p) => !p)}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
                >
                  {showScriptPreview ? 'Ocultar código .ps1' : 'Ver código .ps1'}
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {isConnected
                ? 'O Executor TnTxk está conectado no seu Windows. Ele reaproveita o Java e a pasta .minecraft se já existirem, ou baixa tudo sozinho em .tntxk se você não tiver o SKlauncher — abrindo o Minecraft Java fora do navegador.'
                : 'Não precisa ter o SKlauncher instalado: o TnTxk baixa tudo sozinho no Windows. Baixe e execute o TnTxk-Executor.bat uma única vez para conectar o PC e abrir o jogo direto sempre que clicar em "Sim, abrir no meu PC".'}
            </p>

            {!isConnected && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadExecutor}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  <Zap className="w-4 h-4" />
                  Baixar e Conectar TnTxk-Executor.bat (1ª vez)
                </button>

                <button
                  type="button"
                  onClick={() => onCheckExecutor()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1A2232] hover:bg-[#232E44] text-sky-300 text-xs font-semibold rounded-lg border border-sky-500/30 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${waitingForExecutor ? 'animate-spin' : ''}`} />
                  Já abri no PC · Conectar agora
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadFile(generateSelfContainedBatchLauncher(ps1Script), `TnTxk-${safeSlug}.bat`)
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1A2232] hover:bg-[#232E44] text-slate-200 text-xs font-semibold rounded-lg border border-white/10 transition-colors"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  Abrir só esta instância (.bat)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      generateSelfContainedBatchLauncher(generateTnTxkDesktopGuiScript()),
                      'TnTxk-Desktop.bat'
                    )
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1A2232] hover:bg-[#232E44] text-amber-300 text-xs font-semibold rounded-lg border border-white/10 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  App Desktop Offline (.bat)
                </button>
              </div>
            )}

            {!isConnected && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-medium text-slate-400">
                  Ou cole no PowerShell do Windows (após baixar o .ps1):
                </div>
                <div className="flex items-center gap-2 bg-[#07090D] border border-white/10 rounded-lg px-3 py-2">
                  <code className="text-[11px] font-mono text-sky-300 truncate flex-1">{runCommand}</code>
                  <button
                    type="button"
                    onClick={handleCopyCommand}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/5 hover:bg-white/10 text-xs font-medium text-white rounded transition-colors shrink-0"
                  >
                    {copiedCmd ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {showScriptPreview && (
              <pre className="max-h-56 overflow-auto bg-[#07090D] border border-white/10 rounded-lg p-3 text-[11px] font-mono text-slate-300 leading-relaxed">
                {ps1Script}
              </pre>
            )}
          </div>

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-5 py-2 bg-[#1A2232] hover:bg-[#242F45] text-white text-sm font-semibold rounded-lg border border-white/10 transition-colors"
            >
              Fechar e voltar ao launcher
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
