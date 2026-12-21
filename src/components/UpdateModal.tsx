import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, RefreshCw, Sparkles, X } from 'lucide-react';
import { AppVersionInfo } from '../version';

interface UpdateBannerProps {
  updateInfo: AppVersionInfo;
  fromVersion: string;
  onViewNow: () => void;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  updateInfo,
  fromVersion,
  onViewNow,
  onDismiss,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-5 right-3 sm:right-5 left-3 sm:left-auto z-50 w-auto sm:w-[370px] rounded-2xl launcher-island-solid border border-[var(--accent-border)] shadow-2xl p-4 flex items-start gap-3"
    >
      <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
        <Sparkles className="w-4 h-4 text-[var(--accent)]" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">
              Nova atualização disponível!
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              v{fromVersion} → <span className="font-semibold text-[var(--accent)]">v{updateInfo.version}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso de atualização"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onViewNow}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
          >
            Veja agora
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] transition-colors"
          >
            Depois
          </button>
        </div>
      </div>
    </div>
  );
};

interface UpdateModalProps {
  isOpen: boolean;
  updateInfo: AppVersionInfo;
  currentVersion: string;
  hasNewUpdate: boolean;
  isUpdating: boolean;
  onClose: () => void;
  onApplyUpdate: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  isOpen,
  updateInfo,
  currentVersion,
  hasNewUpdate,
  isUpdating,
  onClose,
  onApplyUpdate,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl launcher-island-solid border border-[var(--border-strong)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)] leading-tight">
                {updateInfo.title}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {hasNewUpdate ? (
                  <>
                    v{currentVersion} →{' '}
                    <span className="font-semibold text-[var(--accent)]">v{updateInfo.version}</span> ·{' '}
                    {updateInfo.releasedAt}
                  </>
                ) : (
                  <>
                    Versão instalada:{' '}
                    <span className="font-semibold text-emerald-400">v{updateInfo.version}</span> ·{' '}
                    {updateInfo.releasedAt}
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de atualização"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {updateInfo.summary}
          </p>

          <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] p-4 space-y-2.5">
            <div className="text-xs font-bold text-[var(--text-primary)]">O que atualizou</div>
            <ul className="space-y-2">
              {updateInfo.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {updateInfo.history && updateInfo.history.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowHistory((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {showHistory ? 'Esconder versões anteriores' : 'Ver versões anteriores'}
              </button>
              {showHistory && (
                <div className="mt-2.5 space-y-2.5">
                  {updateInfo.history.map((entry) => (
                    <div
                      key={entry.version}
                      className="rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--text-primary)]">v{entry.version}</span>
                        <span className="text-[11px] text-[var(--text-muted)]">{entry.releasedAt}</span>
                      </div>
                      <ul className="space-y-1 text-[11px] text-[var(--text-secondary)] list-disc list-inside">
                        {entry.notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/30 flex items-center justify-end gap-2.5">
          {hasNewUpdate ? (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={isUpdating}
                className="px-4 py-2 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] transition-colors disabled:opacity-50"
              >
                Mais tarde
              </button>
              <button
                type="button"
                onClick={onApplyUpdate}
                disabled={isUpdating}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold transition-colors disabled:opacity-70"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
                {isUpdating ? 'Atualizando...' : 'Atualizar agora'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-bold transition-colors"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface UpdatedSuccessToastProps {
  version: string;
  onViewNotes: () => void;
  onClose: () => void;
}

export const UpdatedSuccessToast: React.FC<UpdatedSuccessToastProps> = ({
  version,
  onViewNotes,
  onClose,
}) => (
  <div
    role="status"
    className="fixed bottom-16 lg:bottom-5 right-3 sm:right-5 left-3 sm:left-auto z-50 w-auto sm:w-[360px] rounded-2xl launcher-island-solid border border-emerald-500/40 shadow-2xl p-4 flex items-start gap-3"
  >
    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
    </div>
    <div className="flex-1 min-w-0">
      <div className="text-xs font-bold text-[var(--text-primary)]">
        Atualizado para a v{version}!
      </div>
      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
        O TnTxk Launcher já está usando a versão mais nova.
      </div>
      <button
        type="button"
        onClick={onViewNotes}
        className="mt-1.5 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline"
      >
        Ver o que atualizou
      </button>
    </div>
    <button
      type="button"
      onClick={onClose}
      aria-label="Fechar aviso"
      className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
);
