// Royal Cinematic VIP Studio Intro Music + Guaranteed Studio Welcome Voice ("NIRAJ SmartStudy AI")
// Fixed for React StrictMode, Mobile Autoplay Policies, and Dual-Engine Voice (Gemini Studio TTS + Browser Speech Fallback).

const SPLASH_SOUND_STORAGE_KEY = 'niraj_splash_sound_enabled_v1';
const UI_LANG_STORAGE_KEY = 'appLanguage';
const VOICE_CLIP_CACHE_PREFIX = 'niraj_splash_tts_wav_v1_';

let sharedAudioCtx: AudioContext | null = null;
let cachedReverbBuffer: AudioBuffer | null = null;
let activeMasterGain: GainNode | null = null;
let activeVoiceSource: AudioBufferSourceNode | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let splashVoiceTimer: number | null = null;
let splashVoiceEndTimer: number | null = null;
let playbackGeneration = 0;

let cachedSpeechVoices: SpeechSynthesisVoice[] = [];
let voiceListenerAttached = false;
const memoryAudioBufferCache = new Map<string, AudioBuffer>();
const pendingTtsFetches = new Map<string, Promise<ArrayBuffer | null>>();

function preloadSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const current = window.speechSynthesis.getVoices();
    if (current && current.length > 0) {
      cachedSpeechVoices = current;
    }
    if (!voiceListenerAttached) {
      voiceListenerAttached = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        try {
          const updated = window.speechSynthesis.getVoices();
          if (updated && updated.length > 0) {
            cachedSpeechVoices = updated;
          }
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }
  return cachedSpeechVoices;
}

if (typeof window !== 'undefined') {
  preloadSpeechVoices();
}

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
    cachedReverbBuffer = null;
    memoryAudioBufferCache.clear();
  }
  return sharedAudioCtx;
}

/**
 * Call synchronously inside a user tap/click handler to immediately unlock Web Audio & SpeechSynthesis
 * on mobile Chrome, Android WebView, and iOS Safari.
 */
export function unlockSplashAudioSynchronously(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      void ctx.resume();
    } catch {
      // ignore
    }
  }
  if (ctx && ctx.state === 'running') {
    try {
      // Play a 1-sample silent buffer to guarantee hardware audio unlock on iOS/Android
      const buffer = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
  }
  preloadSpeechVoices();
}

function getWarmHallReverb(ctx: AudioContext): AudioBuffer {
  if (cachedReverbBuffer && cachedReverbBuffer.sampleRate === ctx.sampleRate) {
    return cachedReverbBuffer;
  }
  const sampleRate = ctx.sampleRate;
  const durationSec = 2.1;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    const preDelaySamples = Math.floor(sampleRate * (ch === 0 ? 0.014 : 0.022));
    for (let i = 0; i < length; i++) {
      if (i < preDelaySamples) {
        channelData[i] = 0;
        continue;
      }
      const progress = (i - preDelaySamples) / (length - preDelaySamples);
      const envelope =
        Math.pow(1 - progress, 2.55) * Math.min(1, (i - preDelaySamples) / (sampleRate * 0.02));
      const white = Math.random() * 2 - 1;
      lp = lp * 0.74 + white * 0.26;
      channelData[i] = lp * envelope;
    }
  }

  cachedReverbBuffer = impulse;
  return impulse;
}

function connectWithPan(
  ctx: AudioContext,
  source: AudioNode,
  dest: AudioNode,
  panValue: number
): void {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panValue)), ctx.currentTime);
    source.connect(panner);
    panner.connect(dest);
  } else {
    source.connect(dest);
  }
}

export function isSplashSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(SPLASH_SOUND_STORAGE_KEY);
    return raw === null ? true : raw !== 'false';
  } catch {
    return true;
  }
}

export function setSplashSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SPLASH_SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage quota errors
  }
}

