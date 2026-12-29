import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  Download,
  Loader2,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PlayerSnapshot,
  renderTrackToWavBlob,
  TNTXK_TRACKS,
  tntxkMusicEngine,
} from '../utils/tntxkMusic';
import {
  isUiSoundsEnabled,
  setUiSoundsEnabled,
  subscribeUiSounds,
} from '../utils/uiSounds';

export type MusicPlayerVariant = 'site' | 'modern' | 'classic' | 'mobile';

interface MusicPlayerProps {
  variant?: MusicPlayerVariant;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({ variant = 'modern' }) => {
  const [snap, setSnap] = useState<PlayerSnapshot>(() => tntxkMusicEngine.getSnapshot());
  const [expanded, setExpanded] = useState(false);
  const [bars, setBars] = useState<number[]>(() => new Array(14).fill(0.08));
  const [exporting, setExporting] = useState(false);
  const [clicksEnabled, setClicksEnabled] = useState<boolean>(() => isUiSoundsEnabled());

  useEffect(() => {
    return tntxkMusicEngine.subscribe(setSnap);
  }, []);

  useEffect(() => {
    return subscribeUiSounds(setClicksEnabled);
  }, []);

  useEffect(() => {
    if (!snap.isPlaying) {
      setBars(new Array(14).fill(0.08));
      return;
    }
    let rafId = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 55) {
        last = now;
        const vals = tntxkMusicEngine.getFrequencyBars(14);
        setBars(vals.map((v, i) => Math.max(0.1, v * (0.9 + (i % 3) * 0.08))));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [snap.isPlaying]);

  const track = TNTXK_TRACKS[snap.trackIndex] || TNTXK_TRACKS[0];
  const progressPct =
    snap.loopDurationSec > 0
      ? Math.min(100, Math.max(0, (snap.elapsedSec / snap.loopDurationSec) * 100))
      : 0;

  const positionClass =
    variant === 'mobile'
      ? 'bottom-20 right-3'
      : variant === 'classic'
        ? 'bottom-16 left-4'
        : variant === 'site'
          ? 'bottom-4 right-4'
          : 'bottom-20 lg:bottom-4 right-4';

  const handleDownloadWav = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await renderTrackToWavBlob(track, 2);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TnTxk-${track.id}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // Silencioso caso o navegador bloqueie render offline
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={`fixed ${positionClass} z-40 flex flex-col items-end gap-2 select-none`}>
      {expanded && (
        <div className="w-[300px] sm:w-[320px] rounded-2xl border border-amber-200/20 bg-[#0b1512]/95 backdrop-blur-xl shadow-[0_18px_45px_rgba(0,0,0,0.55)] overflow-hidden text-white">
          {/* Topo */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-gradient-to-r from-[#b91c1c]/30 via-[#0f241c]/60 to-[#d97706]/25">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#dc2626] to-[#991b1b] border border-amber-300/35 flex items-center justify-center shrink-0 shadow-md">
                <Music2 className="w-4 h-4 text-amber-100" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold tracking-wide uppercase text-amber-200/90 leading-none">
                  Rádio TnTxk
                </div>
                <div className="text-[11px] text-emerald-100/75 truncate mt-0.5">
                  Trilha original • {TNTXK_TRACKS.length} faixas
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              title="Minimizar player"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Visualizador & Faixa atual */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{track.title}</div>
                <div className="text-[11px] text-slate-300/80 truncate">{track.subtitle}</div>
              </div>
              <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/10 text-amber-200 border border-amber-200/20">
                {track.bpm} BPM
              </span>
            </div>

            {/* Barras de áudio reais */}
            <div className="h-10 rounded-xl bg-black/35 border border-white/10 px-2.5 flex items-end justify-between gap-1 py-1.5">
              {bars.map((v, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-full transition-all duration-75"
                  style={{
                    height: `${Math.max(12, Math.round(v * 100))}%`,
                    background: `linear-gradient(to top, #10b981, ${track.accent})`,
                    opacity: snap.isPlaying ? 0.95 : 0.35,
                  }}
                />
              ))}
            </div>

            {/* Barra de progresso do loop */}
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${progressPct}%`,
                    background: `linear-gradient(to right, #ef4444, ${track.accent})`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                <span>{formatTime(snap.elapsedSec)}</span>
                <span>Loop • {formatTime(snap.loopDurationSec)}</span>
              </div>
            </div>

            {/* Controles principais */}
            <div className="flex items-center justify-center gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => tntxkMusicEngine.prevTrack()}
                title="Música anterior"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => tntxkMusicEngine.togglePlay()}
                title={snap.isPlaying ? 'Pausar música' : 'Tocar música'}
                className="w-11 h-11 rounded-2xl bg-gradient-to-b from-[#ef4444] to-[#b91c1c] hover:from-[#f87171] hover:to-[#dc2626] border border-amber-200/40 shadow-[0_4px_0_#7f1d1d,0_8px_20px_rgba(220,38,38,0.35)] active:translate-y-0.5 active:shadow-[0_2px_0_#7f1d1d] flex items-center justify-center text-white transition-all"
              >
                {snap.isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => tntxkMusicEngine.nextTrack()}
                title="Próxima música"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Volume + Baixar WAV */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => tntxkMusicEngine.toggleMute()}
                title={snap.muted ? 'Ativar som' : 'Silenciar'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
              >
                {snap.muted || snap.volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-300" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={snap.muted ? 0 : snap.volume}
                onChange={(e) => tntxkMusicEngine.setVolume(parseFloat(e.target.value))}
                aria-label="Volume da música"
                className="flex-1 accent-amber-400 h-1.5 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => void handleDownloadWav()}
                disabled={exporting}
                title="Baixar esta música em .wav"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold transition-colors disabled:opacity-60"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>.wav</span>
              </button>
            </div>

            {/* Botão rápido para ligar/desligar sons de clique */}
            <button
              type="button"
              onClick={() => setUiSoundsEnabled(!clicksEnabled)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                clicksEnabled
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <span>Sons de clique no launcher</span>
              <span>{clicksEnabled ? 'Ligado' : 'Desligado'}</span>
            </button>

            {/* Lista das 3 faixas originais */}
            <div className="space-y-1 pt-1 border-t border-white/10">
              {TNTXK_TRACKS.map((t, idx) => {
                const active = idx === snap.trackIndex;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => tntxkMusicEngine.selectTrack(idx, true)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                      active
                        ? 'bg-amber-400/15 border border-amber-300/30 text-white'
                        : 'hover:bg-white/5 border border-transparent text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{t.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">{t.mood}</div>
                    </div>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: active ? t.accent : 'rgba(255,255,255,0.2)' }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Botão flutuante compacto */}
      <div className="flex items-center gap-1 rounded-2xl border border-amber-200/25 bg-[#0b1512]/90 backdrop-blur-xl shadow-[0_8px_28px_rgba(0,0,0,0.45)] p-1">
        <button
          type="button"
          onClick={() => tntxkMusicEngine.togglePlay()}
          title={snap.isPlaying ? 'Pausar música do TnTxk' : 'Tocar música do TnTxk'}
          className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#ef4444] to-[#b91c1c] hover:from-[#f87171] hover:to-[#dc2626] border border-amber-200/35 flex items-center justify-center text-white shrink-0 transition-all shadow-sm"
        >
          {snap.isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl hover:bg-white/10 transition-colors text-left"
          title="Abrir Rádio TnTxk"
        >
          <div className="flex items-end gap-[2px] h-3.5 w-4 shrink-0">
            {[bars[1] ?? 0.2, bars[5] ?? 0.35, bars[9] ?? 0.25].map((b, i) => (
              <span
                key={i}
                className="flex-1 rounded-full transition-all duration-75"
                style={{
                  height: snap.isPlaying ? `${Math.max(25, Math.round(b * 100))}%` : '35%',
                  backgroundColor: track.accent,
                }}
              />
            ))}
          </div>
          <div className="hidden sm:block leading-tight max-w-[130px]">
            <div className="text-[11px] font-bold text-white truncate">{track.title}</div>
            <div className="text-[9px] text-amber-200/75 truncate">
              {snap.isPlaying ? 'Tocando agora' : 'Música TnTxk'}
            </div>
          </div>
          <span className="sm:hidden text-[11px] font-bold text-white">Música</span>
        </button>
      </div>
    </div>
  );
};
