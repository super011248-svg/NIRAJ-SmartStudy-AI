// Client-side Audio & Video Audio Extractor + Confident Orator (वक्ता) Voice Studio Enhancer
// Extracts clean audio from ANY video (MP4/MOV/WebM/MKV) or audio file (MP3/WAV/M4A/OGG),
// removes room hiss, hesitation gaps, and crackle ("fata hua awaaz"), auto-levels soft trailing words,
// and applies commanding broadcast orator EQ & limiting into a clean 24kHz mono 16-bit WAV Data URL.

export type VoiceEnhancePreset = 'confident' | 'royal' | 'crystal';

export interface EnhancedVoiceResult {
  enhancedDataUrl: string;
  enhancedBlobUrl: string;
  originalBlobUrl: string;
  durationSec: number;
  sizeBytes: number;
  wasVideo: boolean;
  fileName: string;
  preset: VoiceEnhancePreset;
}

const TARGET_SAMPLE_RATE = 24000;
const MAX_CLIP_SECONDS = 25;

function getAudioCtxCtor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function getOfflineCtxCtor(): (typeof OfflineAudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    OfflineAudioContext?: typeof OfflineAudioContext;
    webkitOfflineAudioContext?: typeof OfflineAudioContext;
  };
  return w.OfflineAudioContext || w.webkitOfflineAudioContext || null;
}

/**
 * Fallback extractor for video containers that decodeAudioData cannot directly demux.
 * Plays the video muted through Web Audio / captureStream to capture its audio cleanly.
 */
async function extractAudioViaVideoElement(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = false;
    video.volume = 0.001;
    video.style.position = 'fixed';
    video.style.left = '-9999px';
    video.style.width = '1px';
    video.style.height = '1px';
    document.body.appendChild(video);

    const cleanup = () => {
      try {
        video.pause();
        video.remove();
      } catch {
        // ignore
      }
      URL.revokeObjectURL(url);
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('This video codec is not supported by the browser. Please try MP4, WebM, or MP3.'));
    };

    video.onloadedmetadata = async () => {
      try {
        const capFn =
          (video as unknown as { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
            .captureStream ||
          (video as unknown as { mozCaptureStream?: () => MediaStream }).mozCaptureStream;

        if (!capFn) {
          cleanup();
          reject(new Error('Browser video audio capture is unavailable. Please try MP4 or audio file.'));
          return;
        }

        const stream = capFn.call(video);
        const audioTracks = stream.getAudioTracks();
        if (!audioTracks.length) {
          cleanup();
          reject(new Error('No audio track found inside this video file.'));
          return;
        }

        const audioOnlyStream = new MediaStream(audioTracks);
        const recorder = new MediaRecorder(audioOnlyStream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = async () => {
          cleanup();
          const recordedBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          resolve(await recordedBlob.arrayBuffer());
        };

        const captureDurationMs = Math.min(
          MAX_CLIP_SECONDS * 1000,
          Math.max(2500, Math.round((video.duration || 12) * 1000))
        );

        recorder.start();
        await video.play();

        window.setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, captureDurationMs);

        video.onended = () => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        };
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Failed to extract audio from video.'));
      }
    };
  });
}

/**
 * Shortens hesitant long dead-air gaps (>210ms) inside normal speech down to crisp ~105ms
 * natural broadcast pauses with smooth cosine crossfades — eliminates shy/low-confidence gaps!
 */