function shouldPreferHindiSplashVoice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const uiLang = (localStorage.getItem(UI_LANG_STORAGE_KEY) || '').trim().toLowerCase();
    if (!uiLang) return false;
    const hindiFamily = [
      'hindi',
      'hinglish',
      'bhojpuri',
      'marathi',
      'maithili',
      'sanskrit',
      'nepali',
      'haryanvi',
      'rajasthani',
      'awadhi',
    ];
    return hindiFamily.some((lang) => uiLang.includes(lang));
  } catch {
    return false;
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Fetches (and caches) a studio-grade welcome voice WAV clip via /api/gemini/speech
 * so playback works through Web Audio API even on browsers/iframes where speechSynthesis is silent.
 */
async function fetchStudioWelcomeVoiceBytes(isHindi: boolean): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined') return null;
  const langKey = isHindi ? 'hi' : 'en';
  const cacheKey = `${VOICE_CLIP_CACHE_PREFIX}${langKey}`;

  try {
    const cachedB64 = sessionStorage.getItem(cacheKey);
    if (cachedB64) {
      return base64ToArrayBuffer(cachedB64);
    }
  } catch {
    // ignore storage errors
  }

  const existing = pendingTtsFetches.get(langKey);
  if (existing) return existing;

  const text = isHindi
    ? 'नीरज स्मार्ट स्टडी ए आई में आपका स्वागत है'
    : 'Welcome to Neeraj SmartStudy AI';
  const style = isHindi
    ? 'Warm, proud, clear Indian studio welcome voice'
    : 'Warm, confident, friendly studio welcome voice';

  const fetchPromise = (async (): Promise<ArrayBuffer | null> => {
    // Play the official studio-mastered REAL Founder welcome voice instantly for Hindi launches
    if (isHindi) {
      try {
        const directRes = await fetch('/assets/voices/niraj_founder_real_welcome.mp3', {
          cache: 'force-cache',
        });
        if (directRes.ok) {
          const buf = await directRes.arrayBuffer();
          if (buf.byteLength > 2000) return buf;
        }
      } catch {
        // Fall through to studio TTS
      }
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3200);
    try {
      const res = await fetch('/api/gemini/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: 'Kore', style }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data && typeof data.audio === 'string' && data.audio.length > 100) {
        try {
          sessionStorage.setItem(cacheKey, data.audio);
        } catch {
          // ignore sessionStorage quota
        }
        return base64ToArrayBuffer(data.audio);
      }
      return null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timeoutId);
      pendingTtsFetches.delete(langKey);
    }
  })();

  pendingTtsFetches.set(langKey, fetchPromise);
  return fetchPromise;
}

function pickStudioSplashVoice(
  voices: SpeechSynthesisVoice[],
  preferHindi: boolean
): { voice: SpeechSynthesisVoice | null; isHindi: boolean } {
  if (!voices.length) return { voice: null, isHindi: preferHindi };

  const hindiPreferredHints = [
    'google हिन्दी',
    'microsoft swara',
    'swara',
    'lekha',
    'madhur',
    'kalpana',
    'hemant',
  ];
  const indianEnglishHints = [
    'microsoft neerja',
    'neerja',
    'heera',
    'raveena',
    'aditi',
    'prabhat',
    'google uk english female',
    'samantha',
    'aria',
    'zira',
  ];

  if (preferHindi) {
    for (const hint of hindiPreferredHints) {
      const match = voices.find((v) => v.name.toLowerCase().includes(hint));
      if (match) return { voice: match, isHindi: true };
    }
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiVoice) return { voice: hiVoice, isHindi: true };
  }

  for (const hint of indianEnglishHints) {
    const match = voices.find((v) => v.name.toLowerCase().includes(hint));
    if (match) {
      return { voice: match, isHindi: match.lang.toLowerCase().startsWith('hi') };
    }
  }

  const enInVoice = voices.find((v) => v.lang.toLowerCase() === 'en-in');
  if (enInVoice) return { voice: enInVoice, isHindi: false };

  const hiFallback = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
  if (hiFallback) return { voice: hiFallback, isHindi: true };

  const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (enVoice) return { voice: enVoice, isHindi: false };

  return { voice: voices[0] || null, isHindi: preferHindi };
}

