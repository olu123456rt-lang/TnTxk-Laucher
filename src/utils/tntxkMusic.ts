// Trilha sonora original do TnTxk Launcher & Site
// Sintetizador Web Audio 100% local (sem API externa, sem direitos autorais de terceiros)
// com 3 músicas originais e exportação real em .wav estéreo via OfflineAudioContext.

export interface TntxkTrack {
  id: 'neve_em_blocos' | 'vila_de_pinheiro' | 'energia_tntxk';
  title: string;
  subtitle: string;
  mood: string;
  bpm: number;
  bars: number;
  beatsPerBar: number;
  accent: string;
}

export const TNTXK_TRACKS: TntxkTrack[] = [
  {
    id: 'neve_em_blocos',
    title: 'Neve em Blocos',
    subtitle: 'Tema Principal • Piano & Caixa de Música',
    mood: 'Calmo & Natalino',
    bpm: 74,
    bars: 8,
    beatsPerBar: 4,
    accent: '#f5b942',
  },
  {
    id: 'vila_de_pinheiro',
    title: 'Vila de Pinheiro',
    subtitle: 'Natal 3D • Marimba & Sinos',
    mood: 'Alegre & Aconchegante',
    bpm: 102,
    bars: 8,
    beatsPerBar: 4,
    accent: '#34d399',
  },
  {
    id: 'energia_tntxk',
    title: 'Energia TnTxk',
    subtitle: 'Aventura • Synth Pluck & Batida Leve',
    mood: 'Épico & Fluido',
    bpm: 118,
    bars: 8,
    beatsPerBar: 4,
    accent: '#f87171',
  },
];

// Converte nota MIDI (ex.: 60 = C4) para frequência Hz
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Mapa simples de nomes de nota para MIDI (ex: "C4", "F#3", "Bb4")
const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function note(name: string): number {
  const m = name.match(/^([A-G])([#b]?)(-?\d)$/);
  if (!m) return 60;
  let semi = NOTE_OFFSETS[m[1]] ?? 0;
  if (m[2] === '#') semi += 1;
  if (m[2] === 'b') semi -= 1;
  const octave = parseInt(m[3], 10);
  return (octave + 1) * 12 + semi;
}

interface SynthBuses {
  ctx: BaseAudioContext;
  dry: AudioNode;
  reverb: AudioNode;
  noiseBuffer: AudioBuffer;
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 1.5): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createImpulseResponse(ctx: BaseAudioContext, seconds = 2.6, decay = 2.8): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      const raw = (Math.random() * 2 - 1) * env;
      // Filtro passa-baixa suave na cauda para reverb aveludado
      lp = lp * 0.72 + raw * 0.28;
      data[i] = lp * (ch === 0 ? 1 : 0.96);
    }
  }
  return impulse;
}

// Piano de feltro quente (senoidal + triângulo + filtro que fecha suavemente)
function playFeltPiano(
  buses: SynthBuses,
  midi: number,
  start: number,
  duration: number,
  gainAmount = 0.14
): void {
  const { ctx, dry, reverb } = buses;
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const revSend = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, start);
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, start);
  osc2.detune.setValueAtTime(3.5, start);

  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.18, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(2800, freq * 6), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.9), start + Math.max(0.25, duration));
  filter.Q.setValueAtTime(0.7, start);

  const attack = 0.025;
  const release = Math.max(0.35, duration);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + attack);
  env.gain.exponentialRampToValueAtTime(gainAmount * 0.42, start + Math.min(0.45, release * 0.45));
  env.gain.exponentialRampToValueAtTime(0.0001, start + release + 0.55);

  revSend.gain.setValueAtTime(0.55, start);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  osc1.start(start);
  osc2.start(start);
  const stopAt = start + release + 0.6;
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

// Celesta / caixa de música cristalina
function playCelesta(
  buses: SynthBuses,
  midi: number,
  start: number,
  duration: number,
  gainAmount = 0.075
): void {
  const { ctx, dry, reverb } = buses;
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  const env = ctx.createGain();
  const revSend = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, start);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2.756, start);
  g2.gain.setValueAtTime(0.11, start);

  const stopAt = start + Math.max(0.6, duration) + 0.9;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt - 0.05);

  revSend.gain.setValueAtTime(0.82, start);

  osc1.connect(env);
  osc2.connect(g2);
  g2.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  osc1.start(start);
  osc2.start(start);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

