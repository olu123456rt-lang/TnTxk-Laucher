import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FolderOpen,
  FolderSearch,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';
import { LOADER_INFO } from '../data/launcherCatalog';
import { SklauncherImportedItem } from '../types/launcher';
import {
  generateSelfContainedBatchLauncher,
  generateWindowsExecutorBridgeScript,
} from '../utils/powershellGenerator';
import { scanSklauncherFileList } from '../utils/sklauncherScanner';

interface SklauncherImportModalProps {
  isOpen: boolean;
  isWindowsHost: boolean;
  localExecutorConnected: boolean;
  onCheckExecutor: () => Promise<boolean>;
  onImportItems: (items: SklauncherImportedItem[]) => { addedCount: number; updatedCount: number };
  onClose: () => void;
}

export const SklauncherImportModal: React.FC<SklauncherImportModalProps> = ({
  isOpen,
  isWindowsHost,
  localExecutorConnected,
  onCheckExecutor,
  onImportItems,
  onClose,
}) => {
  const [scanning, setScanning] = useState(false);
  const [scannedOnce, setScannedOnce] = useState(false);
  const [items, setItems] = useState<SklauncherImportedItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scanMessage, setScanMessage] = useState('');
  const [waitingExecutor, setWaitingExecutor] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState('');
  const folderInputRef = useRef<HTMLInputElement>(null);

  const runAutomaticScan = async () => {
    setScanning(true);
    setSavedFeedback('');
    try {
      const endpoint = isWindowsHost
        ? '/api/sklauncher/scan'
        : localExecutorConnected
        ? 'http://127.0.0.1:25595/sklauncher/scan'
        : null;

      if (!endpoint) {
        setScanMessage(
          'Conecte o TnTxk-Executor.bat (1 clique) ou selecione sua pasta .minecraft abaixo para ler todas as versões do SKlauncher.'
        );
        setScanning(false);
        return;
      }

      const res = await fetch(endpoint);
      const data = await res.json();
      setScannedOnce(true);

      const list: SklauncherImportedItem[] = Array.isArray(data?.items) ? data.items : [];
      setItems(list);
      setSelectedIds(new Set(list.map((i) => i.skId)));

      if (list.length > 0) {
        setScanMessage(
          `Encontradas ${list.length} versão(ões)/instância(s) em ${data.mcPath || '%APPDATA%\\.minecraft'}.`
        );
      } else {
        setScanMessage(
          'Nenhuma instalação do SKlauncher/.minecraft foi encontrada neste PC. Não precisa baixar o SKlauncher: o TnTxk roda 100% sozinho!'
        );
      }
    } catch {
      setScanMessage(
        'Não foi possível ler automaticamente pelo Executor. Tente conectar o Executor ou escolher a pasta .minecraft manualmente.'
      );
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setWaitingExecutor(false);
      setSavedFeedback('');
      return;
    }
    if (isWindowsHost || localExecutorConnected) {
      runAutomaticScan();
    } else {
      setScanMessage(
        'Se você tiver o SKlauncher no PC, conecte o Executor ou escolha a pasta .minecraft abaixo. Se NÃO tiver SKlauncher, não precisa baixar nada: o TnTxk funciona sozinho!'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isWindowsHost, localExecutorConnected]);

  useEffect(() => {
    if (!isOpen || !waitingExecutor || localExecutorConnected || isWindowsHost) return;
    const t = setInterval(() => {
      onCheckExecutor();
    }, 1500);
    return () => clearInterval(t);
  }, [isOpen, waitingExecutor, localExecutorConnected, isWindowsHost, onCheckExecutor]);

  if (!isOpen) return null;

  const handleDownloadExecutor = () => {
    const content = generateSelfContainedBatchLauncher(
      generateWindowsExecutorBridgeScript(window.location.origin)
    ).replace(/\r?\n/g, '\r\n');
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TnTxk-Executor.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setWaitingExecutor(true);
  };

  const handleFolderPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setScanning(true);
    setSavedFeedback('');
    try {
      const res = await scanSklauncherFileList(files);
      setScannedOnce(true);
      setItems(res.items);
      setSelectedIds(new Set(res.items.map((i) => i.skId)));
      if (res.items.length > 0) {
        setScanMessage(
          `Encontradas ${res.items.length} versão(ões)/instância(s) na pasta ${res.mcPath || '.minecraft'}.`
        );
      } else {
        setScanMessage(
          'Nenhuma versão ou perfil encontrado nessa pasta. Selecione a pasta %APPDATA%\\.minecraft.'
        );
      }
    } finally {
      setScanning(false);
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  const toggleItem = (skId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(skId)) next.delete(skId);
      else next.add(skId);
      return next;
    });
  };

  const handleSaveAll = () => {
    const chosen = items.filter((i) => selectedIds.has(i.skId));
    if (chosen.length === 0) return;
    const { addedCount, updatedCount } = onImportItems(chosen);
    setSavedFeedback(
      `Pronto! ${addedCount} nova(s) versão(ões) guardada(s) e ${updatedCount} atualizada(s) no TnTxk Launcher.`
    );
  };

  const isConnected = isWindowsHost || localExecutorConnected;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-[#111620] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <FolderSearch className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Ler e Guardar Versões do SKlauncher
              </h2>
              <p className="text-xs text-slate-400">
                Importa perfis, versões e mods do SKlauncher (opcional — TnTxk também funciona sem ele)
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

        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="p-3.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-300 leading-relaxed">
            {scanMessage}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isConnected ? (
              <button
                type="button"
                onClick={runAutomaticScan}
                disabled={scanning}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
                {scanning ? 'Lendo SKlauncher...' : 'Ler tudo do SKlauncher agora'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDownloadExecutor}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  <Zap className="w-4 h-4" />
                  Baixar Executor e Ler Automático
                </button>
                <button
                  type="button"
                  onClick={() => onCheckExecutor()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1A2232] hover:bg-[#232E44] text-sky-300 text-xs font-semibold rounded-lg border border-sky-500/30 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${waitingExecutor ? 'animate-spin' : ''}`} />
                  Conectar agora
                </button>
              </>
            )}

            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1A2232] hover:bg-[#232E44] text-slate-200 text-xs font-semibold rounded-lg border border-white/10 transition-colors cursor-pointer">
              <FolderOpen className="w-4 h-4 text-amber-400" />
              Selecionar pasta .minecraft
              <input
                ref={folderInputRef}
                type="file"
                webkitdirectory=""
                multiple
                onChange={handleFolderPick}
                className="hidden"
              />
            </label>
          </div>

          {savedFeedback && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedFeedback}</span>
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {selectedIds.size} de {items.length} selecionada(s) para guardar no TnTxk
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.size === items.length ? new Set() : new Set(items.map((i) => i.skId))
                    )
                  }
                  className="text-sky-400 hover:text-sky-300 font-medium"
                >
                  {selectedIds.size === items.length ? 'Desmarcar todas' : 'Marcar todas'}
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto bg-[#0B0E14] border border-white/10 rounded-lg divide-y divide-white/5">
                {items.map((item) => {
                  const checked = selectedIds.has(item.skId);
                  return (
                    <button
                      key={item.skId}
                      type="button"
                      onClick={() => toggleItem(item.skId)}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-white/25 bg-transparent'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                          <div className="text-[11px] font-mono text-slate-400 truncate">
                            {item.mcVersion} · {LOADER_INFO[item.loader].label}
                            {item.loader !== 'vanilla' && item.loaderVersion ? ` ${item.loaderVersion}` : ''}
                            {item.mods.length > 0 ? ` · ${item.mods.length} mod(s)` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {item.kind === 'profile' ? 'Perfil SK' : 'Versão'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scannedOnce && items.length === 0 && (
            <div className="p-4 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-400">
              Quem não usa ou não tem o SKlauncher instalado não precisa baixar nada extra — basta criar qualquer instância no TnTxk e clicar em <strong className="text-white">Jogar</strong> que o launcher baixa e abre direto no seu PC.
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              Fechar
            </button>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={selectedIds.size === 0}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Guardar todas no aplicativo ({selectedIds.size})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