function speakWithBrowserSpeech(
  gen: number,
  preferHindi: boolean,
  onVoiceStateChange?: (speaking: boolean) => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (gen !== playbackGeneration) return;

  try {
    const synth = window.speechSynthesis;
    const liveVoices = synth.getVoices();
    const voices = liveVoices && liveVoices.length > 0 ? liveVoices : cachedSpeechVoices;
    const { voice, isHindi } = pickStudioSplashVoice(voices, preferHindi);

    const spokenText = isHindi
      ? 'नीरज स्मार्ट स्टडी ए आई में आपका स्वागत है'
      : 'Welcome to Neeraj SmartStudy AI';

    const utt = new SpeechSynthesisUtterance(spokenText);
    utt.lang = isHindi ? 'hi-IN' : 'en-IN';
    if (voice) utt.voice = voice;
    utt.pitch = isHindi ? 1.06 : 1.04;
    utt.rate = isHindi ? 0.96 : 0.95;
    utt.volume = 1.0;

    utt.onstart = () => {
      if (gen === playbackGeneration) onVoiceStateChange?.(true);
    };
    utt.onend = () => {
      if (gen === playbackGeneration) {
        activeUtterance = null;
        onVoiceStateChange?.(false);
      }
    };
    utt.onerror = () => {
      if (gen === playbackGeneration) {
        activeUtterance = null;
        onVoiceStateChange?.(false);
      }
    };

    // Keep strong reference so Chrome GC does not drop utterance mid-speech
    activeUtterance = utt;

    const triggerSpeak = () => {
      if (gen !== playbackGeneration) return;
      onVoiceStateChange?.(true);
      synth.speak(utt);
    };

    // Only cancel if already speaking/pending, with a short micro-delay to avoid Chrome's cancel-drop bug
    if (synth.speaking || synth.pending) {
      synth.cancel();
      window.setTimeout(triggerSpeak, 40);
    } else {
      triggerSpeak();
    }

    if (splashVoiceEndTimer !== null) {
      window.clearTimeout(splashVoiceEndTimer);
    }
    splashVoiceEndTimer = window.setTimeout(() => {
      splashVoiceEndTimer = null;
      if (gen === playbackGeneration) {
        onVoiceStateChange?.(false);
      }
    }, 2600);
  } catch {
    if (gen === playbackGeneration) onVoiceStateChange?.(false);
  }
}

async function playStudioOrFallbackVoice(
  ctx: AudioContext,
  gen: number,
  preferHindi: boolean,
  voiceDestination: AudioNode,
  prefetchedBytesPromise: Promise<ArrayBuffer | null>,
  onVoiceStateChange?: (speaking: boolean) => void
): Promise<void> {
  if (gen !== playbackGeneration) return;
  const langKey = preferHindi ? 'hi' : 'en';

  try {
    let decoded = memoryAudioBufferCache.get(langKey) || null;
    if (!decoded) {
      // Wait briefly for the prefetched studio WAV clip; fall back immediately if not ready yet
      const bytes = await Promise.race<ArrayBuffer | null>([
        prefetchedBytesPromise,
        new Promise((resolve) => window.setTimeout(() => resolve(null), 550)),
      ]);
      if (gen !== playbackGeneration) return;
      if (bytes && bytes.byteLength > 100) {
        decoded = await ctx.decodeAudioData(bytes.slice(0));
        memoryAudioBufferCache.set(langKey, decoded);
      }
    }

    if (gen !== playbackGeneration) return;

    if (decoded && ctx.state === 'running') {
      const src = ctx.createBufferSource();
      src.buffer = decoded;

      // Clean, distortion-free vocal chain (removes speaker-rattling sub-rumble & harsh sibilance)
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(95, ctx.currentTime);
      hp.Q.setValueAtTime(0.7, ctx.currentTime);

      const deHarsh = ctx.createBiquadFilter();
      deHarsh.type = 'peaking';
      deHarsh.frequency.setValueAtTime(4200, ctx.currentTime);
      deHarsh.Q.setValueAtTime(1.5, ctx.currentTime);
      deHarsh.gain.setValueAtTime(-1.8, ctx.currentTime);

      const vGain = ctx.createGain();
      // Safe headroom (0.86 instead of 1.18) so spoken voice NEVER clips on mobile speakers
      vGain.gain.setValueAtTime(0.86, ctx.currentTime);

      src.connect(hp);
      hp.connect(deHarsh);
      deHarsh.connect(vGain);
      vGain.connect(voiceDestination);

      activeVoiceSource = src;
      onVoiceStateChange?.(true);

      src.onended = () => {
        if (activeVoiceSource === src) activeVoiceSource = null;
        if (gen === playbackGeneration) {
          onVoiceStateChange?.(false);
        }
      };

      src.start(0);
      return;
    }
  } catch {
    // Gracefully fall back to browser speechSynthesis below
  }

  speakWithBrowserSpeech(gen, preferHindi, onVoiceStateChange);
}

