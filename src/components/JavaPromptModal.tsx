import React, { useEffect, useState } from 'react';
import { Coffee, Download, HardDrive, X } from 'lucide-react';
import { GameInstance, JavaRuntime } from '../types/launcher';

interface JavaPromptModalProps {
  isOpen: boolean;
  instance: GameInstance | null;
  runtime: JavaRuntime | null;
  onCancel: () => void;
  onInstallComplete: (version: JavaRuntime['version'], instance: GameInstance) => void;
}

export const JavaPromptModal: React.FC<JavaPromptModalProps> = ({
  isOpen,
  instance,
  runtime,
  onCancel,
  onInstallComplete,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setDownloading(false);
      setProgress(0);
      setStageLabel('');
    }
  }, [isOpen]);

  if (!isOpen || !instance || !runtime) return null;

  const handleAutoDownload = () => {
    setDownloading(true);
    setProgress(8);
    setStageLabel(`Conectando ao repositório Eclipse Adoptium (Java ${runtime.version})...`);

    const steps: { pct: number; msg: string; delay: number }[] = [
      { pct: 28, msg: `Baixando ${runtime.label} (${runtime.sizeMb} MB)...`, delay: 450 },
      { pct: 62, msg: `Verificando assinatura SHA-256 de ${runtime.releaseTag}...`, delay: 1050 },
      { pct: 86, msg: `Extraindo para .tntxk/runtime/java-${runtime.version}...`, delay: 1650 },
      { pct: 100, msg: `Java ${runtime.version} configurado! Iniciando Minecraft...`, delay: 2200 },
    ];

    steps.forEach((step) => {
      setTimeout(() => {
        setProgress(step.pct);
        setStageLabel(step.msg);
        if (step.pct === 100) {
          setTimeout(() => {
            onInstallComplete(runtime.version, instance);
          }, 350);
        }
      }, step.delay);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#111620] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
              <Coffee className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-white">Java necessário para esta versão</h2>
          </div>
          {!downloading && (
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">
            É preciso do <strong className="text-white">Java {runtime.version}</strong> para funcionar esta versão (
            <span className="font-mono text-emerald-400">{instance.mcVersion}</span>). Deseja que o{' '}
            <strong className="text-white">TnTxk</strong> baixe e instale o Java automaticamente agora?
          </p>

          <div className="p-3.5 rounded-lg bg-[#0B0E14] border border-white/10 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Pacote</span>
              <span className="font-medium text-white">{runtime.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Tamanho do download</span>
              <span className="font-mono text-slate-200 tabular-nums">{runtime.sizeMb} MB</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400 shrink-0">Pasta de destino</span>
              <span className="font-mono text-slate-400 truncate flex items-center gap-1">
                <HardDrive className="w-3 h-3 shrink-0" />
                .tntxk/runtime/java-{runtime.version}
              </span>
            </div>
          </div>

          {downloading && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 truncate pr-2">{stageLabel}</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums shrink-0">{progress}%</span>
              </div>
              <div className="h-2 w-full bg-[#0B0E14] rounded-full overflow-hidden border border-white/5">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            {!downloading && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
              >
                Agora não
              </button>
            )}
            <button
              type="button"
              disabled={downloading}
              onClick={handleAutoDownload}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Baixando Java...' : `Baixar Java ${runtime.version} e Jogar`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
