// Server-Side Multi-Character Neural TTS + FFmpeg Studio Vocal Persona Engine
// Guarantees:
// 1. 100% pure native pronunciation for Hindi ("मेरा नाम" NEVER garbled by foreign voices!),
//    ALL major Indian regional languages (Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu),
//    and International languages (English, Spanish, French, German, Arabic, Japanese, Korean, Chinese, Russian, Portuguese).
// 2. Unmistakable studio-engineered character distinction between:
//    - Official Founder Voice
//    - Purush / Male (Deep Baritone, Bold, Bright Young)
//    - Girls & Mahila / Women (Sweet Girl, Cheerful College Girl, Warm Mahila, Graceful Woman)
//    - Chhote Bacche (Chotu Little Boy, Munni Little Girl) & Cartoon Characters (Tinku, Mimi)
//    - Indian Male & Female Teachers
//    - Global International Accents
// 3. Reused identically by BOTH Voice Studio AND Live Voice/Video Call WebSocket relay!

import { execFile } from "child_process";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { getFounderVoiceAcousticProfile } from "./voiceStudio.ts";

export interface VoiceCharacterRecipe {
  /** Primary gender/character base used when choosing a native voice for ANY language */
  baseGender: "Male" | "Female";
  /** For cute kid boy characters like Chotu, using a bright female base + gentle shift sounds far more authentically like a 7-year-old boy */
  preferFemaleBaseForChild?: boolean;
  /** Optional explicit English accent voice for English mode (e.g. US, UK, AU) */
  englishAccentVoice?: string;
  /** Native SSML neural pitch (e.g. "+12%", "-8%") — zero metallic artifacts, preserves silky natural timbre */
  ssmlPitch?: string;
  /** Native SSML neural speaking rate (e.g. "-4%", "+5%") — natural breathy pacing */
  ssmlRate?: string;
  /** Fallback/extra FFmpeg pitch+formant ratio (1.0 = untouched when native SSML handles pitch!) */
  pitchRatio: number;
  /** Target speaking tempo multiplier (1.0 = untouched when native SSML handles rate!) */
  targetTempo: number;
  /** Silky studio EQ filter tailored for this character's timbre */
  eqFilter: string;
  /** Optional subtle character modulation (e.g., playful cartoon vibrato) */
  extraFilter?: string;
}

// Smooth, natural, harsh-free EQ presets (no shrill 3.2-3.5 kHz spikes!)
const DEFAULT_MALE_RECIPE: VoiceCharacterRecipe = {
  baseGender: "Male",
  ssmlPitch: "-3%",
  ssmlRate: "-1%",
  pitchRatio: 1.0,
  targetTempo: 1.0,
  eqFilter:
    "highpass=f=72,equalizer=f=165:t=q:w=1.0:g=2.4,equalizer=f=360:t=q:w=1.3:g=-1.1,equalizer=f=2400:t=q:w=1.2:g=0.9,equalizer=f=4800:t=q:w=1.8:g=-1.1,lowpass=f=10200",
};

const DEFAULT_FEMALE_RECIPE: VoiceCharacterRecipe = {
  baseGender: "Female",
  ssmlPitch: "+3%",
  ssmlRate: "-3%",
  pitchRatio: 1.0,
  targetTempo: 1.0,
  eqFilter:
    "highpass=f=90,equalizer=f=235:t=q:w=1.0:g=2.2,equalizer=f=3600:t=q:w=1.6:g=-1.6,equalizer=f=4800:t=q:w=1.8:g=-1.3,equalizer=f=8200:t=q:w=1.2:g=1.1,lowpass=f=10800",
};

/**
 * Handcrafted per-voice vocal persona recipes using NATIVE neural SSML prosody
 * so every female/girl voice sounds genuinely sweet, soft, and melodious (मधुर, कोमल, मिठास),
 * every male/boy voice feels warm, friendly, and distinct (अपनापन), and pronunciation is 100% pure.
 */
