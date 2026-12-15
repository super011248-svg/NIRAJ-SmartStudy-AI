/**
 * Loud, Crisp, Student-Friendly Pomodoro Alarm Music & Pro Ambient Focus Soundscape Engine.
 * Zero external MP3 dependencies — pure Web Audio API with DynamicsCompressor mastering
 * so completion music sounds genuinely loud, clear, and uplifting on both mobile and desktop.
 */

export type AlarmTuneId =
  | 'victory_chime'
  | 'campus_bell'
  | 'bollywood_bells'
  | 'piano_celebration'
  | 'champion_anthem';

export type AmbientSoundId = 'none' | 'lofi_pad' | 'study_rain' | 'alpha_hum';

export interface AlarmTuneSpec {
  id: AlarmTuneId;
  name: string;
  subtitle: string;
  tier: 'free' | 'plus';
}

export interface AmbientSoundSpec {
  id: AmbientSoundId;
  name: string;
  subtitle: string;
}

export const ALARM_TUNES: AlarmTuneSpec[] = [
  {
    id: 'victory_chime',
    name: 'Victory Sunrise Fanfare',
    subtitle: 'Loud bright bell & piano celebration',
    tier: 'free',
  },
  {
    id: 'campus_bell',
    name: 'Bright Study Bell',
    subtitle: 'Crisp sparkling marimba & chime melody',
    tier: 'free',
  },
  {
    id: 'bollywood_bells',
    name: 'Bhupali Morning Melody',
    subtitle: 'Uplifting Indian pentatonic festive bells',
    tier: 'plus',
  },
  {
    id: 'piano_celebration',
    name: 'Grand Piano Celebration',
    subtitle: 'Rich multi-octave motivational chord melody',
    tier: 'plus',
  },
  {
    id: 'champion_anthem',
    name: 'Champion Study Anthem',
    subtitle: 'Energetic synth fanfare for exam wins',
    tier: 'plus',
  },
];

export const AMBIENT_SOUNDS: AmbientSoundSpec[] = [
  { id: 'none', name: 'Silent Focus', subtitle: 'No background sound' },
  { id: 'lofi_pad', name: 'Warm Lo-Fi Pad', subtitle: 'Soft calming D-major harmonic pad' },
  { id: 'study_rain', name: 'Gentle Study Rain', subtitle: 'Filtered soft rain ambience' },
  { id: 'alpha_hum', name: 'Deep Alpha Focus', subtitle: 'Smooth 432Hz calm focus drone' },
];

interface NoteEvent {
  freq: number;
  t: number; // start offset in seconds
  dur: number;
  vol?: number;
  wave?: OscillatorType;
  harmonyFreq?: number;
}