// Pad atmosférico suave
function playPadChord(
  buses: SynthBuses,
  midis: number[],
  start: number,
  duration: number,
  gainAmount = 0.045,
  cutoff = 680
): void {
  const { ctx, dry, reverb } = buses;
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const revSend = ctx.createGain();

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff * 0.72, start);
  filter.frequency.linearRampToValueAtTime(cutoff, start + duration * 0.4);
  filter.frequency.linearRampToValueAtTime(cutoff * 0.68, start + duration);
  filter.Q.setValueAtTime(0.5, start);

  const perVoice = gainAmount / Math.max(1, midis.length);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(perVoice * midis.length, start + Math.min(0.65, duration * 0.3));
  env.gain.setValueAtTime(perVoice * midis.length, start + duration * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.7);

  revSend.gain.setValueAtTime(0.7, start);

  filter.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  for (const m of midis) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    const f = midiToFreq(m);
    oscA.frequency.setValueAtTime(f, start);
    oscB.frequency.setValueAtTime(f, start);
    oscA.detune.setValueAtTime(-5, start);
    oscB.detune.setValueAtTime(5, start);

    const vg = ctx.createGain();
    vg.gain.setValueAtTime(1 / Math.max(1, midis.length * 1.4), start);

    oscA.connect(vg);
    oscB.connect(vg);
    vg.connect(filter);

    oscA.start(start);
    oscB.start(start);
    const stopAt = start + duration + 0.75;
    oscA.stop(stopAt);
    oscB.stop(stopAt);
  }
}

// Marimba amadeirada alegre
function playMarimba(
  buses: SynthBuses,
  midi: number,
  start: number,
  gainAmount = 0.13
): void {
  const { ctx, dry, reverb } = buses;
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  const env = ctx.createGain();
  const revSend = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, start);
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 4, start);

  g2.gain.setValueAtTime(0.24, start);
  g2.gain.exponentialRampToValueAtTime(0.001, start + 0.06);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

  revSend.gain.setValueAtTime(0.38, start);

  osc1.connect(env);
  osc2.connect(g2);
  g2.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  osc1.start(start);
  osc2.start(start);
  osc1.stop(start + 0.42);
  osc2.stop(start + 0.1);
}

// Pluck synth brilhante para Energia TnTxk
function playPluck(
  buses: SynthBuses,
  midi: number,
  start: number,
  duration: number,
  gainAmount = 0.1
): void {
  const { ctx, dry, reverb } = buses;
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const revSend = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, start);
  osc2.frequency.setValueAtTime(freq, start);
  osc1.detune.setValueAtTime(-6, start);
  osc2.detune.setValueAtTime(6, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(3400, freq * 7.5), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.6), start + Math.max(0.18, duration));
  filter.Q.setValueAtTime(1.1, start);

  const stopAt = start + Math.max(0.25, duration) + 0.25;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt - 0.02);

  revSend.gain.setValueAtTime(0.42, start);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  osc1.start(start);
  osc2.start(start);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

// Baixo macio
function playBass(
  buses: SynthBuses,
  midi: number,
  start: number,
  duration: number,
  gainAmount = 0.16
): void {
  const { ctx, dry } = buses;
  const freq = midiToFreq(midi);

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, start);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.02);
  env.gain.exponentialRampToValueAtTime(gainAmount * 0.65, start + duration * 0.5);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.12);

  osc.connect(filter);
  filter.connect(env);
  env.connect(dry);

  osc.start(start);
  osc.stop(start + duration + 0.16);
}

// Sinos natalinos / shaker suave
function playShaker(buses: SynthBuses, start: number, gainAmount = 0.028, bright = true): void {
  const { ctx, dry, reverb, noiseBuffer } = buses;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(bright ? 6800 : 4800, start);
  filter.Q.setValueAtTime(bright ? 2.4 : 1.5, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

  const revSend = ctx.createGain();
  revSend.gain.setValueAtTime(0.32, start);

  src.connect(filter);
  filter.connect(env);
  env.connect(dry);
  env.connect(revSend);
  revSend.connect(reverb);

  src.start(start);
  src.stop(start + 0.14);
}

// Bumbo macio (apenas track 3)
function playKick(buses: SynthBuses, start: number, gainAmount = 0.24): void {
  const { ctx, dry } = buses;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(132, start);
  osc.frequency.exponentialRampToValueAtTime(46, start + 0.14);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainAmount, start + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);

  osc.connect(env);
  env.connect(dry);

  osc.start(start);
  osc.stop(start + 0.28);
}

