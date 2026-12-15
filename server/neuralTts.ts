// Server-Side Multi-Character Neural TTS + FFmpeg Studio Vocal Persona Engine
// Guarantees unmistakable distinction between:
// - Purush / Male (Deep, Bold, Young)
// - Girls & Mahila / Women (Sweet Girl, Cheerful College Girl, Graceful Mahila)
// - Chhote Bacche (Little Boy, Little Girl) & Animated Cartoon Characters
// - Indian Male & Female Teachers (each distinct)
// - Original AI Voices & Global International Accents (US, UK, AU, Indian English)

import { execFile } from "child_process";
import { promisify } from "util";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { getFounderVoiceAcousticProfile } from "./voiceStudio.ts";

const execFileAsync = promisify(execFile);

export interface VoiceCharacterRecipe {
  neuralVoiceHi: string;
  neuralVoiceEn: string;
  /** Pitch + vocal-tract formant ratio (1.0 = natural, <1.0 = deeper male, >1.0 = brighter girl/kid/cartoon) */
  pitchRatio: number;
  /** Target speaking tempo multiplier after pitch compensation */
  targetTempo: number;
  /** Optional FFmpeg EQ filter tailored for this character's timbre */
  eqFilter: string;
}

const DEFAULT_MALE_RECIPE: VoiceCharacterRecipe = {
  neuralVoiceHi: "hi-IN-MadhurNeural",
  neuralVoiceEn: "en-IN-PrabhatNeural",
  pitchRatio: 0.95,
  targetTempo: 1.01,
  eqFilter: "highpass=f=80,equalizer=f=170:t=q:w=1.0:g=2.5,equalizer=f=2600:t=q:w=1.2:g=2.4,lowpass=f=9500",
};

const DEFAULT_FEMALE_RECIPE: VoiceCharacterRecipe = {
  neuralVoiceHi: "hi-IN-SwaraNeural",
  neuralVoiceEn: "en-IN-NeerjaNeural",
  pitchRatio: 1.0,
  targetTempo: 1.0,
  eqFilter: "highpass=f=110,equalizer=f=240:t=q:w=1.1:g=1.8,equalizer=f=3000:t=q:w=1.2:g=2.2,lowpass=f=10000",
};

/**
 * Handcrafted per-voice vocal persona recipes so EVERY category & profile sounds genuinely distinct.
 */