/**
 * Smoothly fades out the intro music and cancels the spoken welcome voice immediately.
 */
export function stopSplashOpeningMusic(): void {
  playbackGeneration += 1;

  if (typeof window !== 'undefined') {
    if (splashVoiceTimer !== null) {
      window.clearTimeout(splashVoiceTimer);
      splashVoiceTimer = null;
    }
    if (splashVoiceEndTimer !== null) {
      window.clearTimeout(splashVoiceEndTimer);
      splashVoiceEndTimer = null;
    }
    if ('speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    }
  }

  activeUtterance = null;

  if (activeVoiceSource) {
    try {
      activeVoiceSource.stop();
      activeVoiceSource.disconnect();
    } catch {
      // ignore
    }
    activeVoiceSource = null;
  }

  if (!sharedAudioCtx || !activeMasterGain) return;
  try {
    const now = sharedAudioCtx.currentTime;
    activeMasterGain.gain.cancelScheduledValues(now);
    activeMasterGain.gain.setValueAtTime(Math.max(0.0001, activeMasterGain.gain.value), now);
    activeMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    activeMasterGain = null;
  } catch {
    activeMasterGain = null;
  }
}

/**
 * Creates a transparent anti-clipping safety ceiling curve so mobile speakers NEVER distort or crackle.
 */
function createCleanSafetyLimiterCurve(): Float32Array<ArrayBuffer> {
  const samples = 4096;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Linear up to ~0.75, then silky soft-knee ceiling capped strictly below 0.90
    curve[i] = 0.89 * Math.tanh(x * 1.05);
  }
  return curve;
}

/**
 * Plays a sleek, light, ultra-clean 3.85-second Modern Professional App-Opening Sonic Theme
 * paired with a crystal-clear, distortion-free spoken Welcome greeting.
 * Carefully mastered with generous headroom, zero harsh sawtooth/sub-boom, and soft-ceiling limiting
 * so neither the music nor the voice ever crackles or distorts on phone speakers.
 */