// =========================================================================
// PARTITURAS ORIGINAIS (8 compassos em loop contínuo e natural)
// =========================================================================

function scheduleNeveEmBlocosBeat(buses: SynthBuses, beatIndex: number, t: number, beatSec: number): void {
  // 32 tempos (8 compassos x 4) — Progressão: Fmaj7 | Dm7 | Bbmaj7 | C7sus4 | Fmaj7 | Am7 | Bbmaj7 | C6
  const bar = Math.floor(beatIndex / 4) % 8;
  const beat = beatIndex % 4;

  const chords = [
    ['F3', 'A3', 'C4', 'E4'],
    ['D3', 'F3', 'A3', 'C4'],
    ['Bb2', 'D3', 'F3', 'A3'],
    ['C3', 'F3', 'G3', 'Bb3'],
    ['F3', 'A3', 'C4', 'E4'],
    ['A2', 'C3', 'E3', 'G3'],
    ['Bb2', 'D3', 'F3', 'A3'],
    ['C3', 'E3', 'G3', 'A3'],
  ];
  const basses = ['F2', 'D2', 'Bb1', 'C2', 'F2', 'A1', 'Bb1', 'C2'];

  const chord = chords[bar].map(note);

  // Pad quente em todo início de compasso
  if (beat === 0) {
    playPadChord(buses, chord, t, beatSec * 3.9, 0.055, 620);
    playBass(buses, note(basses[bar]), t, beatSec * 3.4, 0.14);
  }

  // Arpejo suave no piano de feltro (tempos 0, 1.5, 2, 3)
  if (beat === 0) {
    playFeltPiano(buses, chord[0], t, beatSec * 2.2, 0.12);
    playFeltPiano(buses, chord[2], t + beatSec * 0.5, beatSec * 1.9, 0.09);
  } else if (beat === 1) {
    playFeltPiano(buses, chord[3], t, beatSec * 1.8, 0.095);
  } else if (beat === 2) {
    playFeltPiano(buses, chord[1], t, beatSec * 2.0, 0.11);
    playFeltPiano(buses, chord[2], t + beatSec * 0.5, beatSec * 1.6, 0.08);
  } else if (beat === 3) {
    playFeltPiano(buses, chord[3], t, beatSec * 1.5, 0.085);
  }

  // Melodia original em celesta / caixa de música (flocos de neve)
  const melody: Record<string, string | null> = {
    '0:0': 'C5',
    '0:2': 'A4',
    '0:3': 'G4',
    '1:0': 'F4',
    '1:2': 'A4',
    '1:3': 'C5',
    '2:0': 'D5',
    '2:1': 'C5',
    '2:2': 'Bb4',
    '3:0': 'C5',
    '3:2': 'G4',
    '4:0': 'A4',
    '4:1': 'C5',
    '4:2': 'F5',
    '4:3': 'E5',
    '5:0': 'C5',
    '5:2': 'E5',
    '5:3': 'D5',
    '6:0': 'D5',
    '6:2': 'A4',
    '6:3': 'Bb4',
    '7:0': 'C5',
    '7:2': 'G4',
    '7:3': 'A4',
  };
  const m = melody[`${bar}:${beat}`];
  if (m) {
    playCelesta(buses, note(m), t, beatSec * 1.6, 0.072);
  }
  // Brilho extra em oitava alta nos tempos pares do compasso 0 e 4
  if ((bar === 0 || bar === 4) && beat === 3) {
    playCelesta(buses, note('F5'), t + beatSec * 0.5, beatSec * 1.4, 0.048);
  }
  if (bar === 7 && beat === 2) {
    playCelesta(buses, note('E5'), t + beatSec * 0.5, beatSec * 1.6, 0.045);
  }
}