const VOICE_PERSONA_RECIPES: Record<string, VoiceCharacterRecipe> = {
  // 1. Official Founder Default (Confident Young Indian Male Orator — dynamically matched to Developer's uploaded voice pitch)
  niraj_founder_voice: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 1.15,
    targetTempo: 1.04,
    eqFilter:
      "highpass=f=92,equalizer=f=185:t=q:w=1.0:g=2.4,equalizer=f=380:t=q:w=1.3:g=-2.6,equalizer=f=2500:t=q:w=1.05:g=3.6,equalizer=f=5600:t=q:w=1.2:g=1.8,equalizer=f=7600:t=q:w=2.0:g=-2.0,lowpass=f=10200",
  },

  // 2. Indian Male Teachers (3 distinct male teacher styles)
  indian_male_teacher_1: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.93,
    targetTempo: 0.98,
    eqFilter: "highpass=f=80,equalizer=f=180:t=q:w=1.0:g=2.8,equalizer=f=2500:t=q:w=1.2:g=2.2,lowpass=f=9200",
  },
  indian_male_teacher_2: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 1.04,
    targetTempo: 1.05,
    eqFilter: "highpass=f=95,equalizer=f=220:t=q:w=1.1:g=1.5,equalizer=f=2900:t=q:w=1.1:g=3.2,lowpass=f=10000",
  },
  indian_male_teacher_3: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.85,
    targetTempo: 0.95,
    eqFilter: "highpass=f=70,equalizer=f=145:t=q:w=0.9:g=4.0,equalizer=f=2300:t=q:w=1.2:g=2.0,lowpass=f=8800",
  },

  // 3. Indian Female Teachers (3 distinct female teacher styles)
  indian_female_teacher_1: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 0.98,
    targetTempo: 0.99,
    eqFilter: "highpass=f=110,equalizer=f=240:t=q:w=1.1:g=2.2,equalizer=f=2900:t=q:w=1.2:g=2.2,lowpass=f=9800",
  },
  indian_female_teacher_2: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.05,
    targetTempo: 1.03,
    eqFilter: "highpass=f=125,equalizer=f=3200:t=q:w=1.2:g=2.8,lowpass=f=10200",
  },
  indian_female_teacher_3: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.01,
    targetTempo: 0.94,
    eqFilter: "highpass=f=105,equalizer=f=260:t=q:w=1.0:g=2.6,equalizer=f=4200:t=q:w=1.8:g=-1.8,lowpass=f=9400",
  },

  // 4. Purush (Male / Men) Voices
  man_raghav_deep: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.86,
    targetTempo: 0.96,
    eqFilter: "highpass=f=70,equalizer=f=140:t=q:w=0.9:g=4.2,equalizer=f=350:t=q:w=1.2:g=-2.5,equalizer=f=2400:t=q:w=1.2:g=2.4,lowpass=f=8800",
  },
  man_vikram_bold: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.91,
    targetTempo: 1.03,
    eqFilter: "highpass=f=78,equalizer=f=160:t=q:w=1.0:g=3.6,equalizer=f=2700:t=q:w=1.1:g=3.8,lowpass=f=9500",
  },
  man_arjun_madhur: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 1.03,
    targetTempo: 1.02,
    eqFilter: "highpass=f=95,equalizer=f=210:t=q:w=1.1:g=2.2,equalizer=f=2800:t=q:w=1.2:g=2.5,lowpass=f=9800",
  },

  // 5. Girls & Mahila (Women / Female) Voices
  girl_ananya_sweet: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.13,
    targetTempo: 1.03,
    eqFilter: "highpass=f=140,equalizer=f=320:t=q:w=1.1:g=1.6,equalizer=f=3400:t=q:w=1.2:g=2.6,lowpass=f=10500",
  },
  girl_riya_cheerful: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.09,
    targetTempo: 1.06,
    eqFilter: "highpass=f=135,equalizer=f=3100:t=q:w=1.1:g=3.0,lowpass=f=10500",
  },
  woman_priya_mahila: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 0.99,
    targetTempo: 0.98,
    eqFilter: "highpass=f=105,equalizer=f=230:t=q:w=1.0:g=2.4,equalizer=f=2800:t=q:w=1.2:g=2.0,lowpass=f=9600",
  },
  woman_kavita_graceful: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 0.93,
    targetTempo: 0.95,
    eqFilter: "highpass=f=100,equalizer=f=210:t=q:w=1.0:g=2.8,equalizer=f=4200:t=q:w=1.8:g=-2.2,lowpass=f=9000",
  },

  // 6. Chhote Bacche (Little Kids) & Cartoon Characters
  kid_chotu_boy: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.35,
    targetTempo: 1.05,
    eqFilter: "highpass=f=185,equalizer=f=500:t=q:w=1.1:g=2.2,equalizer=f=3600:t=q:w=1.2:g=2.4,lowpass=f=10500",
  },
  kid_munni_girl: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.43,
    targetTempo: 1.04,
    eqFilter: "highpass=f=200,equalizer=f=560:t=q:w=1.1:g=2.0,equalizer=f=3900:t=q:w=1.2:g=2.6,lowpass=f=10800",
  },
  cartoon_tinku_fun: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 1.66,
    targetTempo: 1.12,
    eqFilter: "highpass=f=210,equalizer=f=950:t=q:w=1.3:g=3.6,equalizer=f=3200:t=q:w=1.2:g=2.8,lowpass=f=9800",
  },
  cartoon_mimi_cute: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.54,
    targetTempo: 1.11,
    eqFilter: "highpass=f=220,equalizer=f=1100:t=q:w=1.3:g=3.0,equalizer=f=4000:t=q:w=1.2:g=2.8,lowpass=f=10500",
  },

  // 7. Original AI Studio Voices (all 10 distinct)
  orig_deep_indian_male_educator: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.87,
    targetTempo: 0.96,
    eqFilter: "highpass=f=72,equalizer=f=150:t=q:w=0.9:g=3.8,equalizer=f=2400:t=q:w=1.2:g=2.2,lowpass=f=9000",
  },
  orig_friendly_indian_male_teacher: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 1.02,
    targetTempo: 1.03,
    eqFilter: "highpass=f=90,equalizer=f=200:t=q:w=1.1:g=2.0,equalizer=f=2700:t=q:w=1.2:g=2.6,lowpass=f=9800",
  },
  orig_powerful_motivational_speaker: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.93,
    targetTempo: 1.05,
    eqFilter: "highpass=f=80,equalizer=f=165:t=q:w=1.0:g=3.5,equalizer=f=2800:t=q:w=1.1:g=4.0,lowpass=f=9800",
  },
  orig_calm_educational_narrator: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.9,
    targetTempo: 0.93,
    eqFilter: "highpass=f=75,equalizer=f=175:t=q:w=1.0:g=2.6,equalizer=f=4200:t=q:w=1.8:g=-2.0,lowpass=f=8600",
  },
  orig_indian_female_educator: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter: "highpass=f=110,equalizer=f=250:t=q:w=1.1:g=2.0,equalizer=f=2900:t=q:w=1.2:g=2.4,lowpass=f=9800",
  },
  orig_friendly_female_tutor: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.08,
    targetTempo: 1.04,
    eqFilter: "highpass=f=130,equalizer=f=3200:t=q:w=1.2:g=2.8,lowpass=f=10400",
  },
  orig_professional_indian_narrator: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.95,
    targetTempo: 1.02,
    eqFilter: "highpass=f=85,equalizer=f=170:t=q:w=1.0:g=2.4,equalizer=f=2900:t=q:w=1.1:g=3.2,lowpass=f=9800",
  },
  orig_expressive_storytelling_voice: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.04,
    targetTempo: 0.97,
    eqFilter: "highpass=f=115,equalizer=f=270:t=q:w=1.0:g=2.4,equalizer=f=3100:t=q:w=1.2:g=2.2,lowpass=f=9800",
  },
  orig_indian_documentary_narrator: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.84,
    targetTempo: 0.92,
    eqFilter: "highpass=f=68,equalizer=f=135:t=q:w=0.9:g=4.4,equalizer=f=2200:t=q:w=1.2:g=2.0,lowpass=f=8600",
  },
  orig_clear_mathematics_teacher: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 0.96,
    targetTempo: 0.97,
    eqFilter: "highpass=f=110,equalizer=f=2800:t=q:w=1.2:g=2.8,lowpass=f=9600",
  },

  // 8. Global Multilingual AI Voices (authentic native international voices)
  global_american_male: {
    neuralVoiceHi: "en-US-GuyNeural",
    neuralVoiceEn: "en-US-GuyNeural",
    pitchRatio: 0.98,
    targetTempo: 1.0,
    eqFilter: "highpass=f=80,equalizer=f=170:t=q:w=1.0:g=2.0,equalizer=f=2600:t=q:w=1.2:g=2.0,lowpass=f=9800",
  },
  global_american_female: {
    neuralVoiceHi: "en-US-JennyNeural",
    neuralVoiceEn: "en-US-JennyNeural",
    pitchRatio: 1.02,
    targetTempo: 1.0,
    eqFilter: "highpass=f=110,equalizer=f=3000:t=q:w=1.2:g=2.2,lowpass=f=10200",
  },
  global_british_male: {
    neuralVoiceHi: "en-GB-RyanNeural",
    neuralVoiceEn: "en-GB-RyanNeural",
    pitchRatio: 0.96,
    targetTempo: 0.98,
    eqFilter: "highpass=f=80,equalizer=f=165:t=q:w=1.0:g=2.4,equalizer=f=2500:t=q:w=1.2:g=2.0,lowpass=f=9600",
  },
  global_british_female: {
    neuralVoiceHi: "en-GB-SoniaNeural",
    neuralVoiceEn: "en-GB-SoniaNeural",
    pitchRatio: 1.0,
    targetTempo: 0.99,
    eqFilter: "highpass=f=110,equalizer=f=2900:t=q:w=1.2:g=2.2,lowpass=f=10000",
  },
  global_australian_male: {
    neuralVoiceHi: "en-AU-WilliamNeural",
    neuralVoiceEn: "en-AU-WilliamNeural",
    pitchRatio: 0.99,
    targetTempo: 1.0,
    eqFilter: "highpass=f=85,equalizer=f=180:t=q:w=1.0:g=2.0,lowpass=f=9800",
  },
  global_international_female: {
    neuralVoiceHi: "hi-IN-SwaraNeural",
    neuralVoiceEn: "en-IN-NeerjaNeural",
    pitchRatio: 1.01,
    targetTempo: 1.0,
    eqFilter: "highpass=f=110,equalizer=f=3000:t=q:w=1.2:g=2.2,lowpass=f=10000",
  },
  global_indian_english_narrator: {
    neuralVoiceHi: "hi-IN-MadhurNeural",
    neuralVoiceEn: "en-IN-PrabhatNeural",
    pitchRatio: 0.97,
    targetTempo: 1.0,
    eqFilter: "highpass=f=82,equalizer=f=165:t=q:w=1.0:g=2.4,equalizer=f=2700:t=q:w=1.2:g=2.4,lowpass=f=9800",
  },
};