export async function playSplashOpeningMusic(options?: {
  force?: boolean;
  onVoiceStateChange?: (speaking: boolean) => void;
}): Promise<'playing' | 'blocked' | 'disabled'> {
  if (!options?.force && !isSplashSoundEnabled()) return 'disabled';

  const ctx = getOrCreateAudioContext();
  if (!ctx) return 'disabled';

  const preferHindi = shouldPreferHindiSplashVoice();
  // Kick off studio TTS fetch immediately in parallel so it is cached & ready before 0.62s
  const prefetchedVoicePromise = fetchStudioWelcomeVoiceBytes(preferHindi);

  // Race ctx.resume() against a 140ms timeout so mobile autoplay policies NEVER hang silently
  if (ctx.state === 'suspended') {
    try {
      const resumePromise = ctx.resume().catch(() => {});
      await Promise.race([
        resumePromise,
        new Promise<void>((resolve) => window.setTimeout(resolve, 140)),
      ]);
    } catch {
      return 'blocked';
    }
  }

  if (ctx.state !== 'running') {
    return 'blocked';
  }

  preloadSpeechVoices();
  stopSplashOpeningMusic();
  const gen = playbackGeneration;

  try {
    const now = ctx.currentTime + 0.02;

    // Master Anti-Clipping Limiter + Safety Ceiling (guarantees clean output on any phone speaker)
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, now);
    compressor.knee.setValueAtTime(18, now);
    compressor.ratio.setValueAtTime(3.0, now);
    compressor.attack.setValueAtTime(0.008, now);
    compressor.release.setValueAtTime(0.18, now);

    const safetyCeiling = ctx.createWaveShaper();
    safetyCeiling.curve = createCleanSafetyLimiterCurve();
    safetyCeiling.oversample = '2x';

    const finalOutputTrim = ctx.createGain();
    finalOutputTrim.gain.setValueAtTime(0.88, now);

    compressor.connect(safetyCeiling);
    safetyCeiling.connect(finalOutputTrim);
    finalOutputTrim.connect(ctx.destination);

    // Light, Professional Background Music Bus (gentle peak, whispers smoothly behind spoken voice)
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.32, now + 0.14); // Clean, gentle opening bloom
    masterGain.gain.linearRampToValueAtTime(0.34, now + 0.50); // Crisp modern brand chime peak
    masterGain.gain.linearRampToValueAtTime(0.11, now + 0.78); // Ultra-soft duck while welcome speaks
    masterGain.gain.setValueAtTime(0.11, now + 2.62);
    masterGain.gain.linearRampToValueAtTime(0.24, now + 2.95); // Light elegant closing shimmer
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.85);
    activeMasterGain = masterGain;

    // Phone-Speaker-Safe Tone Shaping (cuts sub-bass rattle below 145Hz and harsh highs above 5.8kHz)
    const cleanHighPass = ctx.createBiquadFilter();
    cleanHighPass.type = 'highpass';
    cleanHighPass.frequency.setValueAtTime(145, now);
    cleanHighPass.Q.setValueAtTime(0.65, now);

    const warmSilkLowPass = ctx.createBiquadFilter();
    warmSilkLowPass.type = 'lowpass';
    warmSilkLowPass.frequency.setValueAtTime(5600, now);
    warmSilkLowPass.Q.setValueAtTime(0.5, now);

    masterGain.connect(cleanHighPass);
    cleanHighPass.connect(warmSilkLowPass);
    warmSilkLowPass.connect(compressor);

    // Subtle Studio Air Reverb (light & clean, never muddy)
    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(0.82, now);
    dryBus.connect(masterGain);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.24, now);
    const convolver = ctx.createConvolver();
    convolver.buffer = getWarmHallReverb(ctx);
    reverbSend.connect(convolver);
    convolver.connect(masterGain);

    const routeTone = (node: AudioNode, pan = 0, wetAmount = 0.28) => {
      connectWithPan(ctx, node, dryBus, pan);
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(wetAmount, now);
      node.connect(sendGain);
      sendGain.connect(reverbSend);
    };

    // 1) Modern Soft Glass / Rhodes Electric Bell Pluck (pure sine + delicate 2nd harmonic)
    const playModernAppChime = (
      freq: number,
      startOffset: number,
      peak: number,
      duration: number,
      pan: number
    ) => {
      const t0 = now + startOffset;

      // Pure warm fundamental
      const fund = ctx.createOscillator();
      const fundG = ctx.createGain();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(freq, t0);
      fundG.gain.setValueAtTime(0.0001, t0);
      fundG.gain.linearRampToValueAtTime(peak, t0 + 0.018);
      fundG.gain.exponentialRampToValueAtTime(peak * 0.36, t0 + 0.24);
      fundG.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      fund.connect(fundG);
      routeTone(fundG, pan, 0.34);
      fund.start(t0);
      fund.stop(t0 + duration + 0.05);

      // Gentle crystalline harmonic shimmer (keeps chime airy & modern without harshness)
      const overtone = ctx.createOscillator();
      const overtoneG = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, t0);
      overtoneG.gain.setValueAtTime(0.0001, t0);
      overtoneG.gain.linearRampToValueAtTime(peak * 0.16, t0 + 0.014);
      overtoneG.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.45, duration * 0.55));
      overtone.connect(overtoneG);
      routeTone(overtoneG, -pan * 0.5, 0.42);
      overtone.start(t0);
      overtone.stop(t0 + Math.min(0.5, duration * 0.6));
    };

    // 2) Airy Velvet Studio Pad (pure sine swells — silky, calm, zero distortion)
    const playSoftAirPad = (
      freqs: number[],
      startOffset: number,
      duration: number,
      peakPerNote: number
    ) => {
      const t0 = now + startOffset;
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime((idx - (freqs.length - 1) / 2) * 3.0, t0);

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peakPerNote, t0 + Math.min(0.32, duration * 0.32));
        g.gain.setValueAtTime(peakPerNote * 0.82, t0 + duration * 0.62);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

        osc.connect(g);
        const spread = freqs.length > 1 ? (idx / (freqs.length - 1)) * 0.9 - 0.45 : 0;
        routeTone(g, spread, 0.45);
        osc.start(t0);
        osc.stop(t0 + duration + 0.06);
      });
    };

    // === SLEEK MODERN PROFESSIONAL APP OPENING THEME (F Major 9 -> C Major 9) ===
    // 1. Opening 4-note ascending crystal signature motif (0.04s -> 0.52s)
    playSoftAirPad([261.63, 329.63, 392.0], 0.03, 1.35, 0.075); // Soft C-E-G foundation
    playModernAppChime(392.0, 0.04, 0.24, 0.85, -0.35);  // G4
    playModernAppChime(440.0, 0.16, 0.24, 0.85, -0.12);  // A4
    playModernAppChime(523.25, 0.28, 0.27, 1.05, 0.14);  // C5
    playModernAppChime(659.25, 0.42, 0.29, 1.25, 0.32);  // E5 (bright clean signature lift)

    // 2. Whisper-soft harmonic bed while Welcome Voice speaks (0.75s -> 2.65s)
    playSoftAirPad([293.66, 349.23, 440.0, 523.25], 0.85, 1.85, 0.065); // Soft Dm9 / Fmaj7 glow
    playModernAppChime(587.33, 1.35, 0.16, 0.95, -0.22); // Gentle D5 pulse
    playModernAppChime(659.25, 1.92, 0.15, 0.95, 0.22);  // Gentle E5 pulse

    // 3. Clean uplifting closing resolution (2.68s -> 3.82s)
    playSoftAirPad([261.63, 329.63, 392.0, 493.88], 2.66, 1.15, 0.072); // Warm Cmaj7 resolve
    playModernAppChime(523.25, 2.72, 0.21, 0.95, -0.25); // C5
    playModernAppChime(659.25, 2.86, 0.22, 0.98, 0.0);   // E5
    playModernAppChime(783.99, 3.02, 0.24, 0.88, 0.25);  // G5 (airy modern finish)

    // Schedule Spoken Welcome Greeting cleanly right after the opening sonic motif (~0.62s)
    if (typeof window !== 'undefined') {
      splashVoiceTimer = window.setTimeout(() => {
        splashVoiceTimer = null;
        if (gen !== playbackGeneration) return;
        void playStudioOrFallbackVoice(
          ctx,
          gen,
          preferHindi,
          compressor,
          prefetchedVoicePromise,
          options?.onVoiceStateChange
        );
      }, 620);
    }

    return 'playing';
  } catch {
    return 'blocked';
  }
}

/**
 * Crisp celebratory studio chime played when a new student membership payment arrives for Admin.
 */
export async function playAdminPaymentAlertChime(): Promise<void> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => window.setTimeout(resolve, 200)),
      ]);
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime + 0.02;
    const notes = [
      { freq: 587.33, t: 0, dur: 0.3, gain: 0.24 }, // D5
      { freq: 739.99, t: 0.11, dur: 0.34, gain: 0.24 }, // F#5
      { freq: 880.0, t: 0.22, dur: 0.55, gain: 0.28 }, // A5
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.linearRampToValueAtTime(n.gain, now + n.t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.04);
    });
  } catch {
    // Non-fatal audio playback fallback
  }
}