const VOICE_PERSONA_RECIPES: Record<string, VoiceCharacterRecipe> = {
  // 1. Official Founder Default (Warm, caring young Indian orator — pitch calibrated natively from founder WAV!)
  niraj_founder_voice: {
    baseGender: "Male",
    ssmlPitch: "+8%",
    ssmlRate: "+2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=74,equalizer=f=165:t=q:w=1.0:g=2.3,equalizer=f=360:t=q:w=1.3:g=-1.2,equalizer=f=2550:t=q:w=1.2:g=1.1,equalizer=f=4900:t=q:w=1.8:g=-1.1,equalizer=f=7800:t=q:w=1.3:g=0.8,lowpass=f=10500",
  },

  // 2. Indian Male Teachers (3 warm, distinct, friendly age/tone profiles)
  indian_male_teacher_1: {
    baseGender: "Male",
    ssmlPitch: "-5%",
    ssmlRate: "-4%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=70,equalizer=f=160:t=q:w=1.0:g=2.6,equalizer=f=360:t=q:w=1.3:g=-1.0,equalizer=f=2300:t=q:w=1.2:g=0.9,equalizer=f=4800:t=q:w=1.8:g=-1.2,lowpass=f=9800",
  },
  indian_male_teacher_2: {
    baseGender: "Male",
    ssmlPitch: "+8%",
    ssmlRate: "+4%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=82,equalizer=f=200:t=q:w=1.1:g=2.0,equalizer=f=2650:t=q:w=1.2:g=1.0,equalizer=f=4800:t=q:w=1.8:g=-1.0,equalizer=f=7800:t=q:w=1.2:g=0.9,lowpass=f=10400",
  },
  indian_male_teacher_3: {
    baseGender: "Male",
    ssmlPitch: "-14%",
    ssmlRate: "-8%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=64,equalizer=f=138:t=q:w=1.0:g=3.0,equalizer=f=350:t=q:w=1.3:g=-1.3,equalizer=f=2200:t=q:w=1.2:g=0.6,lowpass=f=9200",
  },

  // 3. Indian Female Teachers (3 silky, sweet, soothing tone profiles)
  indian_female_teacher_1: {
    baseGender: "Female",
    ssmlPitch: "+1%",
    ssmlRate: "-4%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=88,equalizer=f=235:t=q:w=1.0:g=2.3,equalizer=f=3500:t=q:w=1.6:g=-1.7,equalizer=f=4700:t=q:w=1.8:g=-1.4,equalizer=f=8200:t=q:w=1.2:g=1.1,lowpass=f=10600",
  },
  indian_female_teacher_2: {
    baseGender: "Female",
    ssmlPitch: "+8%",
    ssmlRate: "+2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=95,equalizer=f=255:t=q:w=1.0:g=2.1,equalizer=f=3700:t=q:w=1.6:g=-1.6,equalizer=f=5000:t=q:w=1.8:g=-1.3,equalizer=f=8400:t=q:w=1.2:g=1.2,lowpass=f=10900",
  },
  indian_female_teacher_3: {
    baseGender: "Female",
    ssmlPitch: "-3%",
    ssmlRate: "-6%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=84,equalizer=f=220:t=q:w=1.0:g=2.5,equalizer=f=3400:t=q:w=1.6:g=-1.9,equalizer=f=4600:t=q:w=1.8:g=-1.6,equalizer=f=7800:t=q:w=1.3:g=0.9,lowpass=f=10200",
  },

  // 4. Purush (Male / Men) Voices — warm, resonant, natural, genuinely friendly ("अपनापन")
  man_raghav_deep: {
    baseGender: "Male",
    ssmlPitch: "-16%",
    ssmlRate: "-6%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=62,equalizer=f=128:t=q:w=1.0:g=2.8,equalizer=f=340:t=q:w=1.3:g=-1.5,equalizer=f=2200:t=q:w=1.2:g=0.6,lowpass=f=9000",
  },
  man_vikram_bold: {
    baseGender: "Male",
    ssmlPitch: "-8%",
    ssmlRate: "+2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=70,equalizer=f=152:t=q:w=1.0:g=2.4,equalizer=f=360:t=q:w=1.3:g=-1.1,equalizer=f=2500:t=q:w=1.2:g=1.1,equalizer=f=4800:t=q:w=1.8:g=-1.0,lowpass=f=9800",
  },
  man_arjun_madhur: {
    baseGender: "Male",
    ssmlPitch: "+10%",
    ssmlRate: "+3%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=82,equalizer=f=205:t=q:w=1.0:g=2.2,equalizer=f=2650:t=q:w=1.2:g=0.8,equalizer=f=4600:t=q:w=1.8:g=-1.2,equalizer=f=8000:t=q:w=1.2:g=0.9,lowpass=f=10400",
  },

  // 5. Girls & Mahila (Women / Female) Voices — मधुर, कोमल, मिठास, बिल्कुल साफ़ अलग-अलग!
  girl_ananya_sweet: {
    baseGender: "Female",
    ssmlPitch: "+15%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=98,equalizer=f=265:t=q:w=1.0:g=2.2,equalizer=f=3750:t=q:w=1.6:g=-1.7,equalizer=f=5000:t=q:w=1.8:g=-1.4,equalizer=f=8600:t=q:w=1.2:g=1.3,lowpass=f=11000",
  },
  girl_riya_cheerful: {
    baseGender: "Female",
    ssmlPitch: "+10%",
    ssmlRate: "+5%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=96,equalizer=f=255:t=q:w=1.0:g=2.1,equalizer=f=3650:t=q:w=1.6:g=-1.5,equalizer=f=4900:t=q:w=1.8:g=-1.2,equalizer=f=8400:t=q:w=1.2:g=1.2,lowpass=f=10900",
  },
  woman_priya_mahila: {
    baseGender: "Female",
    ssmlPitch: "+2%",
    ssmlRate: "-5%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=86,equalizer=f=230:t=q:w=1.0:g=2.5,equalizer=f=3450:t=q:w=1.6:g=-1.8,equalizer=f=4650:t=q:w=1.8:g=-1.5,equalizer=f=8000:t=q:w=1.2:g=1.0,lowpass=f=10400",
  },
  woman_kavita_graceful: {
    baseGender: "Female",
    ssmlPitch: "-5%",
    ssmlRate: "-7%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=80,equalizer=f=210:t=q:w=1.0:g=2.6,equalizer=f=3350:t=q:w=1.6:g=-2.0,equalizer=f=4500:t=q:w=1.8:g=-1.7,equalizer=f=7600:t=q:w=1.3:g=0.9,lowpass=f=10000",
  },

  // 6. Chhote Bacche (Little Kids) & Cartoon Characters — sweet, adorable, zero crackle/buzz!
  kid_chotu_boy: {
    baseGender: "Male",
    preferFemaleBaseForChild: true,
    ssmlPitch: "+22%",
    ssmlRate: "+4%",
    pitchRatio: 1.12,
    targetTempo: 1.02,
    eqFilter:
      "highpass=f=150,equalizer=f=420:t=q:w=1.1:g=1.8,equalizer=f=3600:t=q:w=1.6:g=-1.5,equalizer=f=8200:t=q:w=1.2:g=1.0,lowpass=f=10400",
  },
  kid_munni_girl: {
    baseGender: "Female",
    preferFemaleBaseForChild: true,
    ssmlPitch: "+28%",
    ssmlRate: "+3%",
    pitchRatio: 1.18,
    targetTempo: 1.02,
    eqFilter:
      "highpass=f=165,equalizer=f=480:t=q:w=1.1:g=1.7,equalizer=f=3800:t=q:w=1.6:g=-1.6,equalizer=f=8500:t=q:w=1.2:g=1.1,lowpass=f=10600",
  },
  cartoon_tinku_fun: {
    baseGender: "Male",
    ssmlPitch: "+26%",
    ssmlRate: "+6%",
    pitchRatio: 1.22,
    targetTempo: 1.03,
    eqFilter:
      "highpass=f=175,equalizer=f=780:t=q:w=1.2:g=1.6,equalizer=f=3400:t=q:w=1.5:g=-1.2,lowpass=f=9800",
    extraFilter: "vibrato=f=4.5:d=0.04",
  },
  cartoon_mimi_cute: {
    baseGender: "Female",
    preferFemaleBaseForChild: true,
    ssmlPitch: "+30%",
    ssmlRate: "+5%",
    pitchRatio: 1.24,
    targetTempo: 1.03,
    eqFilter:
      "highpass=f=185,equalizer=f=880:t=q:w=1.2:g=1.5,equalizer=f=3700:t=q:w=1.5:g=-1.4,lowpass=f=10200",
    extraFilter: "vibrato=f=5.0:d=0.045",
  },

  // 7. Original AI Studio Voices (smooth native neural prosody)
  orig_deep_indian_male_educator: {
    baseGender: "Male",
    ssmlPitch: "-12%",
    ssmlRate: "-5%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=66,equalizer=f=142:t=q:w=1.0:g=2.7,equalizer=f=350:t=q:w=1.3:g=-1.2,equalizer=f=2250:t=q:w=1.2:g=0.8,lowpass=f=9400",
  },
  orig_friendly_indian_male_teacher: {
    baseGender: "Male",
    ssmlPitch: "+6%",
    ssmlRate: "+3%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=80,equalizer=f=195:t=q:w=1.0:g=2.2,equalizer=f=2550:t=q:w=1.2:g=1.0,equalizer=f=4800:t=q:w=1.8:g=-1.1,lowpass=f=10200",
  },
  orig_powerful_motivational_speaker: {
    baseGender: "Male",
    ssmlPitch: "-3%",
    ssmlRate: "+6%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=74,equalizer=f=160:t=q:w=1.0:g=2.5,equalizer=f=2650:t=q:w=1.1:g=1.3,equalizer=f=4900:t=q:w=1.8:g=-1.0,lowpass=f=10200",
  },
  orig_calm_educational_narrator: {
    baseGender: "Male",
    ssmlPitch: "-9%",
    ssmlRate: "-8%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=68,equalizer=f=165:t=q:w=1.0:g=2.8,equalizer=f=4200:t=q:w=1.8:g=-1.9,lowpass=f=9200",
  },
  orig_indian_female_educator: {
    baseGender: "Female",
    ssmlPitch: "+4%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=90,equalizer=f=240:t=q:w=1.0:g=2.3,equalizer=f=3550:t=q:w=1.6:g=-1.6,equalizer=f=4800:t=q:w=1.8:g=-1.3,equalizer=f=8200:t=q:w=1.2:g=1.1,lowpass=f=10800",
  },
  orig_friendly_female_tutor: {
    baseGender: "Female",
    ssmlPitch: "+12%",
    ssmlRate: "+3%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=96,equalizer=f=260:t=q:w=1.0:g=2.1,equalizer=f=3700:t=q:w=1.6:g=-1.6,equalizer=f=5000:t=q:w=1.8:g=-1.3,equalizer=f=8500:t=q:w=1.2:g=1.2,lowpass=f=10900",
  },
  orig_professional_indian_narrator: {
    baseGender: "Male",
    ssmlPitch: "-1%",
    ssmlRate: "+1%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=76,equalizer=f=168:t=q:w=1.0:g=2.1,equalizer=f=2600:t=q:w=1.2:g=1.0,equalizer=f=4900:t=q:w=1.8:g=-1.1,lowpass=f=10000",
  },
  orig_expressive_storytelling_voice: {
    baseGender: "Female",
    ssmlPitch: "+5%",
    ssmlRate: "-5%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=90,equalizer=f=250:t=q:w=1.0:g=2.4,equalizer=f=3500:t=q:w=1.6:g=-1.7,equalizer=f=4700:t=q:w=1.8:g=-1.4,equalizer=f=8200:t=q:w=1.2:g=1.2,lowpass=f=10700",
  },
  orig_indian_documentary_narrator: {
    baseGender: "Male",
    ssmlPitch: "-18%",
    ssmlRate: "-9%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=60,equalizer=f=125:t=q:w=1.0:g=3.1,equalizer=f=340:t=q:w=1.3:g=-1.5,equalizer=f=2150:t=q:w=1.2:g=0.6,lowpass=f=8900",
  },
  orig_clear_mathematics_teacher: {
    baseGender: "Female",
    ssmlPitch: "-1%",
    ssmlRate: "-3%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=88,equalizer=f=230:t=q:w=1.0:g=2.2,equalizer=f=3400:t=q:w=1.6:g=-1.6,equalizer=f=4650:t=q:w=1.8:g=-1.3,equalizer=f=8000:t=q:w=1.2:g=1.0,lowpass=f=10500",
  },

  // 8. Global Multilingual AI Voices (authentic native international voices in English mode)
  global_american_male: {
    baseGender: "Male",
    englishAccentVoice: "en-US-GuyNeural",
    ssmlPitch: "-2%",
    ssmlRate: "+0%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=74,equalizer=f=168:t=q:w=1.0:g=2.1,equalizer=f=2500:t=q:w=1.2:g=0.9,equalizer=f=4800:t=q:w=1.8:g=-1.0,lowpass=f=10200",
  },
  global_american_female: {
    baseGender: "Female",
    englishAccentVoice: "en-US-JennyNeural",
    ssmlPitch: "+4%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=90,equalizer=f=240:t=q:w=1.0:g=2.1,equalizer=f=3600:t=q:w=1.6:g=-1.5,equalizer=f=8300:t=q:w=1.2:g=1.1,lowpass=f=10800",
  },
  global_british_male: {
    baseGender: "Male",
    englishAccentVoice: "en-GB-RyanNeural",
    ssmlPitch: "-4%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=74,equalizer=f=162:t=q:w=1.0:g=2.3,equalizer=f=2450:t=q:w=1.2:g=0.9,lowpass=f=10000",
  },
  global_british_female: {
    baseGender: "Female",
    englishAccentVoice: "en-GB-SoniaNeural",
    ssmlPitch: "+2%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=90,equalizer=f=235:t=q:w=1.0:g=2.1,equalizer=f=3550:t=q:w=1.6:g=-1.5,equalizer=f=8200:t=q:w=1.2:g=1.1,lowpass=f=10700",
  },
  global_australian_male: {
    baseGender: "Male",
    englishAccentVoice: "en-AU-WilliamNeural",
    ssmlPitch: "-1%",
    ssmlRate: "+0%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=76,equalizer=f=175:t=q:w=1.0:g=2.0,equalizer=f=4800:t=q:w=1.8:g=-1.0,lowpass=f=10200",
  },
  global_international_female: {
    baseGender: "Female",
    englishAccentVoice: "en-IN-NeerjaExpressiveNeural",
    ssmlPitch: "+3%",
    ssmlRate: "-2%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=90,equalizer=f=240:t=q:w=1.0:g=2.1,equalizer=f=3550:t=q:w=1.6:g=-1.6,equalizer=f=8200:t=q:w=1.2:g=1.1,lowpass=f=10800",
  },
  global_indian_english_narrator: {
    baseGender: "Male",
    englishAccentVoice: "en-IN-PrabhatNeural",
    ssmlPitch: "-3%",
    ssmlRate: "-1%",
    pitchRatio: 1.0,
    targetTempo: 1.0,
    eqFilter:
      "highpass=f=74,equalizer=f=162:t=q:w=1.0:g=2.3,equalizer=f=2550:t=q:w=1.2:g=1.0,lowpass=f=10200",
  },
};

