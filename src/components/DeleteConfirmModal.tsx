import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { GameInstance } from '../types/launcher';

interface DeleteConfirmModalProps {
  instance: GameInstance | null;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  instance,
  onCancel,
  onConfirm,
}) => {
  if (!instance) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#111620] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-red-500/15 text-red-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-white">Apagar instância</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Tem certeza que deseja apagar a instância{' '}
            <strong className="text-white">{instance.name}</strong> ({instance.mcVersion})? Todos os{' '}
            <span className="font-mono text-white">{instance.mods.length}</span> mods e configurações desta
            instância e a pasta dela no Windows (<span className="font-mono text-slate-200">.tntxk\instances</span>) serão removidos permanentemente.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onConfirm(instance.id)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Apagar instância
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
