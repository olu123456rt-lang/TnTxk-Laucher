import React, { useState } from 'react';
import { CheckCircle2, Coffee, Download, HardDrive, Trash2 } from 'lucide-react';
import { JavaRuntime, JavaVersionNumber } from '../types/launcher';

type JavaEngineId = 'zulu' | 'openj9' | 'graalvm' | 'temurin' | 'mojang';

interface JavaSystemViewProps {
  runtimes: JavaRuntime[];
  selectedEngine?: JavaEngineId;
  onSelectEngine?: (engine: JavaEngineId) => void;
  onInstallRuntime: (version: JavaVersionNumber) => void;
  onUninstallRuntime: (version: JavaVersionNumber) => void;
}

const ENGINE_CARDS: Array<{
  id: JavaEngineId;
  name: string;
  tag: string;
  desc: string;
}> = [
  {
    id: 'zulu',
    name: 'Azul Zulu JRE',
    tag: 'Recomendado',
    desc: 'Mais leve que o Java padrão, baixado sozinho e 100% compatível com todos os mods.',
  },
  {
    id: 'openj9',
    name: 'IBM Semeru (OpenJ9)',
    tag: 'Menos RAM',
    desc: 'Motor alternativo ao HotSpot que consome até 40% menos memória RAM (flags seguras anti-crash).',
  },
  {
    id: 'graalvm',
    name: 'GraalVM Community',
    tag: 'Mais FPS',
    desc: 'Compilador de alto desempenho para mais fluidez nas versões 1.18 até 26.x.',
  },
  {
    id: 'temurin',
    name: 'Eclipse Temurin',
    tag: 'Estável',
    desc: 'OpenJDK tradicional com download automático e alta compatibilidade.',
  },
];

export const JavaSystemView: React.FC<JavaSystemViewProps> = ({
  runtimes,
  selectedEngine = 'zulu',
  onSelectEngine,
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
    <div className="tntxk-3d-enter space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Motor de Execução & Java</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Escolha um motor mais leve e estável (Azul Zulu, IBM Semeru OpenJ9 ou GraalVM) — o TnTxk baixa e configura tudo sozinho ao abrir o jogo, com proteção anti-crash e limite seguro de RAM.
        </p>
      </div>

      {onSelectEngine && (
        <div className="tntxk-3d-stage grid grid-cols-1 md:grid-cols-2 gap-3">
          {ENGINE_CARDS.map((eng) => {
            const active = selectedEngine === eng.id;
            return (
              <button
                key={eng.id}
                type="button"
                onClick={() => onSelectEngine(eng.id)}
                className={`tntxk-3d-card text-left p-4 rounded-2xl border transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-hairline)] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{eng.name}</span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                      active ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {active ? 'Ativo' : eng.tag}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">{eng.desc}</p>
              </button>
            );
          })}
        </div>
      )}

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