// Native Microsoft Edge neural voices per language (Male & Female verified from msedge-tts catalog!)
const LANGUAGE_NATIVE_VOICES: Record<string, { male: string; female: string }> = {
  hi: { male: "hi-IN-MadhurNeural", female: "hi-IN-SwaraNeural" },
  ta: { male: "ta-IN-ValluvarNeural", female: "ta-IN-PallaviNeural" },
  te: { male: "te-IN-MohanNeural", female: "te-IN-ShrutiNeural" },
  bn: { male: "bn-IN-BashkarNeural", female: "bn-IN-TanishaaNeural" },
  mr: { male: "mr-IN-ManoharNeural", female: "mr-IN-AarohiNeural" },
  gu: { male: "gu-IN-NiranjanNeural", female: "gu-IN-DhwaniNeural" },
  kn: { male: "kn-IN-GaganNeural", female: "kn-IN-SapnaNeural" },
  ml: { male: "ml-IN-MidhunNeural", female: "ml-IN-SobhanaNeural" },
  ur: { male: "ur-IN-SalmanNeural", female: "ur-IN-GulNeural" },
  pa: { male: "hi-IN-MadhurNeural", female: "hi-IN-SwaraNeural" },
  or: { male: "hi-IN-MadhurNeural", female: "hi-IN-SwaraNeural" },
  "en-in": { male: "en-IN-PrabhatNeural", female: "en-IN-NeerjaExpressiveNeural" },
  "en-us": { male: "en-US-GuyNeural", female: "en-US-JennyNeural" },
  "en-gb": { male: "en-GB-RyanNeural", female: "en-GB-SoniaNeural" },
  "en-au": { male: "en-AU-WilliamNeural", female: "en-AU-NatashaNeural" },
  es: { male: "es-ES-AlvaroNeural", female: "es-ES-ElviraNeural" },
  fr: { male: "fr-FR-HenriNeural", female: "fr-FR-DeniseNeural" },
  de: { male: "de-DE-ConradNeural", female: "de-DE-KatjaNeural" },
  ar: { male: "ar-SA-HamedNeural", female: "ar-SA-ZariyahNeural" },
  ja: { male: "ja-JP-KeitaNeural", female: "ja-JP-NanamiNeural" },
  ko: { male: "ko-KR-InJoonNeural", female: "ko-KR-SunHiNeural" },
  zh: { male: "zh-CN-YunxiNeural", female: "zh-CN-XiaoxiaoNeural" },
  ru: { male: "ru-RU-DmitryNeural", female: "ru-RU-SvetlanaNeural" },
  pt: { male: "pt-BR-AntonioNeural", female: "pt-BR-FranciscaNeural" },
  it: { male: "it-IT-DiegoNeural", female: "it-IT-ElsaNeural" },
};

