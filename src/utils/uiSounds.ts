// Efeitos sonoros táteis (Web Audio local) para todos os cliques no TnTxk Launcher & Site.
// Sons inspirados em cliques de madeira/pedra do Minecraft — curtos, suaves e sem arquivos externos.

export type UiSoundKind = 'click' | 'tab' | 'play' | 'toggle' | 'close';

const ENABLED_KEY = 'tntxk_ui_sounds_enabled';
const VOLUME_KEY = 'tntxk_ui_sounds_volume';

let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let lastClickMs = 0;

function readEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

function readVolume(): number {
  if (typeof window === 'undefined') return 0.45;
  try {
    const val = parseFloat(localStorage.getItem(VOLUME_KEY) || '');
    if (Number.isFinite(val) && val >= 0 && val <= 1) return val;
  } catch {
    // ignore
  }
  return 0.45;
}

const listeners = new Set<(enabled: boolean) => void>();

export function isUiSoundsEnabled(): boolean {
  return readEnabled();
}

export function setUiSoundsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
  listeners.forEach((fn) => fn(enabled));
  if (enabled) {
    playUiSound('toggle');
  }
}

export function subscribeUiSounds(fn: (enabled: boolean) => void): () => void {
  listeners.add(fn);
  fn(readEnabled());
  return () => {
    listeners.delete(fn);
  };
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  if (!noiseBuf && audioCtx) {
    const len = Math.floor(audioCtx.sampleRate * 0.08);
    noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
  }
  return audioCtx;
}

export function playUiSound(kind: UiSoundKind = 'click'): void {
  if (!readEnabled()) return;
  const vol = readVolume();
  if (vol <= 0.001) return;

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const jitter = 0.96 + Math.random() * 0.08; // Pequena variação natural em cada clique

  try {
    if (kind === 'play') {
      // Acorde duplo agradável ao clicar em JOGAR
      const notes = [523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        gain.gain.setValueAtTime(0.0001, now + i * 0.045);
        gain.gain.linearRampToValueAtTime(0.18 * vol, now + i * 0.045 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.21);
      });
      return;
    }

    // Corpo do clique (tom amadeirado/pedra)
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (kind === 'tab') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(420 * jitter, now + 0.042);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14 * vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    } else if (kind === 'close') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(175 * jitter, now + 0.055);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16 * vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    } else if (kind === 'toggle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(460 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(690 * jitter, now + 0.048);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14 * vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
    } else {
      // Clique padrão estilo botão Minecraft (tátil e curto)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(260 * jitter, now + 0.038);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1850, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.17 * vol, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    }

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);

    // Transiente de ruído bem leve para sensação física de clique
    if (noiseBuf && (kind === 'click' || kind === 'close')) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(kind === 'close' ? 1100 : 2100, now);
      nFilter.Q.setValueAtTime(1.4, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      src.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.035);
    }
  } catch {
    // Silencioso caso áudio esteja bloqueado pelo navegador
  }
}

function classifyElementSound(el: Element): UiSoundKind {
  const tag = el.tagName.toLowerCase();
  const role = (el.getAttribute('role') || '').toLowerCase();
  const label = (
    (el.getAttribute('aria-label') || '') +
    ' ' +
    (el.getAttribute('title') || '') +
    ' ' +
    (el.textContent || '').slice(0, 40)
  ).toLowerCase();

  if (tag === 'input') {
    const type = ((el as HTMLInputElement).type || '').toLowerCase();
    if (type === 'checkbox' || type === 'radio') return 'toggle';
  }
  if (role === 'checkbox' || role === 'switch') return 'toggle';
  if (role === 'tab' || el.closest('nav')) return 'tab';
  if (/\b(jogar|play)\b/.test(label) && tag === 'button') return 'play';
  if (/\b(fechar|cancelar|excluir|apagar|remover|voltar|close|cancel|delete)\b/.test(label)) {
    return 'close';
  }
  return 'click';
}

export function installGlobalClickSounds(): () => void {
  if (typeof document === 'undefined') return () => undefined;

  const handler = (event: PointerEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;

    const nowMs = performance.now();
    if (nowMs - lastClickMs < 35) return;

    const interactive = target.closest(
      'button, a, select, summary, [role="button"], [role="tab"], [role="checkbox"], [role="switch"], input[type="checkbox"], input[type="radio"], label, .cursor-pointer'
    );
    if (!interactive) return;
    if ((interactive as HTMLButtonElement).disabled) return;
    if (interactive.getAttribute('data-no-sound') === 'true') return;

    lastClickMs = nowMs;
    playUiSound(classifyElementSound(interactive));
  };

  document.addEventListener('pointerdown', handler, true);
  return () => {
    document.removeEventListener('pointerdown', handler, true);
  };
}
