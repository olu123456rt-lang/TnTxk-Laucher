import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao renderizar o launcher.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[TnTxk ErrorBoundary]', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleStripIconsAndReload = () => {
    try {
      const raw = localStorage.getItem('tntxk_instances_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.map((inst) => ({
            ...inst,
            mods: Array.isArray(inst?.mods)
              ? inst.mods.map((m: Record<string, unknown>) =>
                  typeof m?.iconUrl === 'string' && m.iconUrl.startsWith('data:')
                    ? { ...m, iconUrl: undefined }
                    : m
                )
              : [],
          }));
          localStorage.setItem('tntxk_instances_v1', JSON.stringify(cleaned));
        }
      }
    } catch {
      // ignore storage errors while recovering
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-[#0b0d14] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#131722] border border-white/15 p-6 shadow-2xl space-y-4 text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white">
              O TnTxk Launcher evitou uma tela preta
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Um mod ou dado salvo excedeu o limite de memória do navegador. Suas instâncias e arquivos no Windows estão seguros.
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-slate-400 bg-black/30 rounded-lg p-2 break-words">
                {this.state.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleStripIconsAndReload}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Limpar cache de ícones e recarregar
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold transition-colors"
            >
              Apenas recarregar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