function scheduleVilaDePinheiroBeat(buses: SynthBuses, beatIndex: number, t: number, beatSec: number): void {
  // 8 compassos em G Maior: G | D/F# | Em7 | Cmaj7 | G | Bm7 | Cmaj7 | Dsus4
  const bar = Math.floor(beatIndex / 4) % 8;
  const beat = beatIndex % 4;

  const chords = [
    ['G3', 'B3', 'D4'],
    ['F#3', 'A3', 'D4'],
    ['E3', 'G3', 'B3', 'D4'],
    ['C3', 'E3', 'G3', 'B3'],
    ['G3', 'B3', 'D4'],
    ['B2', 'D3', 'F#3', 'A3'],
    ['C3', 'E3', 'G3', 'B3'],
    ['D3', 'G3', 'A3'],
  ];
  const basses = ['G2', 'F#2', 'E2', 'C2', 'G2', 'B1', 'C2', 'D2'];
  const chord = chords[bar].map(note);

  // Pad leve + baixo saltitante natalino
  if (beat === 0) {
    playPadChord(buses, chord, t, beatSec * 3.8, 0.042, 760);
    playBass(buses, note(basses[bar]), t, beatSec * 1.3, 0.16);
  } else if (beat === 2) {
    playBass(buses, note(basses[bar]) + 7, t, beatSec * 1.2, 0.12);
  }

  // Marimba rítmica aconchegante
  const arpIdx = beat % chord.length;
  playMarimba(buses, chord[arpIdx] + 12, t, 0.115);
  if (beat === 1 || beat === 3) {
    playMarimba(buses, chord[(arpIdx + 1) % chord.length] + 12, t + beatSec * 0.5, 0.075);
  }

  // Sinos natalinos / shaker suave
  playShaker(buses, t + beatSec * 0.5, 0.022, true);
  if (beat === 3) {
    playShaker(buses, t + beatSec * 0.75, 0.017, false);
  }

  // Melodia natalina original em celesta + piano
  const lead: Record<string, string | null> = {
    '0:0': 'D5',
    '0:1': 'E5',
    '0:2': 'G5',
    '1:0': 'F#5',
    '1:2': 'D5',
    '2:0': 'E5',
    '2:1': 'D5',
    '2:2': 'B4',
    '3:0': 'C5',
    '3:2': 'E5',
    '3:3': 'G5',
    '4:0': 'G5',
    '4:1': 'A5',
    '4:2': 'B5',
    '5:0': 'A5',
    '5:2': 'F#5',
    '6:0': 'E5',
    '6:1': 'G5',
    '6:2': 'C5',
    '6:3': 'E5',
    '7:0': 'D5',
    '7:2': 'A4',
    '7:3': 'B4',
  };
  const l = lead[`${bar}:${beat}`];
  if (l) {
    playCelesta(buses, note(l), t, beatSec * 1.1, 0.068);
    if (beat === 0) {
      playFeltPiano(buses, note(l) - 12, t, beatSec * 1.3, 0.085);
    }
  }
}

function scheduleEnergiaTntxkBeat(buses: SynthBuses, beatIndex: number, t: number, beatSec: number): void {
  // 8 compassos em Lá menor épico: Am | Fmaj7 | C | G | Am | Fmaj7 | Dm7 | E7sus4
  const bar = Math.floor(beatIndex / 4) % 8;
  const beat = beatIndex % 4;

  const chords = [
    ['A3', 'C4', 'E4'],
    ['F3', 'A3', 'C4', 'E4'],
    ['C3', 'E3', 'G3'],
    ['G3', 'B3', 'D4'],
    ['A3', 'C4', 'E4'],
    ['F3', 'A3', 'C4', 'E4'],
    ['D3', 'F3', 'A3', 'C4'],
    ['E3', 'A3', 'B3', 'D4'],
  ];
  const basses = ['A1', 'F1', 'C2', 'G1', 'A1', 'F1', 'D2', 'E2'];
  const chord = chords[bar].map(note);

  // Bumbo macio 4x4 + shaker
  playKick(buses, t, beat === 0 ? 0.24 : 0.19);
  playShaker(buses, t + beatSec * 0.5, 0.026, true);

  // Pad no compasso
  if (beat === 0) {
    playPadChord(buses, chord, t, beatSec * 3.9, 0.052, 820);
  }

  // Baixo pulsante em colcheias
  const bNote = note(basses[bar]);
  playBass(buses, bNote, t, beatSec * 0.48, 0.16);
  playBass(buses, bNote + 12, t + beatSec * 0.5, beatSec * 0.42, 0.11);

  // Pluck arpejado enérgico
  playPluck(buses, chord[beat % chord.length], t, beatSec * 0.55, 0.072);
  playPluck(buses, chord[(beat + 1) % chord.length] + 12, t + beatSec * 0.5, beatSec * 0.45, 0.056);

  // Melodia épica e leve
  const lead: Record<string, string | null> = {
    '0:0': 'E5',
    '0:2': 'A5',
    '0:3': 'G5',
    '1:0': 'F5',
    '1:2': 'E5',
    '1:3': 'C5',
    '2:0': 'G5',
    '2:2': 'E5',
    '2:3': 'D5',
    '3:0': 'D5',
    '3:2': 'B4',
    '4:0': 'A5',
    '4:1': 'G5',
    '4:2': 'E5',
    '5:0': 'F5',
    '5:1': 'G5',
    '5:2': 'A5',
    '6:0': 'A5',
    '6:2': 'F5',
    '6:3': 'D5',
    '7:0': 'E5',
    '7:2': 'B4',
    '7:3': 'D5',
  };
  const l = lead[`${bar}:${beat}`];
  if (l) {
    playCelesta(buses, note(l), t, beatSec * 0.95, 0.068);
  }
}

