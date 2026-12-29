// Server-side Voice Studio audio cache, telemetry, and Founder sample storage
// Keeps all provider secrets strictly server-side, validates uploads with magic bytes + path confinement.

import fs from "fs";
import path from "path";
import crypto from "crypto";

interface CachedTtsEntry {
  audio: string;
  provider: string;
  createdAt: number;
  bytes: number;
}

export interface VoiceTelemetrySnapshot {
  totalRequests: number;
  cacheHits: number;
  geminiSuccess: number;
  browserFallbacks: number;
  errors: number;
  cacheEntries: number;
  cacheBytes: number;
  recentErrors: Array<{ at: string; message: string }>;
  providers: {
    geminiTtsConfigured: boolean;
    elevenLabsConfigured: boolean;
    browserSpeechFallback: boolean;
  };
  founderSample: {
    exists: boolean;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number;
    updatedAt: string | null;
  };
}

const MAX_TTS_CACHE_ENTRIES = 60;
const TTS_CACHE_TTL_MS = 30 * 60 * 1000;
const ttsCache = new Map<string, CachedTtsEntry>();

const telemetry = {
  totalRequests: 0,
  cacheHits: 0,
  geminiSuccess: 0,
  browserFallbacks: 0,
  errors: 0,
  recentErrors: [] as Array<{ at: string; message: string }>,
};

const VOICE_SAMPLES_DIR = path.resolve(process.cwd(), "data", "voice-samples");
const FOUNDER_META_FILE = path.resolve(VOICE_SAMPLES_DIR, "founder-meta.json");

interface FounderSampleMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
  uploadedBy: string;
}

function ensureSamplesDir(): void {
  if (!fs.existsSync(VOICE_SAMPLES_DIR)) {
    fs.mkdirSync(VOICE_SAMPLES_DIR, { recursive: true });
  }
}