export function resolveVoiceCharacterRecipe(params: {
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
}): VoiceCharacterRecipe {
  const { voiceId, geminiVoice, gender, style } = params;

  if (voiceId && VOICE_PERSONA_RECIPES[voiceId]) {
    if (voiceId === "niraj_founder_voice") {
      // Honor explicit female Admin test overrides only if Admin explicitly selected Kore/Zephyr
      if (geminiVoice === "Kore") {
        return VOICE_PERSONA_RECIPES.woman_priya_mahila;
      }
      if (geminiVoice === "Zephyr") {
        return VOICE_PERSONA_RECIPES.girl_ananya_sweet;
      }
      // Dynamically match the Developer's real uploaded voice sample pitch (e.g. ~159 Hz young Indian orator)
      // instead of hijacking into a deep baritone or foreign-accent voice!
      const founderProfile = getFounderVoiceAcousticProfile();
      const baseIndianMaleHz = 136;
      const calibratedPitch = Math.max(
        0.96,
        Math.min(1.22, Number((founderProfile.medianHz / baseIndianMaleHz).toFixed(2)))
      );
      return {
        ...VOICE_PERSONA_RECIPES.niraj_founder_voice,
        pitchRatio: calibratedPitch,
      };
    }
    return VOICE_PERSONA_RECIPES[voiceId];
  }

  const styleLower = (style || "").toLowerCase();
  if (/cartoon|animated|comical|squeaky/.test(styleLower)) {
    return gender === "Female" || /girl|female|cute sidekick/.test(styleLower)
      ? VOICE_PERSONA_RECIPES.cartoon_mimi_cute
      : VOICE_PERSONA_RECIPES.cartoon_tinku_fun;
  }
  if (/child|kid|bacch|6-year|7-year|little boy|little girl/.test(styleLower)) {
    return gender === "Female" || /girl|bacchi/.test(styleLower)
      ? VOICE_PERSONA_RECIPES.kid_munni_girl
      : VOICE_PERSONA_RECIPES.kid_chotu_boy;
  }
  if (/teenage|college girl|young.*girl/.test(styleLower)) {
    return VOICE_PERSONA_RECIPES.girl_ananya_sweet;
  }

  const isFemale =
    gender === "Female" ||
    geminiVoice === "Kore" ||
    geminiVoice === "Zephyr" ||
    /(female|woman|mahila|girl|lady|sweet.*educator)/i.test(styleLower);

  if (isFemale) {
    return geminiVoice === "Zephyr"
      ? VOICE_PERSONA_RECIPES.girl_riya_cheerful
      : DEFAULT_FEMALE_RECIPE;
  }
  if (geminiVoice === "Charon" || /deep|baritone|dignified/.test(styleLower)) {
    return VOICE_PERSONA_RECIPES.man_raghav_deep;
  }
  if (geminiVoice === "Fenrir" || /bold|commanding|powerful/.test(styleLower)) {
    return VOICE_PERSONA_RECIPES.man_vikram_bold;
  }
  return DEFAULT_MALE_RECIPE;
}