function scheduleTrackBeat(
  trackId: TntxkTrack['id'],
  buses: SynthBuses,
  beatIndex: number,
  time: number,
  beatSec: number
): void {
  if (trackId === 'neve_em_blocos') {
    scheduleNeveEmBlocosBeat(buses, beatIndex, time, beatSec);
  } else if (trackId === 'vila_de_pinheiro') {
    scheduleVilaDePinheiroBeat(buses, beatIndex, time, beatSec);
  } else {
    scheduleEnergiaTntxkBeat(buses, beatIndex, time, beatSec);
  }
}

// =========================================================================
// MOTOR DE REPRODUÇÃO AO VIVO (Singleton compartilhado entre todas as abas)
// =========================================================================

export interface PlayerSnapshot {
  isPlaying: boolean;
  trackIndex: number;
  volume: number;
  muted: boolean;
  elapsedSec: number;
  loopDurationSec: number;
}

class TntxkMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private buses: SynthBuses | null = null;

  private isPlaying = false;
  private trackIndex = 0;
  private volume = 0.55;
  private muted = false;

  private timerId: number | null = null;
  private nextBeatTime = 0;
  private currentBeat = 0;
  private startedAt = 0;
  private elapsedBeforePause = 0;
  private listeners = new Set<(snap: PlayerSnapshot) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedVol = parseFloat(localStorage.getItem('tntxk_music_volume') || '');
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.volume = savedVol;
        }
        const savedIdx = parseInt(localStorage.getItem('tntxk_music_track') || '', 10);
        if (Number.isFinite(savedIdx) && savedIdx >= 0 && savedIdx < TNTXK_TRACKS.length) {
          this.trackIndex = savedIdx;
        }
      } catch {
        // Ignora falhas de localStorage
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
    compressor.attack.setValueAtTime(0.015, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, ctx.currentTime);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.78;

    const reverbNode = ctx.createConvolver();
    reverbNode.buffer = createImpulseResponse(ctx, 2.6, 2.9);
    const reverbGain = ctx.createGain();
    reverbGain.gain.setValueAtTime(0.42, ctx.currentTime);

    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(0.92, ctx.currentTime);

    dryGain.connect(compressor);
    reverbNode.connect(reverbGain);
    reverbGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.analyser = analyser;
    this.buses = {
      ctx,
      dry: dryGain,
      reverb: reverbNode,
      noiseBuffer: createNoiseBuffer(ctx, 1.2),
    };
    return ctx;
  }

  public getCurrentTrack(): TntxkTrack {
    return TNTXK_TRACKS[this.trackIndex] || TNTXK_TRACKS[0];
  }

  public getLoopDurationSec(track = this.getCurrentTrack()): number {
    return (track.bars * track.beatsPerBar * 60) / track.bpm;
  }

  public getSnapshot(): PlayerSnapshot {
    const track = this.getCurrentTrack();
    const loopDurationSec = this.getLoopDurationSec(track);
    let elapsedSec = this.elapsedBeforePause;
    if (this.isPlaying && this.ctx) {
      elapsedSec = (this.elapsedBeforePause + (this.ctx.currentTime - this.startedAt)) % loopDurationSec;
    }
    return {
      isPlaying: this.isPlaying,
      trackIndex: this.trackIndex,
      volume: this.volume,
      muted: this.muted,
      elapsedSec: Math.max(0, elapsedSec),
      loopDurationSec,
    };
  }

  public subscribe(fn: (snap: PlayerSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public getFrequencyBars(count = 12): number[] {
    if (!this.analyser || !this.isPlaying) {
      return new Array(count).fill(0);
    }
    const raw = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(raw);
    const out: number[] = [];
    const step = Math.max(1, Math.floor((raw.length * 0.72) / count));
    for (let i = 0; i < count; i += 1) {
      const val = raw[Math.min(raw.length - 1, i * step)] ?? 0;
      out.push(val / 255);
    }
    return out;
  }

  private startScheduler(): void {
    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || !this.buses) return;
      const track = this.getCurrentTrack();
      const beatSec = 60 / track.bpm;
      const lookahead = 0.14;
      while (this.nextBeatTime < this.ctx.currentTime + lookahead) {
        scheduleTrackBeat(track.id, this.buses, this.currentBeat, this.nextBeatTime, beatSec);
        this.nextBeatTime += beatSec;
        this.currentBeat = (this.currentBeat + 1) % (track.bars * track.beatsPerBar);
      }
      this.emit();
    }, 55);
  }

  public async play(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => undefined);
    }
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.startedAt = ctx.currentTime;
    this.nextBeatTime = ctx.currentTime + 0.05;
    this.startScheduler();
    this.emit();
  }

  public pause(): void {
    if (!this.isPlaying) return;
    if (this.ctx) {
      const loopDur = this.getLoopDurationSec();
      this.elapsedBeforePause = (this.elapsedBeforePause + (this.ctx.currentTime - this.startedAt)) % loopDur;
    }
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.emit();
  }

  public togglePlay(): void {
    if (this.isPlaying) {
      this.pause();
    } else {
      void this.play();
    }
  }

  public selectTrack(index: number, autoPlay = true): void {
    const wrapped = ((index % TNTXK_TRACKS.length) + TNTXK_TRACKS.length) % TNTXK_TRACKS.length;
    this.trackIndex = wrapped;
    this.currentBeat = 0;
    this.elapsedBeforePause = 0;
    try {
      localStorage.setItem('tntxk_music_track', String(wrapped));
    } catch {
      // ignore
    }
    if (this.ctx) {
      this.startedAt = this.ctx.currentTime;
      this.nextBeatTime = this.ctx.currentTime + 0.06;
    }
    if (autoPlay && !this.isPlaying) {
      void this.play();
    } else {
      this.emit();
    }
  }

  public nextTrack(): void {
    this.selectTrack(this.trackIndex + 1, this.isPlaying);
  }

  public prevTrack(): void {
    this.selectTrack(this.trackIndex - 1, this.isPlaying);
  }

  public setVolume(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.volume = clamped;
    if (clamped > 0 && this.muted) this.muted = false;
    try {
      localStorage.setItem('tntxk_music_volume', String(clamped));
    } catch {
      // ignore
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }
}