const TUNE_SEQUENCES: Record<AlarmTuneId, { durationSec: number; notes: NoteEvent[] }> = {
  victory_chime: {
    durationSec: 3.4,
    notes: [
      { freq: 523.25, harmonyFreq: 261.63, t: 0.0, dur: 0.34, vol: 0.9, wave: 'triangle' }, // C5
      { freq: 659.25, harmonyFreq: 329.63, t: 0.22, dur: 0.34, vol: 0.95, wave: 'triangle' }, // E5
      { freq: 783.99, harmonyFreq: 392.0, t: 0.44, dur: 0.42, vol: 1.0, wave: 'triangle' }, // G5
      { freq: 1046.5, harmonyFreq: 523.25, t: 0.72, dur: 0.65, vol: 1.0, wave: 'triangle' }, // C6
      { freq: 880.0, harmonyFreq: 440.0, t: 1.28, dur: 0.32, vol: 0.9, wave: 'triangle' }, // A5
      { freq: 987.77, harmonyFreq: 493.88, t: 1.54, dur: 0.32, vol: 0.95, wave: 'triangle' }, // B5
      { freq: 1046.5, harmonyFreq: 523.25, t: 1.82, dur: 0.55, vol: 1.0, wave: 'triangle' }, // C6
      { freq: 1318.51, harmonyFreq: 659.25, t: 2.15, dur: 0.95, vol: 1.0, wave: 'sine' }, // E6
    ],
  },
  campus_bell: {
    durationSec: 3.2,
    notes: [
      { freq: 587.33, harmonyFreq: 293.66, t: 0.0, dur: 0.26, vol: 0.95, wave: 'triangle' }, // D5
      { freq: 739.99, harmonyFreq: 369.99, t: 0.2, dur: 0.26, vol: 0.95, wave: 'triangle' }, // F#5
      { freq: 880.0, harmonyFreq: 440.0, t: 0.4, dur: 0.36, vol: 1.0, wave: 'triangle' }, // A5
      { freq: 1174.66, harmonyFreq: 587.33, t: 0.68, dur: 0.52, vol: 1.0, wave: 'sine' }, // D6
      { freq: 880.0, harmonyFreq: 440.0, t: 1.2, dur: 0.26, vol: 0.9, wave: 'triangle' }, // A5
      { freq: 987.77, harmonyFreq: 493.88, t: 1.44, dur: 0.26, vol: 0.95, wave: 'triangle' }, // B5
      { freq: 1174.66, harmonyFreq: 587.33, t: 1.72, dur: 0.45, vol: 1.0, wave: 'triangle' }, // D6
      { freq: 1479.98, harmonyFreq: 739.99, t: 2.05, dur: 0.95, vol: 0.95, wave: 'sine' }, // F#6
    ],
  },
  bollywood_bells: {
    // Raag Bhupali (C - D - E - G - A - C') — uplifting Indian morning melody
    durationSec: 3.5,
    notes: [
      { freq: 523.25, harmonyFreq: 261.63, t: 0.0, dur: 0.28, vol: 0.92, wave: 'triangle' }, // Sa
      { freq: 587.33, harmonyFreq: 293.66, t: 0.24, dur: 0.28, vol: 0.92, wave: 'triangle' }, // Re
      { freq: 659.25, harmonyFreq: 329.63, t: 0.48, dur: 0.34, vol: 0.98, wave: 'triangle' }, // Ga
      { freq: 783.99, harmonyFreq: 392.0, t: 0.78, dur: 0.38, vol: 1.0, wave: 'triangle' }, // Pa
      { freq: 880.0, harmonyFreq: 440.0, t: 1.12, dur: 0.34, vol: 0.96, wave: 'triangle' }, // Dha
      { freq: 1046.5, harmonyFreq: 523.25, t: 1.44, dur: 0.52, vol: 1.0, wave: 'sine' }, // Sa'
      { freq: 880.0, harmonyFreq: 440.0, t: 1.94, dur: 0.24, vol: 0.9, wave: 'triangle' }, // Dha
      { freq: 783.99, harmonyFreq: 392.0, t: 2.18, dur: 0.26, vol: 0.92, wave: 'triangle' }, // Pa
      { freq: 1046.5, harmonyFreq: 523.25, t: 2.46, dur: 0.85, vol: 1.0, wave: 'triangle' }, // Sa'
    ],
  },
  piano_celebration: {
    durationSec: 3.6,
    notes: [
      { freq: 349.23, harmonyFreq: 523.25, t: 0.0, dur: 0.55, vol: 0.9, wave: 'triangle' }, // F4+C5
      { freq: 440.0, harmonyFreq: 659.25, t: 0.12, dur: 0.55, vol: 0.9, wave: 'sine' }, // A4+E5
      { freq: 392.0, harmonyFreq: 587.33, t: 0.75, dur: 0.55, vol: 0.95, wave: 'triangle' }, // G4+D5
      { freq: 493.88, harmonyFreq: 783.99, t: 0.87, dur: 0.55, vol: 0.95, wave: 'sine' }, // B4+G5
      { freq: 523.25, harmonyFreq: 659.25, t: 1.5, dur: 0.45, vol: 1.0, wave: 'triangle' }, // C5+E5
      { freq: 783.99, harmonyFreq: 1046.5, t: 1.85, dur: 0.45, vol: 1.0, wave: 'triangle' }, // G5+C6
      { freq: 1318.51, harmonyFreq: 1046.5, t: 2.25, dur: 1.15, vol: 1.0, wave: 'sine' }, // E6+C6
    ],
  },
  champion_anthem: {
    durationSec: 3.5,
    notes: [
      { freq: 440.0, harmonyFreq: 220.0, t: 0.0, dur: 0.24, vol: 0.95, wave: 'sawtooth' }, // A4
      { freq: 554.37, harmonyFreq: 277.18, t: 0.22, dur: 0.24, vol: 0.95, wave: 'sawtooth' }, // C#5
      { freq: 659.25, harmonyFreq: 329.63, t: 0.44, dur: 0.36, vol: 1.0, wave: 'triangle' }, // E5
      { freq: 880.0, harmonyFreq: 440.0, t: 0.78, dur: 0.48, vol: 1.0, wave: 'triangle' }, // A5
      { freq: 783.99, harmonyFreq: 392.0, t: 1.32, dur: 0.24, vol: 0.92, wave: 'triangle' }, // G5
      { freq: 880.0, harmonyFreq: 440.0, t: 1.58, dur: 0.28, vol: 0.98, wave: 'triangle' }, // A5
      { freq: 1108.73, harmonyFreq: 554.37, t: 1.88, dur: 0.42, vol: 1.0, wave: 'triangle' }, // C#6
      { freq: 1318.51, harmonyFreq: 880.0, t: 2.28, dur: 1.0, vol: 1.0, wave: 'sine' }, // E6
    ],
  },
};

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