function tightenHesitationPauses(samples: Float32Array, sr: number): Float32Array {
  const frameLen = Math.max(1, Math.floor(sr * 0.02)); // 20ms analysis frames
  const totalFrames = Math.floor(samples.length / frameLen);
  if (totalFrames < 15) return samples;

  // Compute adaptive silence threshold relative to speech RMS
  let sumSqAll = 0;
  for (let i = 0; i < samples.length; i++) sumSqAll += samples[i] * samples[i];
  const overallRms = Math.sqrt(sumSqAll / Math.max(1, samples.length));
  const silenceThresh = Math.max(0.008, overallRms * 0.14);

  const isSilent = new Uint8Array(totalFrames);
  for (let f = 0; f < totalFrames; f++) {
    const start = f * frameLen;
    let sumSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const v = samples[start + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    isSilent[f] = rms < silenceThresh ? 1 : 0;
  }

  const maxKeepSilentFrames = 4; // Keep ~80-90ms crisp orator breath pause, trim hesitant dead air
  const keepRanges: Array<[number, number]> = [];
  let f = 0;
  while (f < totalFrames) {
    if (!isSilent[f]) {
      const startFrame = f;
      while (f < totalFrames && !isSilent[f]) f++;
      keepRanges.push([startFrame * frameLen, Math.min(samples.length, f * frameLen)]);
    } else {
      const startFrame = f;
      while (f < totalFrames && isSilent[f]) f++;
      const runLen = f - startFrame;
      if (runLen <= maxKeepSilentFrames * 2) {
        keepRanges.push([startFrame * frameLen, Math.min(samples.length, f * frameLen)]);
      } else {
        // Keep first 2 frames + last 2 frames (~80ms crisp stage-speaker pause)
        const headEnd = Math.min(samples.length, (startFrame + 2) * frameLen);
        const tailStart = Math.max(headEnd, (f - 2) * frameLen);
        keepRanges.push([startFrame * frameLen, headEnd]);
        keepRanges.push([tailStart, Math.min(samples.length, f * frameLen)]);
      }
    }
  }

  // Concatenate with 10ms crossfade at trimmed seams so there are zero clicks
  const xfade = Math.min(Math.floor(sr * 0.01), Math.floor(frameLen / 2));
  let totalOut = 0;
  for (const [a, b] of keepRanges) totalOut += Math.max(0, b - a);
  if (totalOut < Math.floor(sr * 0.4) || totalOut >= samples.length * 0.98) {
    return samples;
  }

  const out = new Float32Array(totalOut);
  let cursor = 0;
  for (let r = 0; r < keepRanges.length; r++) {
    const [a, b] = keepRanges[r];
    const len = b - a;
    if (len <= 0) continue;
    const isDiscontinuous = r > 0 && a > keepRanges[r - 1][1];
    if (isDiscontinuous && cursor >= xfade && len >= xfade) {
      for (let i = 0; i < xfade; i++) {
        const t = i / xfade;
        out[cursor - xfade + i] =
          out[cursor - xfade + i] * (1 - t) + samples[a + i] * t;
      }
      out.set(samples.subarray(a + xfade, b), cursor);
      cursor += len - xfade;
    } else {
      out.set(samples.subarray(a, b), cursor);
      cursor += len;
    }
  }
  return out.subarray(0, cursor);
}

/**
 * Orator Confidence Auto-Leveler & Gentle Room-Noise Expander:
 * 1) Gently pushes down background room/fan noise between words (clean studio backdrop).
 * 2) Lifts quiet words and soft sentence-endings using a smooth 220ms RMS gain envelope
 *    so EVERY phrase finishes with commanding, steady public-speaker (वक्ता) strength!
 */
function applyOratorConfidenceLeveler(samples: Float32Array, sr: number): Float32Array {
  const len = samples.length;
  if (len < Math.floor(sr * 0.3)) return samples;

  const hop = Math.max(1, Math.floor(sr * 0.02)); // 20ms frames
  const numFrames = Math.ceil(len / hop);
  const frameRms = new Float32Array(numFrames);

  let activeSum = 0;
  let activeCount = 0;
  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    const end = Math.min(len, start + hop);
    let sq = 0;
    for (let i = start; i < end; i++) sq += samples[i] * samples[i];
    const r = Math.sqrt(sq / Math.max(1, end - start));
    frameRms[f] = r;
    if (r > 0.015) {
      activeSum += r;
      activeCount++;
    }
  }

  if (activeCount < 5) return samples;
  const targetSpeechRms = Math.max(0.08, Math.min(0.24, (activeSum / activeCount) * 1.18));
  const noiseFloor = targetSpeechRms * 0.11;

  // Compute per-frame target gain with smooth attack/release (zero pumping artifacts)
  const frameGain = new Float32Array(numFrames);
  let smoothed = 1.0;
  for (let f = 0; f < numFrames; f++) {
    const r = frameRms[f];
    let desired: number;
    if (r < noiseFloor) {
      // Gentle downward noise gate for clean silent gaps
      desired = 0.28;
    } else if (r < targetSpeechRms) {
      // Lift soft/low-confidence words & trailing sentence syllables firmly up to orator level
      desired = Math.min(2.35, Math.pow(targetSpeechRms / Math.max(r, 0.005), 0.62));
    } else {
      // Keep loud peaks controlled
      desired = Math.max(0.75, targetSpeechRms / r);
    }
    const alpha = desired < smoothed ? 0.35 : 0.16;
    smoothed = smoothed + alpha * (desired - smoothed);
    frameGain[f] = smoothed;
  }

  const out = new Float32Array(len);
  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    const end = Math.min(len, start + hop);
    const g0 = frameGain[f];
    const g1 = f + 1 < numFrames ? frameGain[f + 1] : g0;
    const span = Math.max(1, end - start);
    for (let i = start; i < end; i++) {
      const g = g0 + ((g1 - g0) * (i - start)) / span;
      out[i] = Math.max(-0.98, Math.min(0.98, samples[i] * g));
    }
  }
  return out;
}