export function makeTtsCacheKey(text: string, voice: string, style?: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${voice}|${style || ""}|${text.trim()}`)
    .digest("hex")
    .slice(0, 28);
  return hash;
}

export function getCachedTts(key: string): CachedTtsEntry | null {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > TTS_CACHE_TTL_MS) {
    ttsCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  telemetry.cacheHits += 1;
  return hit;
}

export function setCachedTts(key: string, audio: string, provider: string): void {
  if (!audio) return;
  if (ttsCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, {
    audio,
    provider,
    createdAt: Date.now(),
    bytes: Buffer.byteLength(audio, "utf8"),
  });
}

export function clearTtsCache(): number {
  const count = ttsCache.size;
  ttsCache.clear();
  return count;
}

export function recordVoiceRequest(): void {
  telemetry.totalRequests += 1;
}

export function recordVoiceSuccess(): void {
  telemetry.geminiSuccess += 1;
}

export function recordVoiceFallback(): void {
  telemetry.browserFallbacks += 1;
}

export function recordVoiceError(message: string): void {
  telemetry.errors += 1;
  telemetry.recentErrors.unshift({
    at: new Date().toISOString(),
    message: String(message || "Unknown TTS error").slice(0, 200),
  });
  if (telemetry.recentErrors.length > 12) {
    telemetry.recentErrors.length = 12;
  }
}

const BUNDLED_FOUNDER_WAV = path.resolve(
  process.cwd(),
  "public",
  "assets",
  "voices",
  "niraj_founder_real_welcome.wav"
);

export function readFounderSampleMeta(): FounderSampleMeta | null {
  try {
    if (fs.existsSync(FOUNDER_META_FILE)) {
      const raw = fs.readFileSync(FOUNDER_META_FILE, "utf8");
      const parsed = JSON.parse(raw) as FounderSampleMeta;
      if (parsed?.fileName) {
        const resolved = path.resolve(VOICE_SAMPLES_DIR, parsed.fileName);
        if (resolved.startsWith(VOICE_SAMPLES_DIR + path.sep) && fs.existsSync(resolved)) {
          return parsed;
        }
      }
    }
    if (fs.existsSync(BUNDLED_FOUNDER_WAV)) {
      const stat = fs.statSync(BUNDLED_FOUNDER_WAV);
      return {
        fileName: "__bundled_founder_real__",
        mimeType: "audio/wav",
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
        uploadedBy: "founder@nirajsmartstudy.ai",
      };
    }
    return null;
  } catch {
    return null;
  }
}

const ALLOWED_AUDIO_MIME: Record<string, string> = {
  "audio/webm": ".webm",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
};

function hasValidAudioMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // WAV: RIFF....WAVE
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE") return true;
  // WebM/Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  // Ogg: OggS
  if (buf.toString("ascii", 0, 4) === "OggS") return true;
  // MP3: ID3 or frame sync 0xFF 0xFB / 0xFF 0xF3 / 0xFF 0xF2
  if (buf.toString("ascii", 0, 3) === "ID3") return true;
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  // MP4/M4A: ....ftyp
  if (buf.toString("ascii", 4, 8) === "ftyp") return true;
  return false;
}

export function saveFounderSampleFromDataUrl(
  dataUrl: string,
  uploadedBy: string
): { ok: true; meta: FounderSampleMeta } | { ok: false; error: string } {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:audio/")) {
    return { ok: false, error: "Please upload a valid audio file (WAV, MP3, WebM, OGG, or M4A)." };
  }
  const match = dataUrl.match(/^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/);
  if (!match) {
    return { ok: false, error: "Invalid base64 audio payload." };
  }
  const mimeType = match[1].toLowerCase();
  const ext = ALLOWED_AUDIO_MIME[mimeType];
  if (!ext) {
    return { ok: false, error: `Unsupported audio format: ${mimeType}.` };
  }

  const buffer = Buffer.from(match[2], "base64");
  const MAX_BYTES = 8 * 1024 * 1024; // 8 MB cap for studio-enhanced WAV/audio clips
  if (buffer.length < 64 || buffer.length > MAX_BYTES) {
    return { ok: false, error: "Audio sample must be between 64 bytes and 8 MB." };
  }
  if (!hasValidAudioMagicBytes(buffer)) {
    return { ok: false, error: "Uploaded file header does not match a valid audio format." };
  }

  ensureSamplesDir();

  // Remove any previous founder sample safely
  const existingMeta = readFounderSampleMeta();
  if (existingMeta?.fileName) {
    const oldPath = path.resolve(VOICE_SAMPLES_DIR, existingMeta.fileName);
    if (oldPath.startsWith(VOICE_SAMPLES_DIR + path.sep) && fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // non-fatal
      }
    }
  }

  const fileName = `founder_niraj_voice${ext}`;
  const targetPath = path.resolve(VOICE_SAMPLES_DIR, fileName);
  if (!targetPath.startsWith(VOICE_SAMPLES_DIR + path.sep)) {
    return { ok: false, error: "Invalid storage path." };
  }

  fs.writeFileSync(targetPath, buffer);
  const meta: FounderSampleMeta = {
    fileName,
    mimeType,
    sizeBytes: buffer.length,
    updatedAt: new Date().toISOString(),
    uploadedBy: uploadedBy.slice(0, 160),
  };
  fs.writeFileSync(FOUNDER_META_FILE, JSON.stringify(meta, null, 2));
  cachedFounderAcousticProfile = null;
  clearTtsCache();
  return { ok: true, meta };
}

export function deleteFounderSample(): boolean {
  const existingMeta = readFounderSampleMeta();
  if (existingMeta?.fileName) {
    const targetPath = path.resolve(VOICE_SAMPLES_DIR, existingMeta.fileName);
    if (targetPath.startsWith(VOICE_SAMPLES_DIR + path.sep) && fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch {
        // ignore
      }
    }
  }
  if (fs.existsSync(FOUNDER_META_FILE)) {
    try {
      fs.unlinkSync(FOUNDER_META_FILE);
    } catch {
      // ignore
    }
  }
  cachedFounderAcousticProfile = null;
  clearTtsCache();
  return true;
}

export function getFounderSampleBuffer(): { buffer: Buffer; mimeType: string } | null {
  const meta = readFounderSampleMeta();
  if (!meta) return null;
  if (meta.fileName === "__bundled_founder_real__") {
    if (!fs.existsSync(BUNDLED_FOUNDER_WAV)) return null;
    return {
      buffer: fs.readFileSync(BUNDLED_FOUNDER_WAV),
      mimeType: meta.mimeType || "audio/wav",
    };
  }
  const targetPath = path.resolve(VOICE_SAMPLES_DIR, meta.fileName);
  if (!targetPath.startsWith(VOICE_SAMPLES_DIR + path.sep) || !fs.existsSync(targetPath)) {
    return null;
  }
  return {
    buffer: fs.readFileSync(targetPath),
    mimeType: meta.mimeType,
  };
}

export interface FounderAcousticProfile {
  hasSample: boolean;
  medianHz: number;
  updatedAt: string | null;
}

let cachedFounderAcousticProfile: FounderAcousticProfile | null = null;

/**
 * Estimates the fundamental pitch (median F0 in Hz) of the uploaded Founder WAV sample
 * so synthesized NIRAJ VOICE output matches the developer's real vocal register cleanly.
 */
export function getFounderVoiceAcousticProfile(): FounderAcousticProfile {
  const meta = readFounderSampleMeta();
  if (!meta) {
    cachedFounderAcousticProfile = { hasSample: false, medianHz: 155, updatedAt: null };
    return cachedFounderAcousticProfile;
  }
  if (
    cachedFounderAcousticProfile &&
    cachedFounderAcousticProfile.hasSample &&
    cachedFounderAcousticProfile.updatedAt === meta.updatedAt
  ) {
    return cachedFounderAcousticProfile;
  }

  let medianHz = 155; // Confident young Indian orator default
  try {
    const sample = getFounderSampleBuffer();
    if (sample && sample.mimeType.includes("wav") && sample.buffer.length > 4096) {
      const buf = sample.buffer;
      const sampleRate = buf.readUInt32LE(24) || 24000;
      const numChannels = Math.max(1, buf.readUInt16LE(22) || 1);
      const bitsPerSample = buf.readUInt16LE(34) || 16;
      if (bitsPerSample === 16 && sampleRate >= 8000 && sampleRate <= 96000) {
        const dataOffset = 44;
        const totalSamples = Math.floor((buf.length - dataOffset) / (2 * numChannels));
        const maxAnalyze = Math.min(totalSamples, sampleRate * 10);
        const mono = new Float32Array(maxAnalyze);
        for (let i = 0; i < maxAnalyze; i++) {
          mono[i] = buf.readInt16LE(dataOffset + i * 2 * numChannels) / 32768;
        }
        const frameSize = Math.min(1024, Math.floor(sampleRate * 0.042));
        const step = Math.max(256, Math.floor(frameSize / 2));
        const minLag = Math.max(20, Math.floor(sampleRate / 280));
        const maxLag = Math.min(frameSize - 2, Math.floor(sampleRate / 75));
        const f0s: number[] = [];
        for (let start = 0; start + frameSize < mono.length; start += step) {
          let energy = 0;
          for (let i = 0; i < frameSize; i++) energy += mono[start + i] * mono[start + i];
          if (Math.sqrt(energy / frameSize) < 0.03) continue;
          let bestLag = 0;
          let bestCorr = 0;
          for (let lag = minLag; lag <= maxLag; lag++) {
            let corr = 0;
            let n1 = 0;
            let n2 = 0;
            for (let i = 0; i < frameSize - lag; i += 2) {
              const a = mono[start + i];
              const b = mono[start + i + lag];
              corr += a * b;
              n1 += a * a;
              n2 += b * b;
            }
            const r = corr / (Math.sqrt(n1 * n2) + 1e-9);
            if (r > bestCorr) {
              bestCorr = r;
              bestLag = lag;
            }
          }
          if (bestCorr > 0.65 && bestLag > 0) {
            f0s.push(sampleRate / bestLag);
          }
        }
        if (f0s.length >= 12) {
          f0s.sort((a, b) => a - b);
          const rawMed = f0s[Math.floor(f0s.length / 2)];
          if (Number.isFinite(rawMed) && rawMed >= 85 && rawMed <= 260) {
            medianHz = Math.round(rawMed);
          }
        }
      }
    }
  } catch {
    // Keep calibrated default
  }

  cachedFounderAcousticProfile = {
    hasSample: true,
    medianHz,
    updatedAt: meta.updatedAt,
  };
  return cachedFounderAcousticProfile;
}

export function getVoiceTelemetrySnapshot(): VoiceTelemetrySnapshot {
  let cacheBytes = 0;
  for (const entry of ttsCache.values()) {
    cacheBytes += entry.bytes;
  }
  const founderMeta = readFounderSampleMeta();
  return {
    totalRequests: telemetry.totalRequests,
    cacheHits: telemetry.cacheHits,
    geminiSuccess: telemetry.geminiSuccess,
    browserFallbacks: telemetry.browserFallbacks,
    errors: telemetry.errors,
    cacheEntries: ttsCache.size,
    cacheBytes,
    recentErrors: telemetry.recentErrors,
    providers: {
      geminiTtsConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      browserSpeechFallback: true,
    },
    founderSample: {
      exists: Boolean(founderMeta),
      fileName: founderMeta?.fileName ?? null,
      mimeType: founderMeta?.mimeType ?? null,
      sizeBytes: founderMeta?.sizeBytes ?? 0,
      updatedAt: founderMeta?.updatedAt ?? null,
    },
  };
}