/**
 * Builds a clean FFmpeg filter graph that shifts pitch & vocal-tract formants while preserving natural speed
 * and applies broadcast anti-clipping compression + vocal EQ so every character sounds crystal-clear.
 */
function buildFfmpegCharacterFilter(recipe: VoiceCharacterRecipe, sampleRate = 24000): string {
  const filters: string[] = [];
  const pitchRatio = Math.max(0.76, Math.min(1.75, recipe.pitchRatio));
  const rawTempo = recipe.targetTempo / pitchRatio;

  if (Math.abs(pitchRatio - 1.0) >= 0.015) {
    const newRate = Math.round(sampleRate * pitchRatio);
    filters.push(`asetrate=${newRate}`);
    filters.push(`aresample=${sampleRate}:resampler=soxr`);
  }

  // Chain atempo cleanly inside FFmpeg's [0.5, 2.0] range
  let t = Math.max(0.55, Math.min(1.65, rawTempo));
  if (Math.abs(t - 1.0) >= 0.015) {
    filters.push(`atempo=${t.toFixed(3)}`);
  }

  if (recipe.eqFilter) {
    filters.push(recipe.eqFilter);
  }

  // Clean vocal leveling + anti-clipping safety limiter (so audio never distorts on mobile speakers)
  filters.push("acompressor=threshold=-18dB:ratio=2.8:attack=10:release=140:makeup=2");
  filters.push("alimiter=limit=0.89:attack=4:release=40");

  return filters.join(",");
}

