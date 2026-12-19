import React, { useState } from 'react';
import { CheckCircle2, Coffee, Download, HardDrive, Trash2 } from 'lucide-react';
import { JavaRuntime, JavaVersionNumber } from '../types/launcher';

interface JavaSystemViewProps {
  runtimes: JavaRuntime[];
  onInstallRuntime: (version: JavaVersionNumber) => void;
  onUninstallRuntime: (version: JavaVersionNumber) => void;
}

export const JavaSystemView: React.FC<JavaSystemViewProps> = ({
  runtimes,
  onInstallRuntime,
  onUninstallRuntime,
}) => {
  const [installingVer, setInstallingVer] = useState<JavaVersionNumber | null>(null);

  const handleInstall = (ver: JavaVersionNumber) => {
    setInstallingVer(ver);
    setTimeout(() => {
      onInstallRuntime(ver);
      setInstallingVer(null);
    }, 900);
  };

  const compatibilityNotes: Record<JavaVersionNumber, string> = {
    25: 'Obrigatório para Minecraft 26.x / 1.22+ e snapshots recentes (class 69.0)',
    21: 'Obrigatório para Minecraft 1.20.5 até 1.21.11',
    17: 'Obrigatório para Minecraft 1.18 até 1.20.4',
    16: 'Obrigatório para Minecraft 1.17 e 1.17.1',
    8: 'Obrigatório para Minecraft 1.16.5 e anteriores (1.12.2, 1.8.9, 1.7.10)',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Gerenciador de Java</h1>
        <p className="text-sm text-[var(--text-muted)]">
          O TnTxk verifica automaticamente a versão do Java exigida antes de abrir o Minecraft e baixa sozinho se faltar
        </p>
      </div>

      <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl divide-y divide-[var(--border-hairline)]">
        {runtimes.map((rt) => {
          const isBusy = installingVer === rt.version;
          return (
            <div
              key={rt.version}
              className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    rt.installed
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  <Coffee className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{rt.label}</span>
                    <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">{rt.sizeMb} MB</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{compatibilityNotes[rt.version]}</p>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] mt-1 truncate">
                    <HardDrive className="w-3 h-3 shrink-0" />
                    <span className="truncate">{rt.installPath}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {rt.installed ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Instalado
                    </span>
                    <button
                      type="button"
                      onClick={() => onUninstallRuntime(rt.version)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-red-400 bg-[var(--bg-elevated)] hover:bg-red-500/10 border border-[var(--border-hairline)] rounded-xl transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleInstall(rt.version)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isBusy ? `Baixando Java ${rt.version}...` : `Baixar Java ${rt.version}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