function detectLanguageKey(text: string, languageHint?: string): string {
  // 1) Respect explicit Unicode scripts in the text FIRST so pronunciation ALWAYS matches the actual words spoken!
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta"; // Tamil
  if (/[\u0C00-\u0C7F]/.test(text)) return "te"; // Telugu
  if (/[\u0980-\u09FF]/.test(text)) return "bn"; // Bengali / Assamese
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu"; // Gujarati
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn"; // Kannada
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml"; // Malayalam
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa"; // Gurmukhi (Punjabi)
  if (/[\u0B00-\u0B7F]/.test(text)) return "or"; // Odia
  if (/[\u3040-\u30FF]/.test(text)) return "ja"; // Japanese
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko"; // Korean
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh"; // Chinese
  if (/[\u0400-\u04FF]/.test(text)) return "ru"; // Russian / Cyrillic

  const hint = String(languageHint || "").trim().toLowerCase();

  // Arabic vs Urdu script disambiguation
  if (/[\u0600-\u06FF]/.test(text)) {
    if (hint.includes("urdu") || hint === "ur" || /[ٹڈڑںےہپچژگ]/.test(text)) return "ur";
    return "ar";
  }

  // Devanagari: Hindi vs Marathi
  if (/[\u0900-\u097F]/.test(text)) {
    if (hint.includes("marathi") || hint === "mr") return "mr";
    return "hi";
  }

  // 2) Hint-based resolution for Latin scripts (Hinglish, English accents, Spanish, French, German, etc.)
  if (hint.includes("hinglish") || hint.includes("hindi") || hint === "hi") return "hi";
  if (hint.includes("tamil") || hint === "ta") return "ta";
  if (hint.includes("telugu") || hint === "te") return "te";
  if (hint.includes("bengali") || hint.includes("bangla") || hint === "bn") return "bn";
  if (hint.includes("marathi") || hint === "mr") return "mr";
  if (hint.includes("gujarati") || hint === "gu") return "gu";
  if (hint.includes("kannada") || hint === "kn") return "kn";
  if (hint.includes("malayalam") || hint === "ml") return "ml";
  if (hint.includes("urdu") || hint === "ur") return "ur";
  if (hint.includes("punjabi") || hint === "pa") return "pa";
  if (hint.includes("odia") || hint === "or") return "or";
  if (hint.includes("spanish") || hint.includes("espa") || hint === "es") return "es";
  if (hint.includes("french") || hint.includes("fran") || hint === "fr") return "fr";
  if (hint.includes("german") || hint.includes("deut") || hint === "de") return "de";
  if (hint.includes("arabic") || hint === "ar") return "ar";
  if (hint.includes("japanese") || hint === "ja") return "ja";
  if (hint.includes("korean") || hint === "ko") return "ko";
  if (hint.includes("chinese") || hint === "zh") return "zh";
  if (hint.includes("russian") || hint === "ru") return "ru";
  if (hint.includes("portuguese") || hint === "pt") return "pt";
  if (hint.includes("italian") || hint === "it") return "it";
  if (hint.includes("us") || hint.includes("american")) return "en-us";
  if (hint.includes("uk") || hint.includes("british")) return "en-gb";
  if (hint.includes("au") || hint.includes("australian")) return "en-au";

  // 3) Hinglish heuristic if no hint was passed
  if (
    /\b(namaste|namaskar|bhai|bhaiya|didi|dost|padhai|chalo|aaj|hum|mera|meri|naam|main|mein|hoon|hun|hai|hain|aap|aapka|karo|karte|samjhte|seekh|awaaz|ladki|bacche|cartoon|kya|kaise|bahut|accha)\b/i.test(
      text
    )
  ) {
    return "hi";
  }

  return "en-in";
}