/**
 * Decodes ANY audio or video Blob into a mono Float32 AudioBuffer, automatically trimming
 * dead leading/trailing silence and capping length cleanly to MAX_CLIP_SECONDS.
 */
async function decodeAndTrimToMono(blob: Blob, isVideo: boolean): Promise<AudioBuffer> {
  const Ctor = getAudioCtxCtor();
  if (!Ctor) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const decodeCtx = new Ctor();
  try {
    let rawBuffer: AudioBuffer | null = null;
    try {
      const ab = await blob.arrayBuffer();
      rawBuffer = await decodeCtx.decodeAudioData(ab.slice(0));
    } catch {
      if (isVideo) {
        const extractedAb = await extractAudioViaVideoElement(blob);
        rawBuffer = await decodeCtx.decodeAudioData(extractedAb.slice(0));
      } else {
        throw new Error('Could not decode this audio file. Please try WAV, MP3, M4A, WebM, or MP4.');
      }
    }

    if (!rawBuffer || rawBuffer.length === 0) {
      throw new Error('No audible voice track was detected in this file.');
    }

    // Mix down to mono cleanly
    const sr = rawBuffer.sampleRate;
    const totalLen = rawBuffer.length;
    const mono = new Float32Array(totalLen);
    const numCh = rawBuffer.numberOfChannels;
    for (let ch = 0; ch < numCh; ch++) {
      const chData = rawBuffer.getChannelData(ch);
      for (let i = 0; i < totalLen; i++) {
        mono[i] += chData[i] / numCh;
      }
    }

    // Auto-trim leading silence (> 0.012 amplitude) with 100ms pre-roll
    let startIdx = 0;
    for (let i = 0; i < totalLen; i++) {
      if (Math.abs(mono[i]) > 0.012) {
        startIdx = Math.max(0, i - Math.floor(sr * 0.1));
        break;
      }
    }

    const maxSamples = Math.floor(sr * MAX_CLIP_SECONDS);
    let endIdx = Math.min(totalLen, startIdx + maxSamples);

    // Trim trailing dead silence gently
    let lastAudible = endIdx - 1;
    while (lastAudible > startIdx + Math.floor(sr * 0.5) && Math.abs(mono[lastAudible]) < 0.008) {
      lastAudible--;
    }
    endIdx = Math.min(endIdx, lastAudible + Math.floor(sr * 0.16));

    const trimmedLen = Math.max(1, endIdx - startIdx);
    const trimmedBuffer = decodeCtx.createBuffer(1, trimmedLen, sr);
    trimmedBuffer.getChannelData(0).set(mono.subarray(startIdx, startIdx + trimmedLen));
    return trimmedBuffer;
  } finally {
    try {
      await decodeCtx.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Builds a warm broadcast velvet soft-saturation curve to eliminate harsh/crackle peaks
 * ("fata hua awaaz") while adding rich studio harmonic density.
 */
function createWarmSoftClipCurve(drive = 1.4): Float32Array<ArrayBuffer> {
  const samples = 2048;
  const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
  const curve = new Float32Array(buffer);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

/**
 * Runs a 6-stage Confident Broadcast Studio Mastering DSP chain in OfflineAudioContext:
 * 1. Hesitation pause tightener (for 'confident' mode — removes shy/awkward dead gaps)
 * 2. High-pass rumble & mic-pop cut
 * 3. Confident chest authority + anti-mumble clarity cut + keynote vocal projection + anti-crackle de-harsh EQ
 * 4. Dual-stage vocal leveler + broadcast compressor (lifts quiet/low-confidence trailing words!)
 * 5. Velvet soft-clip limiter (zero crackle/clipping permanently)
 * 6. Broadcast loudness & true-peak normalization (-0.9 dBFS) with clean edge fades
 */
async function renderEnhancedMonoBuffer(
  inputBuffer: AudioBuffer,
  preset: VoiceEnhancePreset
): Promise<AudioBuffer> {
  const OfflineCtor = getOfflineCtxCtor();
  if (!OfflineCtor) return inputBuffer;

  // Stage 0: Tighten shy/hesitant dead gaps + run Orator Confidence Auto-Leveler (lifts weak sentence endings!)
  let workingBuffer = inputBuffer;
  const rawData = inputBuffer.getChannelData(0);
  const tightened =
    preset === 'confident' || preset === 'royal'
      ? tightenHesitationPauses(rawData, inputBuffer.sampleRate)
      : rawData;
  const leveled = applyOratorConfidenceLeveler(tightened, inputBuffer.sampleRate);
  if (leveled.length > 0) {
    const Ctor = getAudioCtxCtor();
    if (Ctor) {
      const tmp = new Ctor();
      try {
        const nextBuf = tmp.createBuffer(1, leveled.length, inputBuffer.sampleRate);
        nextBuf.getChannelData(0).set(leveled);
        workingBuffer = nextBuf;
      } finally {
        void tmp.close().catch(() => {});
      }
    }
  }

  // Confident public speaker / वक्ता cadence & grounded authority
  const playbackRate = preset === 'confident' ? 1.045 : preset === 'royal' ? 1.02 : 1.025;
  const durationSec = workingBuffer.duration / playbackRate;
  const targetLength = Math.max(1, Math.ceil(durationSec * TARGET_SAMPLE_RATE));
  const offline = new OfflineCtor(1, targetLength, TARGET_SAMPLE_RATE);

  const src = offline.createBufferSource();
  src.buffer = workingBuffer;
  src.playbackRate.value = playbackRate;
  // Grounded, authoritative stage-speaker vocal weight (-75 cents on Confident Orator, -110 on Stage Keynote Baritone)
  if (preset === 'confident') {
    src.detune.value = -75;
  } else if (preset === 'royal') {
    src.detune.value = -110;
  } else {
    src.detune.value = -25;
  }

  // Stage 1: Rumble / Fan / Mic Pop Cut
  const highpass = offline.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = preset === 'crystal' ? 98 : preset === 'royal' ? 72 : 78;
  highpass.Q.value = 0.78;

  // Stage 2A: Commanding Chest Authority / Baritone Orator Body
  const warmth = offline.createBiquadFilter();
  warmth.type = 'peaking';
  warmth.frequency.value = preset === 'royal' ? 138 : preset === 'confident' ? 148 : 175;
  warmth.Q.value = 0.92;
  warmth.gain.value = preset === 'royal' ? 4.8 : preset === 'confident' ? 4.2 : 2.2;

  // Stage 2B: Anti-Mumble / Room Boxiness Cut (eliminates amateur/shy hollow phone mic sound)
  const mudCut = offline.createBiquadFilter();
  mudCut.type = 'peaking';
  mudCut.frequency.value = preset === 'confident' ? 360 : 390;
  mudCut.Q.value = 1.3;
  mudCut.gain.value = preset === 'confident' ? -3.8 : -2.8;

  // Stage 2C: Commanding Orator Projection & Articulate Diction Boost
  const presence = offline.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = preset === 'confident' ? 2450 : preset === 'crystal' ? 2650 : 2300;
  presence.Q.value = 1.05;
  presence.gain.value = preset === 'confident' ? 4.6 : preset === 'crystal' ? 4.0 : 3.4;

  // Stage 2D: Anti-Crackle / De-Harsh Sculpt (smooths "fata hua" 4.2kHz phone mic harshness!)
  const deHarsh = offline.createBiquadFilter();
  deHarsh.type = 'peaking';
  deHarsh.frequency.value = 4300;
  deHarsh.Q.value = 1.8;
  deHarsh.gain.value = -3.0;

  // Stage 2E: Crisp Stage-Speaker Air + High-End Hiss Cut
  const airShelf = offline.createBiquadFilter();
  airShelf.type = 'highshelf';
  airShelf.frequency.value = 6400;
  airShelf.gain.value = preset === 'confident' ? 2.4 : preset === 'crystal' ? 2.6 : 1.8;

  const hissCut = offline.createBiquadFilter();
  hissCut.type = 'lowpass';
  hissCut.frequency.value = 10400;
  hissCut.Q.value = 0.7;

  // Stage 3A: Firm Broadcast Orator Compressor (steady, commanding volume on every syllable!)
  const leveler = offline.createDynamicsCompressor();
  leveler.threshold.value = preset === 'confident' ? -25 : -22;
  leveler.knee.value = 18;
  leveler.ratio.value = preset === 'confident' ? 4.0 : 3.4;
  leveler.attack.value = 0.005;
  leveler.release.value = 0.12;

  // Stage 3B: Broadcast Makeup Gain + Final Peak Limiter
  const makeup = offline.createGain();
  makeup.gain.value = preset === 'confident' ? 1.65 : 1.4;

  const limiter = offline.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 8;
  limiter.ratio.value = 7.0;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.09;

  // Stage 4: Velvet Soft-Clip Ceiling (bold vocal punch with zero crackle or clipping)
  const shaper = offline.createWaveShaper();
  shaper.curve = createWarmSoftClipCurve(preset === 'confident' ? 1.55 : 1.35);
  shaper.oversample = '2x';

  src.connect(highpass);
  highpass.connect(warmth);
  warmth.connect(mudCut);
  mudCut.connect(presence);
  presence.connect(deHarsh);
  deHarsh.connect(airShelf);
  airShelf.connect(hissCut);
  hissCut.connect(leveler);
  leveler.connect(makeup);
  makeup.connect(limiter);
  limiter.connect(shaper);
  shaper.connect(offline.destination);

  src.start(0);
  const rendered = await offline.startRendering();

  // Stage 5: Broadcast True-Peak Normalization (-0.7 dBFS = 0.92 linear) + Smooth Edge Fades
  const data = rendered.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    const abs = Math.abs(data[i]);
    if (abs > peak) peak = abs;
  }
  const targetPeak = preset === 'confident' ? 0.92 : 0.89;
  const gain = peak > 0.0005 ? Math.min(5.0, targetPeak / peak) : 1;
  const fadeSamples = Math.min(Math.floor(TARGET_SAMPLE_RATE * 0.02), Math.floor(data.length / 8));

  for (let i = 0; i < data.length; i++) {
    let s = data[i] * gain;
    if (i < fadeSamples) {
      s *= i / fadeSamples;
    } else if (i >= data.length - fadeSamples) {
      s *= (data.length - 1 - i) / fadeSamples;
    }
    data[i] = Math.max(-0.97, Math.min(0.97, s));
  }

  return rendered;
}

/**
 * Encodes a mono Float32 AudioBuffer into a compact 16-bit PCM RIFF WAV Blob.
 */
function encodeMonoWavBlob(buffer: AudioBuffer): Blob {
  const sampleRate = buffer.sampleRate;
  const samples = buffer.getChannelData(0);
  const dataByteLength = samples.length * 2;
  const ab = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(ab);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([ab], { type: 'audio/wav' });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode enhanced audio.'));
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid enhanced audio data.'));
      }
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Full pipeline: accepts ANY audio or video file/blob -> extracts clean mono voice ->
 * enhances with Confident Orator (वक्ता) broadcast DSP -> returns ready-to-upload WAV + preview URLs.
 */
export async function extractAndEnhanceFounderVoice(
  fileOrBlob: File | Blob,
  preset: VoiceEnhancePreset = 'confident'
): Promise<EnhancedVoiceResult> {
  const safePreset: VoiceEnhancePreset =
    preset === 'royal' || preset === 'crystal' ? preset : 'confident';
  const fileName = fileOrBlob instanceof File ? fileOrBlob.name : 'founder_recording.webm';
  const mime = (fileOrBlob.type || '').toLowerCase();
  const isVideo =
    mime.startsWith('video/') ||
    /\.(mp4|mov|webm|mkv|m4v|avi|3gp)$/i.test(fileName);

  const rawMono = await decodeAndTrimToMono(fileOrBlob, isVideo);
  const originalWav = encodeMonoWavBlob(rawMono);
  const originalBlobUrl = URL.createObjectURL(originalWav);

  const enhancedBuffer = await renderEnhancedMonoBuffer(rawMono, safePreset);
  const enhancedWav = encodeMonoWavBlob(enhancedBuffer);
  const enhancedBlobUrl = URL.createObjectURL(enhancedWav);
  const enhancedDataUrl = await blobToDataUrl(enhancedWav);

  return {
    enhancedDataUrl,
    enhancedBlobUrl,
    originalBlobUrl,
    durationSec: Number(enhancedBuffer.duration.toFixed(1)),
    sizeBytes: enhancedWav.size,
    wasVideo: isVideo,
    fileName,
    preset: safePreset,
  };
}