class PomodoroAudioEngine {
  private alarmCtx: AudioContext | null = null;
  private alarmTimers: number[] = [];
  private isAlarmPlaying = false;
  private onAlarmStopCallback: (() => void) | null = null;

  private ambientCtx: AudioContext | null = null;
  private ambientGain: GainNode | null = null;
  private currentAmbient: AmbientSoundId = 'none';

  private schedulePhrase(ctx: AudioContext, dest: AudioNode, tuneId: AlarmTuneId, baseOffset: number) {
    const seq = TUNE_SEQUENCES[tuneId] || TUNE_SEQUENCES.victory_chime;
    const now = ctx.currentTime + baseOffset;

    for (const note of seq.notes) {
      const start = now + note.t;
      const dur = note.dur;
      const peak = (note.vol ?? 0.9) * 0.42;

      // Primary bright musical voice
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = note.wave || 'triangle';
      osc.frequency.setValueAtTime(note.freq, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(note.wave === 'sawtooth' ? 2800 : 5200, start);
      filter.Q.setValueAtTime(1.1, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak * 0.42), start + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + dur + 0.12);

      // Warm octave harmony layer for fullness & loudness on phone speakers
      if (note.harmonyFreq) {
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(note.harmonyFreq, start);
        subGain.gain.setValueAtTime(0.0001, start);
        subGain.gain.linearRampToValueAtTime(peak * 0.55, start + 0.02);
        subGain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.06);
        subOsc.connect(subGain);
        subGain.connect(dest);
        subOsc.start(start);
        subOsc.stop(start + dur + 0.1);
      }

      // Crisp sparkling bell harmonic (2x octave shimmer)
      const bellOsc = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(Math.min(4200, note.freq * 2), start);
      bellGain.gain.setValueAtTime(0.0001, start);
      bellGain.gain.linearRampToValueAtTime(peak * 0.24, start + 0.008);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.28, dur * 0.65));
      bellOsc.connect(bellGain);
      bellGain.connect(dest);
      bellOsc.start(start);
      bellOsc.stop(start + Math.min(0.32, dur * 0.72));
    }
  }

  public playAlarm(
    tuneId: AlarmTuneId,
    options?: { volume?: number; repeatCount?: number; onEnded?: () => void }
  ): void {
    this.stopAlarm();
    const ctx = createAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const volume = Math.max(0.15, Math.min(1, options?.volume ?? 0.92));
    const repeats = Math.max(1, Math.min(4, options?.repeatCount ?? 3));

    // Master bus with DynamicsCompressor for loud, distortion-free playback on phones
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 1.15, ctx.currentTime);

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    this.alarmCtx = ctx;
    this.isAlarmPlaying = true;
    this.onAlarmStopCallback = options?.onEnded || null;

    const seq = TUNE_SEQUENCES[tuneId] || TUNE_SEQUENCES.victory_chime;
    const phraseGap = 0.45;
    const totalMs = Math.ceil((repeats * (seq.durationSec + phraseGap) + 0.4) * 1000);

    for (let i = 0; i < repeats; i++) {
      const offset = 0.04 + i * (seq.durationSec + phraseGap);
      this.schedulePhrase(ctx, masterGain, tuneId, offset);
    }

    const endTimer = window.setTimeout(() => {
      const cb = this.onAlarmStopCallback;
      this.stopAlarm();
      if (cb) cb();
    }, totalMs);
    this.alarmTimers.push(endTimer);
  }

  public previewTune(tuneId: AlarmTuneId, volume = 0.88): void {
    this.playAlarm(tuneId, { volume, repeatCount: 1 });
  }

  public stopAlarm(): void {
    for (const id of this.alarmTimers) {
      window.clearTimeout(id);
    }
    this.alarmTimers = [];
    this.isAlarmPlaying = false;
    this.onAlarmStopCallback = null;
    if (this.alarmCtx) {
      try {
        this.alarmCtx.close().catch(() => {});
      } catch {
        // ignore
      }
      this.alarmCtx = null;
    }
  }

  public getAlarmPlaying(): boolean {
    return this.isAlarmPlaying;
  }

  public startAmbient(soundId: AmbientSoundId, volume = 0.25): void {
    if (soundId === 'none') {
      this.stopAmbient();
      return;
    }
    if (this.currentAmbient === soundId && this.ambientCtx && this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(
        Math.max(0.04, Math.min(0.45, volume)),
        this.ambientCtx.currentTime,
        0.15
      );
      return;
    }

    this.stopAmbient();
    const ctx = createAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.05, Math.min(0.35, volume)), ctx.currentTime + 1.2);
    master.connect(ctx.destination);

    if (soundId === 'study_rain') {
      // Soft filtered pink/brown noise rain loop
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= 2.4;
      }
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(750, ctx.currentTime);
      bandpass.Q.setValueAtTime(0.65, ctx.currentTime);

      whiteNoise.connect(bandpass);
      bandpass.connect(master);
      whiteNoise.start();
    } else if (soundId === 'lofi_pad') {
      // Gentle warm Dmaj9 chord pad
      const freqs = [146.83, 220.0, 277.18, 329.63]; // D3, A3, C#4, E4
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(620, ctx.currentTime);
      lowpass.connect(master);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        g.gain.setValueAtTime(0.18, ctx.currentTime);
        osc.connect(g);
        g.connect(lowpass);
        osc.start();
      });
    } else if (soundId === 'alpha_hum') {
      // Smooth 432Hz + 216Hz warm study focus hum
      [216, 432].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        g.gain.setValueAtTime(i === 0 ? 0.28 : 0.12, ctx.currentTime);
        osc.connect(g);
        g.connect(master);
        osc.start();
      });
    }

    this.ambientCtx = ctx;
    this.ambientGain = master;
    this.currentAmbient = soundId;
  }

  public stopAmbient(): void {
    this.currentAmbient = 'none';
    if (this.ambientCtx) {
      try {
        this.ambientCtx.close().catch(() => {});
      } catch {
        // ignore
      }
      this.ambientCtx = null;
      this.ambientGain = null;
    }
  }
}

export const pomodoroAudio = new PomodoroAudioEngine();