export const tntxkMusicEngine = new TntxkMusicEngine();

// =========================================================================
// EXPORTAÇÃO REAL EM .WAV ESTÉREO 16-BIT PCM (2 loops completos)
// =========================================================================

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch += 1) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderTrackToWavBlob(track: TntxkTrack, loops = 2): Promise<Blob> {
  const sampleRate = 44100;
  const beatSec = 60 / track.bpm;
  const totalBeats = track.bars * track.beatsPerBar * loops;
  const tailSec = 2.6;
  const totalSec = totalBeats * beatSec + tailSec;
  const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * totalSec), sampleRate);

  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, 0);
  compressor.knee.setValueAtTime(18, 0);
  compressor.ratio.setValueAtTime(3.2, 0);

  const master = offline.createGain();
  master.gain.setValueAtTime(0.85, 0);
  // Fade-out suave no final do arquivo .wav
  master.gain.setValueAtTime(0.85, Math.max(0, totalSec - 2.4));
  master.gain.linearRampToValueAtTime(0.0001, totalSec);

  const reverbNode = offline.createConvolver();
  reverbNode.buffer = createImpulseResponse(offline, 2.5, 2.8);
  const reverbGain = offline.createGain();
  reverbGain.gain.setValueAtTime(0.42, 0);

  const dryGain = offline.createGain();
  dryGain.gain.setValueAtTime(0.92, 0);

  dryGain.connect(compressor);
  reverbNode.connect(reverbGain);
  reverbGain.connect(compressor);
  compressor.connect(master);
  master.connect(offline.destination);

  const buses: SynthBuses = {
    ctx: offline,
    dry: dryGain,
    reverb: reverbNode,
    noiseBuffer: createNoiseBuffer(offline, 1.2),
  };

  for (let b = 0; b < totalBeats; b += 1) {
    scheduleTrackBeat(track.id, buses, b, 0.05 + b * beatSec, beatSec);
  }

  const rendered = await offline.startRendering();
  return audioBufferToWavBlob(rendered);
}