/**
 * Applies character DSP directly to a WAV buffer (e.g. from Gemini TTS) so Kids, Cartoon,
 * Deep Purush, and Sweet Girls always keep their authentic vocal character.
 */
export async function applyCharacterDspToWav(
  wavBuffer: Buffer,
  recipe: VoiceCharacterRecipe
): Promise<Buffer> {
  const needsTransform =
    Math.abs(recipe.pitchRatio - 1.0) >= 0.04 || Math.abs(recipe.targetTempo - 1.0) >= 0.04;
  if (!needsTransform) return wavBuffer;

  const filter = buildFfmpegCharacterFilter(recipe, 24000);
  return await runFfmpegPipe(wavBuffer, "wav", filter);
}

async function runFfmpegPipe(
  inputBuffer: Buffer,
  inputFormat: "mp3" | "wav",
  audioFilter: string
): Promise<Buffer> {
  const args = [
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    inputFormat,
    "-i",
    "pipe:0",
    "-af",
    audioFilter,
    "-ar",
    "24000",
    "-ac",
    "1",
    "-c:a",
    "pcm_s16le",
    "-f",
    "wav",
    "pipe:1",
  ];

  return await new Promise<Buffer>((resolve, reject) => {
    const child = execFile(
      "ffmpeg",
      args,
      { encoding: "buffer", maxBuffer: 16 * 1024 * 1024, timeout: 12_000 },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout));
      }
    );
    child.stdin?.end(inputBuffer);
  });
}

function chooseNeuralVoiceName(text: string, recipe: VoiceCharacterRecipe): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const looksHinglish =
    !hasDevanagari &&
    /\b(namaste|namaskar|bhai|bhaiya|didi|dost|padhai|chalo|aaj|hum|main|mein|hoon|hun|hai|hain|aap|aapka|karo|karte|samjhte|sikh|seekh|awaaz|ladki|bacche|cartoon)\b/i.test(
      text
    );
  return hasDevanagari || looksHinglish ? recipe.neuralVoiceHi : recipe.neuralVoiceEn;
}