export function resolveVoiceCharacterRecipe(params: {
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
}): VoiceCharacterRecipe {
  const { voiceId, geminiVoice, gender, style } = params;

  if (voiceId && VOICE_PERSONA_RECIPES[voiceId]) {
    if (voiceId === "niraj_founder_voice") {
      if (geminiVoice === "Kore") return VOICE_PERSONA_RECIPES.woman_priya_mahila;
      if (geminiVoice === "Zephyr") return VOICE_PERSONA_RECIPES.girl_ananya_sweet;
      const founderProfile = getFounderVoiceAcousticProfile();
      // Map the developer sample's median pitch (e.g. 157 Hz) cleanly onto native SSML neural pitch
      // relative to hi-IN-MadhurNeural's natural baseline (~138 Hz) without destructive asetrate warping.
      const ssmlPct =
        founderProfile.hasSample && founderProfile.medianHz > 100
          ? Math.max(-8, Math.min(16, Math.round(((founderProfile.medianHz - 138) / 138) * 75)))
          : 8;
      return {
        ...VOICE_PERSONA_RECIPES.niraj_founder_voice,
        ssmlPitch: `${ssmlPct >= 0 ? "+" : ""}${ssmlPct}%`,
        pitchRatio: 1.0,
        targetTempo: 1.0,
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

function chooseNeuralVoiceName(
  text: string,
  recipe: VoiceCharacterRecipe,
  languageHint?: string
): string {
  const langKey = detectLanguageKey(text, languageHint);
  const useFemale = Boolean(recipe.preferFemaleBaseForChild || recipe.baseGender === "Female");

  // Honor authentic US/UK/AU accent voices when speaking English without regional script
  if (langKey.startsWith("en") && recipe.englishAccentVoice) {
    return recipe.englishAccentVoice;
  }

  const pair = LANGUAGE_NATIVE_VOICES[langKey] || LANGUAGE_NATIVE_VOICES.hi;
  return useFemale ? pair.female : pair.male;
}

/**
 * Builds a clean FFmpeg filter graph that shifts pitch & vocal-tract formants while preserving natural speed
 * and applies broadcast anti-clipping compression + vocal EQ so every character sounds crystal-clear.
 */
function buildFfmpegCharacterFilter(recipe: VoiceCharacterRecipe, sampleRate = 24000): string {
  const filters: string[] = [];
  const pitchRatio = Math.max(0.74, Math.min(1.75, recipe.pitchRatio));
  const rawTempo = recipe.targetTempo / pitchRatio;

  // Only invoke FFmpeg pitch-warping when pitchRatio meaningfully differs from 1.0 (e.g. kids/cartoons).
  // All adult female/girl/male/founder voices use native neural SSML pitch so timbre stays silky & natural!
  if (Math.abs(pitchRatio - 1.0) >= 0.015) {
    const newRate = Math.round(sampleRate * pitchRatio);
    filters.push(`asetrate=${newRate}`);
    filters.push(`aresample=${sampleRate}:resampler=soxr`);
  }

  const t = Math.max(0.55, Math.min(1.65, rawTempo));
  if (Math.abs(t - 1.0) >= 0.015) {
    filters.push(`atempo=${t.toFixed(3)}`);
  }

  filters.push("volume=0.80");

  if (recipe.eqFilter) {
    filters.push(recipe.eqFilter);
  }
  if (recipe.extraFilter) {
    filters.push(recipe.extraFilter);
  }

  filters.push("acompressor=threshold=-20dB:ratio=1.9:attack=16:release=190:makeup=1");
  filters.push("alimiter=limit=0.82:attack=5:release=70:level=disabled");

  return filters.join(",");
}

export async function applyCharacterDspToWav(
  wavBuffer: Buffer,
  recipe: VoiceCharacterRecipe
): Promise<Buffer> {
  const needsTransform =
    Math.abs(recipe.pitchRatio - 1.0) >= 0.03 || Math.abs(recipe.targetTempo - 1.0) >= 0.03;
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

function sanitizeTextForNeuralSpeech(raw: string): string {
  let cleaned = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, " ")
    .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF]/g, " ")
    .replace(/[*#_`~>|[\]()]/g, " ")
    .replace(/[&<>]/g, " ")
    .replace(/\r?\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  // Fix only common brand spelling glitches — NEVER alter natural Hindi words like मेरा / मैं / मैंने!
  cleaned = cleaned.replace(/निरा[जज़]/g, "नीरज").replace(/नीरा[जज़]/g, "नीरज");

  const isHindiContext =
    /[\u0900-\u097F]/.test(cleaned) ||
    /\b(namaste|namaskar|dost|doston|hoon|hun|hain|hai|aapka|aapki|padhai|madad|mera|meri|naam)\b/i.test(
      cleaned
    );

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

async function synthesizeEdgeMp3Buffer(
  cleanText: string,
  neuralVoice: string,
  prosody?: { pitch?: string; rate?: string }
): Promise<Buffer | null> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(neuralVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const hasProsody = Boolean(prosody?.pitch || prosody?.rate);
    const { audioStream } = hasProsody
      ? tts.toStream(cleanText, {
          ...(prosody?.pitch ? { pitch: prosody.pitch } : {}),
          ...(prosody?.rate ? { rate: prosody.rate } : {}),
        })
      : tts.toStream(cleanText);
    const chunks: Buffer[] = [];

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        try {
          tts.close();
        } catch {
          // ignore
        }
        reject(new Error("Neural TTS stream timeout"));
      }, 4_500);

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

async function synthesizePersonaWavBuffer(params: {
  text: string;
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
  language?: string;
}): Promise<Buffer | null> {
  const cleanText = sanitizeTextForNeuralSpeech(params.text);
  if (
    !cleanText ||
    !/[A-Za-z0-9\u0900-\u097F\u0980-\u0D7F\u0600-\u06FF\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(
      cleanText
    )
  ) {
    return null;
  }

  const recipe = resolveVoiceCharacterRecipe(params);
  const primaryVoice = chooseNeuralVoiceName(cleanText, recipe, params.language);
  const prosody =
    recipe.ssmlPitch || recipe.ssmlRate
      ? { pitch: recipe.ssmlPitch, rate: recipe.ssmlRate }
      : undefined;

  let mp3Buffer: Buffer | null = null;
  for (let attempt = 0; attempt < 2 && (!mp3Buffer || mp3Buffer.length < 128); attempt++) {
    try {
      mp3Buffer = await synthesizeEdgeMp3Buffer(cleanText, primaryVoice, prosody);
    } catch {
      mp3Buffer = null;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 90));
      }
    }
  }

  if (!mp3Buffer || mp3Buffer.length < 128) {
    const useFem = Boolean(recipe.preferFemaleBaseForChild || recipe.baseGender === "Female");
    const fallbackVoice = useFem ? "hi-IN-SwaraNeural" : "hi-IN-MadhurNeural";
    try {
      mp3Buffer = await synthesizeEdgeMp3Buffer(cleanText, fallbackVoice, prosody);
    } catch {
      mp3Buffer = null;
    }
  }

  if (!mp3Buffer || mp3Buffer.length < 128) return null;

  try {
    const filter = buildFfmpegCharacterFilter(recipe, 24000);
    const wavBuffer = await runFfmpegPipe(mp3Buffer, "mp3", filter);
    if (!wavBuffer || wavBuffer.length < 128) return null;
    return wavBuffer;
  } catch {
    return null;
  }
}

/**
 * Returns base64-encoded 24kHz mono 16-bit WAV audio (for Voice Studio / Tools / REST API).
 */
export async function synthesizeNeuralPersonaWav(params: {
  text: string;
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
  language?: string;
}): Promise<string | null> {
  const wav = await synthesizePersonaWavBuffer(params);
  return wav ? wav.toString("base64") : null;
}

/**
 * Returns raw 24kHz mono signed 16-bit PCM bytes (strips WAV header) so Live Voice & Video Call
 * WebSockets stream the EXACT SAME Voice Studio voice with zero header pop/click!
 */
export async function synthesizeNeuralPersonaPcm24kBase64(params: {
  text: string;
  voiceId?: string;
  geminiVoice?: string;
  gender?: string;
  style?: string;
  language?: string;
}): Promise<string | null> {
  const wav = await synthesizePersonaWavBuffer(params);
  if (!wav || wav.length <= 44) return null;
  // Locate the 'data' chunk safely inside the RIFF WAV container
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      const start = offset + 8;
      const rawEnd = Math.min(wav.length, start + chunkSize);
      const evenLen = Math.floor((rawEnd - start) / 2) * 2;
      if (evenLen <= 0) return null;
      return wav.subarray(start, start + evenLen).toString("base64");
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return wav.subarray(44).toString("base64");
}