function sanitizeTextForNeuralSpeech(raw: string): string {
  let cleaned = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    // Strip ALL emojis, pictographs, flags, variation selectors, ZWJ, dingbats & misc symbols so TTS NEVER says "smiling face" / "folded hands"
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, " ")
    .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF]/g, " ")
    // Strip markdown formatting and XML-breaking characters (msedge-tts wraps text inside SSML XML)
    .replace(/[*#_`~>|[\]()]/g, " ")
    .replace(/[&<>]/g, " ")
    .replace(/\r?\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  cleaned = cleaned.replace(/निरा[जज़]/g, "नीरज").replace(/नीरा[जज़]/g, "नीरज");

  const isHindiContext =
    /[\u0900-\u097F]/.test(cleaned) ||
    /\b(namaste|namaskar|dost|doston|hoon|hun|hain|hai|aapka|aapki|padhai|madad)\b/i.test(cleaned);

  if (isHindiContext) {
    cleaned = cleaned
      .replace(/\bNIRAJ\s+Smart\s*Study\s+AI\b/gi, "नीरज स्मार्ट स्टडी ए आई")
      .replace(/\bNIRAJ\s+AI\b/gi, "नीरज ए आई")
      .replace(/नीरज\s+AI\b/gi, "नीरज ए आई")
      .replace(/\bAI\b/g, "ए आई")
      .replace(/\bNIRAJ\b/gi, "नीरज");
  } else {
    cleaned = cleaned.replace(/\bNIRAJ\b/gi, "Neeraj");
  }

  return cleaned
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1400);
}

async function synthesizeEdgeMp3Buffer(cleanText: string, neuralVoice: string): Promise<Buffer | null> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(neuralVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(cleanText);
    const chunks: Buffer[] = [];

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        try {
          tts.close();
        } catch {
          // ignore
        }
        reject(new Error("Neural TTS stream timeout"));
      }, 12_000);

      audioStream.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });
      audioStream.on("end", () => {
        clearTimeout(timeout);
        try {
          tts.close();
        } catch {
          // ignore
        }
        resolve();
      });
      audioStream.on("error", (err: Error) => {
        clearTimeout(timeout);
        try {
          tts.close();
        } catch {
          // ignore
        }
        reject(err);
      });
    });

    const mp3Buffer = Buffer.concat(chunks);
    return mp3Buffer.length >= 128 ? mp3Buffer : null;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Synthesizes crystal-clear 24kHz mono 16-bit WAV audio using Microsoft Edge Neural Voices
 * + FFmpeg vocal character DSP (zero quota limit, authentic Indian Male/Female/Girls/Kids/Cartoon/Global voices).
 */
export async function synthesizeNeuralPersonaWav(params: {
  text: string;
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
}): Promise<string | null> {
  const cleanText = sanitizeTextForNeuralSpeech(params.text);
  if (!cleanText || !/[A-Za-z0-9\u0900-\u097F\u0980-\u0D7F\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(cleanText)) {
    return null;
  }

  let recipe = resolveVoiceCharacterRecipe(params);
  const primaryVoice = chooseNeuralVoiceName(cleanText, recipe);

  let mp3Buffer: Buffer | null = null;
  try {
    mp3Buffer = await synthesizeEdgeMp3Buffer(cleanText, primaryVoice);
  } catch (primaryErr) {
    // If Multilingual orator voice momentarily drops socket, fall back seamlessly with strong orator DSP
    if (/Multilingual/i.test(primaryVoice)) {
      const fallbackVoice = /[\u0900-\u097F]/.test(cleanText)
        ? "hi-IN-MadhurNeural"
        : "en-IN-PrabhatNeural";
      mp3Buffer = await synthesizeEdgeMp3Buffer(cleanText, fallbackVoice);
      recipe = {
        ...recipe,
        pitchRatio: 0.91,
        targetTempo: 1.07,
      };
    } else {
      throw primaryErr;
    }
  }

  if (!mp3Buffer || mp3Buffer.length < 128) return null;

  const filter = buildFfmpegCharacterFilter(recipe, 24000);
  const wavBuffer = await runFfmpegPipe(mp3Buffer, "mp3", filter);
  if (!wavBuffer || wavBuffer.length < 128) return null;

  return wavBuffer.toString("base64");
}

// Keep unused import check clean
void execFileAsync;
