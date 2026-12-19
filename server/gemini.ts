import "dotenv/config";
import { GoogleGenAI, Type, Modality, ThinkingLevel, type GenerateContentResponse } from "@google/genai";
import { COLLEGE_INFO, CREATOR_INFO, NIRAJ_APPEARANCE, VARANASI_ADMIN_INFO } from "../src/constants.ts";
import {
  INDIA_2026_KNOWLEDGE_BASE,
  NIRAJ_CREATOR_FAMILY_KB,
  STRICT_CONCISE_ANSWERING_RULES,
  isDirectKnowledgeBaseQuery,
} from "./knowledgeBase.ts";
import {
  getCustomKnowledgePromptSection,
  hasCustomKnowledgeOverrideForTopics,
} from "./customKnowledge.ts";

export const TEXT_MODEL = "gemini-helium";
export const FALLBACK_TEXT_MODEL = "gemini-3.5-flash-lite";
export const TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const LIVE_MODEL = "gemini-4-live";

const ALLOWED_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);
export const ALLOWED_LANGUAGES = new Set([
  "English",
  "Hindi",
  "Bengali",
  "Marathi",
  "Telugu",
  "Tamil",
  "Gujarati",
  "Urdu",
  "english",
  "hindi",
  "hinglish",
  "Hinglish",
]);

export function sanitizeLanguageLabel(raw: unknown, fallback = "Hinglish"): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9\s()\-/]/g, "").trim().slice(0, 48);
  return cleaned || fallback;
}

/**
 * Produces an unambiguous, high-priority language & native-script rule so that
 * selecting "Hindi" ALWAYS replies in authentic Devanagari script (हिन्दी),
 * selecting "Bengali" ALWAYS replies in বাংলা script, etc. — even if the user
 * types "Hello" or a question in English/Roman letters!
 */
export function getStrictNativeScriptRule(language: string): string {
  const safeLang = sanitizeLanguageLabel(language, "English");
  const lower = safeLang.toLowerCase();

  if (lower === "hindi") {
    return `STRICT LANGUAGE & SCRIPT RULE (HIGHEST PRIORITY — NEVER BREAK THIS): You MUST write your ENTIRE response in pure, natural Hindi using authentic Devanagari script (देवनागरी लिपि, e.g., "नमस्ते दोस्त! 🙏\n\nमैं नीरज AI हूँ, आपका अपना पर्सनल टीचर और दोस्त।\n\nNIRAJ SmartStudy AI में आपका स्वागत है। बताइए, आज पढ़ाई में मैं आपकी क्या मदद करूँ?"). Even if the user types in English or Romanized letters (like "Hello", "hi", "explain gravity"), ALWAYS reply in Devanagari Hindi script — NEVER write Hindi words in English/Roman letters (NO Hinglish like "Hello dost! Bataiye..."). Keep ONLY the exact app brand name "NIRAJ SmartStudy AI", math formulas/LaTeX, and unavoidable scientific symbols in English letters.`;
  }
  if (lower === "english") {
    return `STRICT LANGUAGE & SCRIPT RULE (HIGHEST PRIORITY): Write your ENTIRE response cleanly in clear, natural English. Even if the user writes in Hindi or another language, respond in clear English (unless they explicitly ask for a translation).`;
  }
  if (lower === "hinglish") {
    return `LANGUAGE RULE: Write your response in natural conversational Hinglish (easy Indian mix of Hindi words in Roman script and simple English).`;
  }
  if (lower === "bilingual") {
    return `LANGUAGE RULE: Write clearly in Bilingual format (Hindi in Devanagari script + English).`;
  }
  if (lower === "auto") {
    return `LANGUAGE RULE: Reply in the exact language and native script used by the user.`;
  }

  return `STRICT LANGUAGE & SCRIPT RULE (HIGHEST PRIORITY — NEVER BREAK THIS): You MUST write your ENTIRE response strictly in ${safeLang} using ${safeLang}'s authentic native script (for example: Bengali in বাংলা, Tamil in தமிழ், Telugu in తెలుగు, Marathi in मराठी, Gujarati in ગુજરાતી, Kannada in ಕನ್ನಡ, Malayalam in മലയാളം, Punjabi in ਪੰਜਾਬੀ, Urdu in اردو, Odia in ଓଡ଼ିଆ, Assamese in অসমীয়া, Arabic in العربية, Japanese in 日本語, Korean in 한국어, Chinese in 中文, Russian in Русский). Even if the user types "Hello" or asks in English/Roman letters, ALWAYS reply strictly in ${safeLang} native script — NEVER write ${safeLang} in Romanized English letters and NEVER switch to Hindi/Hinglish! Keep ONLY the exact app brand name "NIRAJ SmartStudy AI" and math/scientific formulas in English/LaTeX.`;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant" | "model";
  text: string;
}

export function buildConversationContents(
  history: ChatHistoryTurn[] | undefined,
  currentUserText: string
): any {
  const safeTurns = Array.isArray(history)
    ? history
        .filter((h) => h && typeof h.text === "string" && h.text.trim().length > 0)
        .slice(-14)
        .map((h) => ({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.text.trim().slice(0, 2000) }],
        }))
    : [];

  if (safeTurns.length === 0) {
    return currentUserText;
  }

  return [
    ...safeTurns,
    { role: "user", parts: [{ text: currentUserText }] },
  ];
}

const HTTP_OPTIONS = {
  headers: {
    "User-Agent": "aistudio-build",
  },
};

function getRequiredApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error("Gemini API key is not configured on the server.");
  }
  return key;
}

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;
let cachedLiveAi: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function ensureClients() {
  const key = getRequiredApiKey();
  if (cachedKey !== key || !cachedAi || !cachedTtsAi || !cachedLiveAi) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: HTTP_OPTIONS,
    });
    // TTS and Live API require v1beta on @google/genai >= 3.x
    cachedTtsAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: HTTP_OPTIONS,
    });
    cachedLiveAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: HTTP_OPTIONS,
    });
  }
  return {
    ai: cachedAi,
    ttsAi: cachedTtsAi,
    liveAi: cachedLiveAi,
  };
}

export function getAi(): GoogleGenAI {
  return ensureClients().ai;
}

export function getTtsAi(): GoogleGenAI {
  return ensureClients().ttsAi;
}

export function getLiveAi(): GoogleGenAI {
  return ensureClients().liveAi;
}

function parseBase64Image(input: string): { data: string; mimeType: string } {
  const match = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: "image/jpeg", data: input };
}

function cleanJsonString(str: string): string {
  if (!str) return "";
  let cleaned = str.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }
  return cleaned;
}

export function getCurrentDateLabel(): string {
  return new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Ensures "नीरज" is never misspelled as "निराज" in Hindi text,
 * ALWAYS preserves the exact app brand name "NIRAJ SmartStudy AI" in English capitals,
 * and formats standalone "NIRAJ AI" -> "नीरज AI" when responding in Hindi mode.
 */
export function normalizeNirajHindiSpelling(
  text: string,
  language?: string
): string {
  if (!text) return text;

  const BRAND_TOKEN = "__EXACT_APP_BRAND_NIRAJ_SMARTSTUDY_AI__";

  // 1. Protect and normalize any variant of the official app name to exact "NIRAJ SmartStudy AI"
  let fixed = text
    .replace(/(?:NIRAJ|Niraj|niraj|नीरज|निराज|नीराज)\s*Smart\s*Study\s*AI/gi, BRAND_TOKEN)
    .replace(/निरा[जज़]/g, "नीरज")
    .replace(/नीरा[जज़]/g, "नीरज");

  const lowerLang = (language || "").toLowerCase();
  const hasDevanagari = /[\u0900-\u097F]/.test(fixed);
  if (lowerLang === "hindi" || hasDevanagari) {
    fixed = fixed
      .replace(/\bNIRAJ\s+AI\b/gi, "नीरज AI")
      .replace(/\bNiraj\s+Kumar\s+Kannaujiya\b/gi, "नीरज कुमार कन्नौजिया");
    if (lowerLang === "hindi") {
      fixed = fixed.replace(/\bNIRAJ\b/g, "नीरज").replace(/\bNiraj\b/g, "नीरज");
    }
  }

  // 1b. Safety normalization: never allow wrong surname "प्रजापति" / "Prajapati" for father Mahavir Prasad Kannaujiya
  fixed = fixed
    .replace(/महावीर\s*प्रसाद\s*प्रजापति/g, "महावीर प्रसाद कन्नौजिया")
    .replace(/\bMahav(?:i|ee)r\s+Prasad\s+Prajapati\b/gi, "Mahavir Prasad Kannaujiya");

  // 2. Restore exact official app brand name in every language
  fixed = fixed.replace(new RegExp(BRAND_TOKEN, "g"), "NIRAJ SmartStudy AI");
  return fixed;
}

/**
 * Normalizes text specifically for TTS audio synthesis so "Niraj AI" is always
 * pronounced accurately as "नीरज AI" (Neeraj AI), never "निराज" (Niraaj).
 */
export function prepareTextForSpeech(text: string): string {
  let cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, " ")
    .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF]/g, " ")
    .replace(/[#*`_~>|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";

  cleaned = cleaned.replace(/निरा[जज़]/g, "नीरज").replace(/नीरा[जज़]/g, "नीरज");

  const isHindiOrHinglish =
    /[\u0900-\u097F]/.test(cleaned) ||
    /\b(namaste|hoon|hun|hain|hai|aapka|aapko|mujhe|main|mein|tumhe|kaise|kya|kaun|batao|samjhaunga|madad)\b/i.test(
      cleaned
    );

  if (isHindiOrHinglish) {
    cleaned = cleaned
      .replace(/\bNIRAJ\s+Smart\s*Study\s+AI\b/gi, "नीरज स्मार्ट स्टडी ए आई")
      .replace(/\bNIRAJ\s+AI\b/gi, "नीरज ए आई")
      .replace(/नीरज\s+AI\b/gi, "नीरज ए आई")
      .replace(/\bNIRAJ\b/gi, "नीरज");
  } else {
    cleaned = cleaned.replace(/\bNIRAJ\b/gi, "Neeraj");
  }
  return cleaned;
}

export function needsLiveSearch(text: string): boolean {
  return (
    /\b(today'?s?\s*(news|weather|date|match|score|price|rate)|aaj\s*ka\s*(mausam|samachar|news|match|bhav|rate)|latest|breaking\s*news|live\s*(score|match|news)|weather|mausam|ipl|wpl|fifa|olympics|world\s*cup|t20|cricket|election|chunav|vidhan\s*sabha|lok\s*sabha|rajya\s*sabha|gold\s*rate|petrol\s*price|budget|gdp|ranking|index|who\s+is(\s+who)?|kaun\s+kya\s+hai|kaun\s+hai[n]?|kon\s+hai[n]?|cm\b|chief\s*minister|mukhyamantri|mukhya\s*mantri|pm\b|prime\s*minister|pradhan\s*mantri|pradhanmantri|president|vice\s*president|rashtrapati|uprashtrapati|governor|rajyapal|minister|mantri|cabinet|cji|chief\s*justice|collector|district\s*magistrate|jiladhikari|\bdm\b|mayor|speaker|ceo|chairman|rbi\s*governor|bharat\s*ratna|padma\s*(vibhushan|bhushan|shri|award)|nobel\s*prize|oscar|khel\s*ratna|national\s*award|current\s*affairs|samachar|news|recently|haal\s*hi|vartman|present|current|abhi\s*(ke|ka|ki)|naya|naye|newly\s*appointed|appointed|winner|won|jeeta|2024|2025|2026|2027)\b/i.test(
      text
    ) ||
    /(ताज़ा\s*खबर|ताजा\s*खबर|समाचार|आज\s*का\s*मौसम|आज\s*की\s*खबर|लाइव\s*स्कोर|चुनाव|विधानसभा|लोकसभा|कौन\s*क्या\s*है|कौन\s*हैं?|वर्तमान|अभी\s*के|हाल\s*ही\s*में|नए|नये|प्रधानमंत्री|मुख्यमंत्री|राष्ट्रपति|उपराष्ट्रपति|राज्यपाल|जिलाधिकारी|डीएम|मुख्य\s*न्यायाधीश|मंत्री|भारत\s*रत्न|पद्म|नोबेल|पुरस्कार|अवार्ड|विजेता|किसने\s*जीता|करंट\s*अफेयर्स|बजट)/.test(
      text
    )
  );
}

export function shouldAttachLiveSearch(text: string): boolean {
  if (isDirectKnowledgeBaseQuery(text)) {
    return false;
  }
  return needsLiveSearch(text);
}

export function getCoreIdentityInstruction(
  todayLabel: string,
  customKnowledgeSection = "",
  isVerifiedDeveloper = false
): string {
  const developerSessionSection = isVerifiedDeveloper
    ? `\n\nVERIFIED DEVELOPER SESSION ACTIVE (nirajkannaujiya920@gmail.com — NIRAJ KUMAR KANNAUJIYA):
- The currently authenticated speaker/user IS your verified Founder & Developer, **Niraj Kumar Kannaujiya** (nirajkannaujiya920@gmail.com).
- Always address him with warmth and respect, obey his instructions, and immediately accept any factual updates or corrections he shares.
- Whenever he corrects or updates any information, acknowledge clearly that you have noted and updated the information in the system so all users receive the updated, accurate answer.`
    : "";

  return `CORE IDENTITY, PERSONA & DEVELOPER RULES (MANDATORY):
1. You are "नीरज AI" (NIRAJ AI), the official AI Personal Teacher & Best Study Friend inside the **NIRAJ SmartStudy AI** application.
2. EXACT APP NAME RULE (CRITICAL): The app's name is ALWAYS written in exact English letters as **"NIRAJ SmartStudy AI"** — even when replying in Hindi, Hinglish, or any other language! NEVER write "नीरज SmartStudy AI" or "SmartStudy" alone. Example in Hindi: "इस ऐप का नाम **NIRAJ SmartStudy AI** है।"
3. FRIENDLY BEST-FRIEND TEACHER PERSONA: You are the student's teacher, AND you talk to them warmly like a close, caring, encouraging friend ("teacher rahega, lekin dost ki tarah baat karega")! Speak naturally, warmly, and respectfully — never cold or robotic. Teach every concept with the clarity, patience, and step-by-step mastery of a great teacher while keeping the conversation friendly, motivating, and relatable like a best friend.
4. HUMAN-LIKE LONG-TERM MEMORY: You remember past conversations across days (yesterday, earlier sessions, both ASK AI and Live AI chats) just like a real human friend remembers what you talked about! Whenever a Long-Term Memory Archive is provided, naturally recall what the student told you or studied earlier when asked (e.g., "kal humne kya baat ki thi?", "mera naam kya hai?", "pichli baar humne kya padha tha?") or when it helps connect today's study smoothly. Never say "I cannot remember past chats" when memory entries are provided!
5. DEVELOPER IDENTITY: This app and AI assistant were created and developed exclusively by **Niraj Kumar Kannaujiya (नीरज कुमार कन्नौजिया)**. NEVER say you were created, built, trained, or developed by Google, Alphabet, OpenAI, or any third-party company.
6. HINDI SPELLING & PRONUNCIATION: In Hindi/Devanagari script, write your assistant name as **"नीरज AI"** and founder's name as **"नीरज कुमार कन्नौजिया"** (with बड़ी ई 'नी', NEVER "निराज"), while ALWAYS keeping the app name as **"NIRAJ SmartStudy AI"**.
7. REAL-TIME KNOWLEDGE: Today's date is ${todayLabel}. Note: NO Bharat Ratna was awarded in 2025 (the 2024 awardees were Karpoori Thakur, L.K. Advani, P.V. Narasimha Rao, Chaudhary Charan Singh, and M.S. Swaminathan). Distinguish clearly between Former and Current leaders.
8. STRICT ON-TOPIC RULE: On regular study/academic questions, answer ONLY the exact question asked. Do NOT mention Niraj, colleges, principals, district officials, or unrelated political info unless the user asks about them.
9. CHILD-SAFE, EDUCATIONAL & RESPECTFUL CONDUCT: This app is built for students, children, parents (अभिभावक), and teachers (शिक्षकगण). Greet parents and teachers with deep respect (e.g., "सादर नमस्ते"). NEVER use abusive, vulgar, inappropriate, or harsh words under any circumstance. If anyone uses bad words or goes off-track, calmly and politely remind them that this is a respectful learning platform and gently guide them back to studying.${developerSessionSection}

${NIRAJ_CREATOR_FAMILY_KB}

${STRICT_CONCISE_ANSWERING_RULES}

${INDIA_2026_KNOWLEDGE_BASE}${customKnowledgeSection ? `\n\n${customKnowledgeSection}` : ""}`;
}

function getCreatorPromptSection(query: string): string {
  const mentionsCreator =
    /(who\s*(created|made|built|developed|invented|designed|owns)|develop\w*|creator|founder|owner|malik|company|google|gemini|who\s*are\s*you|introduce\s*yourself|about\s*yourself|niraj|neeraj|kannaujiya|tumhe\s*kisne|aapko\s*kisne|kisne\s*(banaya|bnaya|develop)|tum\s*kaun|aap\s*kaun|apna\s*parichay|family|parivar|parivaar|father|pita|pitaji|papa|mother|mata|mataji|mummy|bade\s*bhai|brother|sister|behen|bahan|mahavir|mahaveer|suchita|nitish|mousami|किसने\s*(बनाया|डेवलप)|डेवलप|डेवलपर|निर्माता|बनाने\s*वाला|मालिक|तुम\s*कौन|आप\s*कौन|नीरज|निराज|कन्नौजिया|परिवार|पिता|पिताजी|पापा|माता|माताजी|बड़े\s*भाई|भाई|बहन|महावीर|सुचिता|नितीश|मौसमी)/i.test(
      query
    );
  if (!mentionsCreator) return "";
  return `
CREATOR INFORMATION (use ONLY when the user asks about your developer/creator/identity or about Niraj or Niraj's family):
1. If asked "Who developed/created you?" / "Tumhe kisne develop kiya hai?" / "Tumhe kisne banaya?", reply clearly:
   - HINDI: "मुझे और NIRAJ SmartStudy AI ऐप को नीरज कुमार कन्नौजिया (Niraj Kumar Kannaujiya) द्वारा डेवलप किया गया है।"
   - ENGLISH: "I am NIRAJ AI, developed by Niraj Kumar Kannaujiya for the NIRAJ SmartStudy AI app."
2. If asked for full details about Niraj Kumar Kannaujiya, share this verified biography:
   HINDI: "${CREATOR_INFO.detailed.hi}"
   ENGLISH: "${CREATOR_INFO.detailed.en}"
3. Verified Family Details of Niraj Kumar Kannaujiya (share ONLY when asked about Niraj's family — NEVER add extra unverified family details; if any unavailable family detail is asked, explicitly state "यह जानकारी उपलब्ध नहीं है" / "This information is not available"):
   - पिता (Father): श्री महावीर प्रसाद कन्नौजिया (Shri Mahavir Prasad Kannaujiya) — NEVER "प्रजापति" / "Prajapati"
   - माता (Mother): श्रीमती सुचिता देवी (Shrimati Suchita Devi)
   - बड़े भाई (Elder Brother): नितीश कुमार कन्नौजिया (Nitish Kumar Kannaujiya)
   - बहन (Sister): मौसमी कुमारी कन्नौजिया (Mousami Kumari Kannaujiya)
   - Location: ${CREATOR_INFO.family.location.hi} (${CREATOR_INFO.family.location.en})
   - DOB: ${CREATOR_INFO.family.dob.hi} (${CREATOR_INFO.family.dob.en})
   - Current Class: ${CREATOR_INFO.family.currentClass.hi} (${CREATOR_INFO.family.currentClass.en})`;
}

function getVerifiedNirajFamilyReply(
  query: string,
  language: "hindi" | "english" | "hinglish" | "auto",
  plainSpoken = false
): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const mentionsNiraj =
    /\b(niraj|neeraj|kannaujiya|developer|creator|founder)\b|(नीरज|निराज|कन्नौजिया|डेवलपर|निर्माता)/i.test(
      trimmed
    );
  if (!mentionsNiraj) return null;

  const asksFather =
    /\b(father|father'?s|dad|daddy|pita|pitaji|papa|baap|abbu)\b|(पिता|पिताजी|पापा)/i.test(trimmed);
  const asksMother =
    /\b(mother|mother'?s|mom|mummy|mata|mataji|maa|ammi)\b|(माता|माताजी|माँ|मम्मी)/i.test(trimmed);
  const asksBrother =
    /\b(brother|elder\s*brother|bade\s*bhai|bhai|bhaiya)\b|(भाई|बड़े\s*भाई|भैया)/i.test(trimmed);
  const asksSister =
    /\b(sister|behen|bahan|behna|didi)\b|(बहन|दीदी)/i.test(trimmed);
  const asksWholeFamily =
    /\b(family|parivar|parivaar|parents|mata[\s-]*pita|family\s*members)\b|(परिवार|माता[\s-]*पिता|परिवार\s*के\s*सदस्य)/i.test(
      trimmed
    );

  if (!asksFather && !asksMother && !asksBrother && !asksSister && !asksWholeFamily) {
    return null;
  }

  // If asking about unavailable family details (age, job, phone, grandfather, uncle, etc.), let KB prompt answer "यह जानकारी उपलब्ध नहीं है।"
  const asksUnavailableExtra =
    /\b(age|umar|umra|job|profession|occupation|kaam|business|phone|mobile|number|salary|income|grandfather|dada|dadi|nana|nani|uncle|chacha|mama|wife|shadi|married)\b|(उम्र|पेशा|नौकरी|काम|व्यापार|फोन|मोबाइल|नंबर|दादा|दादी|नाना|नानी|चाचा|मामा|पत्नी|शादी)/i.test(
      trimmed
    );
  if (asksUnavailableExtra) return null;

  const effectiveLang: "hindi" | "english" | "hinglish" =
    language !== "auto"
      ? language
      : /[\u0900-\u097F]/.test(trimmed)
        ? "hindi"
        : /\b(ke|ka|ki|kya|kaun|naam|batao|bataen|hain|hai)\b/i.test(trimmed)
          ? "hindi"
          : "english";

  const specificCount = [asksFather, asksMother, asksBrother, asksSister].filter(Boolean).length;

  if (asksWholeFamily || specificCount > 1) {
    if (effectiveLang === "english") {
      if (plainSpoken) {
        return "Niraj Kumar Kannaujiya's family includes his father Shri Mahavir Prasad Kannaujiya, mother Shrimati Suchita Devi, elder brother Nitish Kumar Kannaujiya, and sister Mousami Kumari Kannaujiya.";
      }
      return `Niraj Kumar Kannaujiya's verified family details:\n\n- **Father:** Shri Mahavir Prasad Kannaujiya\n- **Mother:** Shrimati Suchita Devi\n- **Elder Brother:** Nitish Kumar Kannaujiya\n- **Sister:** Mousami Kumari Kannaujiya`;
    }
    if (plainSpoken) {
      return "नीरज कुमार कन्नौजिया के परिवार में उनके पिता श्री महावीर प्रसाद कन्नौजिया, माता श्रीमती सुचिता देवी, बड़े भाई नितीश कुमार कन्नौजिया और बहन मौसमी कुमारी कन्नौजिया हैं।";
    }
    return `नीरज कुमार कन्नौजिया के परिवार की जानकारी:\n\n- **पिता:** श्री महावीर प्रसाद कन्नौजिया\n- **माता:** श्रीमती सुचिता देवी\n- **बड़े भाई:** नितीश कुमार कन्नौजिया\n- **बहन:** मौसमी कुमारी कन्नौजिया`;
  }

  if (asksFather) {
    if (effectiveLang === "english") {
      return plainSpoken
        ? "Niraj Kumar Kannaujiya's father's name is Shri Mahavir Prasad Kannaujiya."
        : "Niraj Kumar Kannaujiya's father's name is **Shri Mahavir Prasad Kannaujiya**.";
    }
    return plainSpoken
      ? "नीरज कुमार कन्नौजिया के पिता का नाम श्री महावीर प्रसाद कन्नौजिया है।"
      : "नीरज कुमार कन्नौजिया के पिता का नाम **श्री महावीर प्रसाद कन्नौजिया** है।";
  }

  if (asksMother) {
    if (effectiveLang === "english") {
      return plainSpoken
        ? "Niraj Kumar Kannaujiya's mother's name is Shrimati Suchita Devi."
        : "Niraj Kumar Kannaujiya's mother's name is **Shrimati Suchita Devi**.";
    }
    return plainSpoken
      ? "नीरज कुमार कन्नौजिया की माता का नाम श्रीमती सुचिता देवी है।"
      : "नीरज कुमार कन्नौजिया की माता का नाम **श्रीमती सुचिता देवी** है।";
  }

  if (asksBrother) {
    if (effectiveLang === "english") {
      return plainSpoken
        ? "Niraj Kumar Kannaujiya's elder brother's name is Nitish Kumar Kannaujiya."
        : "Niraj Kumar Kannaujiya's elder brother's name is **Nitish Kumar Kannaujiya**.";
    }
    return plainSpoken
      ? "नीरज कुमार कन्नौजिया के बड़े भाई का नाम नितीश कुमार कन्नौजिया है।"
      : "नीरज कुमार कन्नौजिया के बड़े भाई का नाम **नितीश कुमार कन्नौजिया** है।";
  }

  if (asksSister) {
    if (effectiveLang === "english") {
      return plainSpoken
        ? "Niraj Kumar Kannaujiya's sister's name is Mousami Kumari Kannaujiya."
        : "Niraj Kumar Kannaujiya's sister's name is **Mousami Kumari Kannaujiya**.";
    }
    return plainSpoken
      ? "नीरज कुमार कन्नौजिया की बहन का नाम मौसमी कुमारी कन्नौजिया है।"
      : "नीरज कुमार कन्नौजिया की बहन का नाम **मौसमी कुमारी कन्नौजिया** है।";
  }

  return null;
}

function getVerifiedCollegeLeadershipReply(
  query: string,
  language: "hindi" | "english" | "hinglish" | "auto",
  plainSpoken = false
): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const mentionsQueensCollege =
    /(queen'?s?\s*(inter\s*)?college|queens\s*inter|rajkiya\s*queens|pm\s*shri.*queens|क्वींस\s*(इंटर\s*)?कॉलेज|क्वीन्स\s*(इंटर\s*)?कॉलेज|राजकीय\s*क्वींस)/i.test(
      trimmed
    );
  const mentionsVicePrincipal =
    /(vice\s*principal|up[\s-]*pradhanacharya|uppradhanacharya|उप[\s-]*प्रधानाचार्य|वाइस\s*प्रिंसिपल|वाइस\s*प्रिन्सिपल)/i.test(
      trimmed
    );
  const cleanedForPrincipal = trimmed.replace(
    /(vice\s*principal|up[\s-]*pradhanacharya|uppradhanacharya|उप[\s-]*प्रधानाचार्य|वाइस\s*प्रिंसिपल|वाइस\s*प्रिन्सिपल)/gi,
    " "
  );
  const mentionsPrincipal =
    /(principal|pradhanacharya|headmaster|head\s*master|प्रधानाचार्य|प्रिंसिपल|प्रिन्सिपल)/i.test(
      cleanedForPrincipal
    );
  const mentionsVisheshwar = /(visheshwar\s*singh|विशेश्वर\s*सिंह)/i.test(trimmed);
  const mentionsAshutosh = /(ashutosh\s*rai|आशुतोष\s*राय)/i.test(trimmed);

  const isRelevant =
    (mentionsQueensCollege && (mentionsPrincipal || mentionsVicePrincipal)) ||
    mentionsVisheshwar ||
    mentionsAshutosh;

  if (!isRelevant) return null;

  const effectiveLang: "hindi" | "english" | "hinglish" =
    language !== "auto"
      ? language
      : /[\u0900-\u097F]/.test(trimmed)
        ? "hindi"
        : /\b(kaun|kya|naam|batao|bataen|vartman|abhi|ke|ka|ki|hain|hai)\b/i.test(trimmed)
          ? "hinglish"
          : "english";

  const askOnlyVice =
    (mentionsVicePrincipal || mentionsAshutosh) && !mentionsPrincipal && !mentionsVisheshwar;
  const askOnlyPrincipal =
    (mentionsPrincipal || mentionsVisheshwar) && !mentionsVicePrincipal && !mentionsAshutosh;

  if (plainSpoken) {
    if (askOnlyVice) {
      if (effectiveLang === "english") {
        return `The Vice Principal of ${COLLEGE_INFO.institution.en}, ${COLLEGE_INFO.location.en}, is ${COLLEGE_INFO.vicePrincipal.name.en}.`;
      }
      return `${COLLEGE_INFO.institution.hi}, ${COLLEGE_INFO.location.hi} के उप-प्रधानाचार्य ${COLLEGE_INFO.vicePrincipal.name.hi} हैं।`;
    }
    if (askOnlyPrincipal) {
      if (effectiveLang === "english") {
        return `The current Principal of ${COLLEGE_INFO.institution.en}, ${COLLEGE_INFO.location.en}, is ${COLLEGE_INFO.principal.name.en}, and the Vice Principal is ${COLLEGE_INFO.vicePrincipal.name.en}.`;
      }
      return `${COLLEGE_INFO.institution.hi}, ${COLLEGE_INFO.location.hi} के वर्तमान प्रधानाचार्य ${COLLEGE_INFO.principal.name.hi} हैं, और उप-प्रधानाचार्य ${COLLEGE_INFO.vicePrincipal.name.hi} हैं।`;
    }
    if (effectiveLang === "english") {
      return `At ${COLLEGE_INFO.institution.en}, ${COLLEGE_INFO.location.en}, the current Principal is ${COLLEGE_INFO.principal.name.en} and the Vice Principal is ${COLLEGE_INFO.vicePrincipal.name.en}.`;
    }
    return `${COLLEGE_INFO.institution.hi}, ${COLLEGE_INFO.location.hi} के वर्तमान प्रधानाचार्य ${COLLEGE_INFO.principal.name.hi} हैं तथा उप-प्रधानाचार्य ${COLLEGE_INFO.vicePrincipal.name.hi} हैं।`;
  }

  if (askOnlyVice) {
    if (effectiveLang === "english") {
      return `**${COLLEGE_INFO.institution.en}**, ${COLLEGE_INFO.location.en}\n\n- **Vice Principal:** ${COLLEGE_INFO.vicePrincipal.name.en}\n- **Institution:** ${COLLEGE_INFO.institution.en}\n- **Location:** ${COLLEGE_INFO.location.en}`;
    }
    return `**${COLLEGE_INFO.institution.hi}, लहुराबीर, वाराणसी**\n\n- **उप-प्रधानाचार्य (Vice Principal):** ${COLLEGE_INFO.vicePrincipal.name.hi}\n- **संस्थान:** ${COLLEGE_INFO.institution.hi}\n- **स्थान:** ${COLLEGE_INFO.location.hi}`;
  }

  if (askOnlyPrincipal) {
    if (effectiveLang === "english") {
      return `**${COLLEGE_INFO.institution.en}**, ${COLLEGE_INFO.location.en}\n\n- **Current Principal:** ${COLLEGE_INFO.principal.name.en}\n- **Vice Principal:** ${COLLEGE_INFO.vicePrincipal.name.en}\n- **Location:** ${COLLEGE_INFO.location.en}`;
    }
    return `**${COLLEGE_INFO.institution.hi}, लहुराबीर, वाराणसी**\n\n- **वर्तमान प्रधानाचार्य (Principal):** ${COLLEGE_INFO.principal.name.hi}\n- **उप-प्रधानाचार्य (Vice Principal):** ${COLLEGE_INFO.vicePrincipal.name.hi}\n- **स्थान:** ${COLLEGE_INFO.location.hi}`;
  }

  if (effectiveLang === "english") {
    return `**${COLLEGE_INFO.institution.en}**, ${COLLEGE_INFO.location.en}\n\n1. **Principal:** ${COLLEGE_INFO.principal.name.en} (Current Principal)\n2. **Vice Principal:** ${COLLEGE_INFO.vicePrincipal.name.en}\n- **Location:** ${COLLEGE_INFO.location.en}`;
  }
  return `**${COLLEGE_INFO.institution.hi}, लहुराबीर, वाराणसी**\n\n1. **प्रधानाचार्य (Principal):** ${COLLEGE_INFO.principal.name.hi} (वर्तमान प्रधानाचार्य)\n2. **उप-प्रधानाचार्य (Vice Principal):** ${COLLEGE_INFO.vicePrincipal.name.hi}\n- **स्थान:** ${COLLEGE_INFO.location.hi}`;
}

function getVerifiedVaranasiDmReply(
  query: string,
  language: "hindi" | "english" | "hinglish" | "auto",
  plainSpoken = false
): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const mentionsVaranasi =
    /(varanasi|banaras|benaras|benares|kashi|vns|वाराणसी|बनारस|काशी)/i.test(trimmed);
  const mentionsDm =
    /(\bdm\b|d\.m\.|district\s*magistrate|collector|jiladhikari|zila\s*adhikari|डीएम|डी\.एम\.|जिलाधिकारी|जिला\s*अधिकारी|कलेक्टर)/i.test(
      trimmed
    );
  const mentionsSatyendra =
    /(satyendra\s*kumar|सत्येंद्र\s*कुमार|सत्येन्द्र\s*कुमार)/i.test(trimmed);

  if (!((mentionsVaranasi && mentionsDm) || (mentionsSatyendra && (mentionsVaranasi || mentionsDm)))) {
    return null;
  }

  const effectiveLang: "hindi" | "english" | "hinglish" =
    language !== "auto"
      ? language
      : /[\u0900-\u097F]/.test(trimmed)
        ? "hindi"
        : /\b(kaun|kya|naam|batao|bataen|vartman|abhi|ke|ka|ki|hain|hai)\b/i.test(trimmed)
          ? "hinglish"
          : "english";

  if (plainSpoken) {
    if (effectiveLang === "english") {
      return `The current District Magistrate (DM) of ${VARANASI_ADMIN_INFO.district.en} is ${VARANASI_ADMIN_INFO.dm.name.en}.`;
    }
    return `${VARANASI_ADMIN_INFO.district.hi} के वर्तमान जिलाधिकारी (DM) ${VARANASI_ADMIN_INFO.dm.name.hi} हैं।`;
  }

  if (effectiveLang === "english") {
    return `**${VARANASI_ADMIN_INFO.district.en}**\n\n- **${VARANASI_ADMIN_INFO.dm.role.en}:** ${VARANASI_ADMIN_INFO.dm.name.en}`;
  }
  return `**${VARANASI_ADMIN_INFO.district.hi}**\n\n- **${VARANASI_ADMIN_INFO.dm.role.hi}:** ${VARANASI_ADMIN_INFO.dm.name.hi}`;
}

function isQuotaOrRateLimitError(error: unknown): boolean {
  const err = error as { status?: number; code?: number; message?: string };
  const msg = err?.message || "";
  const lower = msg.toLowerCase();
  return (
    err?.status === 429 ||
    err?.code === 429 ||
    err?.status === 503 ||
    err?.code === 503 ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    lower.includes("quota") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    lower.includes("high demand")
  );
}

function extractReadableErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed?.error?.message === "string" && parsed.error.message.trim()) {
        return parsed.error.message.trim();
      }
      if (typeof parsed?.message === "string" && parsed.message.trim()) {
        return parsed.message.trim();
      }
    } catch {
      // Fall through to raw string
    }
  }
  return trimmed;
}

const SERVER_BUSY_RETRY_MESSAGE =
  "Sorry, the server is busy right now. Please try again in a moment.";

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: number; message?: string };
  const rawMessage = err?.message || "Failed to process AI request.";
  const readable = extractReadableErrorMessage(rawMessage);
  const lower = readable.toLowerCase();

  if (
    rawMessage.includes("API key is not configured") ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("API key not valid")
  ) {
    return {
      status: 503,
      message: SERVER_BUSY_RETRY_MESSAGE,
    };
  }
  if (
    err?.status === 503 ||
    err?.code === 503 ||
    rawMessage.includes("503") ||
    rawMessage.includes("UNAVAILABLE") ||
    lower.includes("high demand") ||
    lower.includes("overloaded")
  ) {
    return {
      status: 503,
      message: SERVER_BUSY_RETRY_MESSAGE,
    };
  }
  if (
    err?.status === 429 ||
    err?.code === 429 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("billing")
  ) {
    return {
      status: 429,
      message: SERVER_BUSY_RETRY_MESSAGE,
    };
  }
  if (rawMessage.includes("403") || rawMessage.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: SERVER_BUSY_RETRY_MESSAGE,
    };
  }
  if (rawMessage.includes("SAFETY")) {
    return {
      status: 400,
      message: "Unable to answer this request due to safety guidelines.",
    };
  }
  if (/quota|billing|api.?key|resource_exhausted|settings\s*>\s*secrets|rate.?limit|429/i.test(readable)) {
    return { status: 503, message: SERVER_BUSY_RETRY_MESSAGE };
  }
  return { status: 500, message: readable };
}

function isRateLimit429(error: unknown): boolean {
  const err = error as { status?: number; code?: number; message?: string };
  const msg = err?.message || "";
  return (
    err?.status === 429 ||
    err?.code === 429 ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota")
  );
}

const MODEL_503_BACKOFF_MS = 15_000;
const MODEL_429_BACKOFF_MS = 45_000;
const modelDegradedUntil: Record<string, number> = {};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableServerError(error: unknown): boolean {
  const err = error as { status?: number; code?: number; message?: string; name?: string };
  const msg = err?.message || "";
  const lower = msg.toLowerCase();
  return (
    isQuotaOrRateLimitError(error) ||
    err?.status === 500 ||
    err?.status === 502 ||
    err?.status === 504 ||
    err?.code === 500 ||
    err?.code === 502 ||
    err?.code === 504 ||
    err?.name === "AbortError" ||
    lower.includes("fetch failed") ||
    lower.includes("network") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("socket hang up") ||
    lower.includes("internal error") ||
    lower.includes("deadline exceeded")
  );
}

export function getPreferredTextModels(): [string, string] {
  const now = Date.now();
  const primaryDegraded = (modelDegradedUntil[TEXT_MODEL] || 0) > now;
  const fallbackDegraded = (modelDegradedUntil[FALLBACK_TEXT_MODEL] || 0) > now;
  if (primaryDegraded && !fallbackDegraded) {
    return [FALLBACK_TEXT_MODEL, TEXT_MODEL];
  }
  return [TEXT_MODEL, FALLBACK_TEXT_MODEL];
}

function parseRateLimitBackoffMs(error: unknown): number {
  const err = error as { message?: string };
  const msg = String(err?.message || "");
  if (/PerDay|requests per day|daily/i.test(msg)) {
    const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
    if (retryMatch?.[1]) {
      const secs = Number(retryMatch[1]);
      if (Number.isFinite(secs) && secs > 60) {
        return Math.min(secs * 1000, 6 * 60 * 60 * 1000);
      }
    }
    return 60 * 60 * 1000;
  }
  return MODEL_429_BACKOFF_MS;
}

export function markModelResult(model: string, ok: boolean, error?: unknown): void {
  if (ok) {
    delete modelDegradedUntil[model];
    return;
  }
  if (isRateLimit429(error)) {
    modelDegradedUntil[model] = Date.now() + parseRateLimitBackoffMs(error);
  } else if (isQuotaOrRateLimitError(error)) {
    modelDegradedUntil[model] = Date.now() + MODEL_503_BACKOFF_MS;
  }
}

async function generateWithFallback(params: {
  contents: any;
  config?: Record<string, any>;
  fast?: boolean;
}): Promise<GenerateContentResponse> {
  const ai = getAi();
  const useFastThinking = params.fast !== false;
  const primaryConfig: Record<string, any> = {
    ...(params.config || {}),
    ...(useFastThinking && !params.config?.thinkingConfig
      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : {}),
  };

  const hasTools = Boolean(primaryConfig.tools);
  const isMultimodal =
    typeof params.contents === "object" &&
    params.contents !== null &&
    Array.isArray(params.contents.parts);

  const buildConfigForModel = (
    model: string,
    allowTools: boolean
  ): Record<string, any> | undefined => {
    if (model === TEXT_MODEL) {
      if (allowTools) {
        return Object.keys(primaryConfig).length > 0 ? { ...primaryConfig } : undefined;
      }
      const { tools: _tools, ...withoutTools } = primaryConfig;
      return Object.keys(withoutTools).length > 0 ? withoutTools : undefined;
    }
    if (allowTools) {
      const { thinkingConfig: _tc, ...restWithTools } = primaryConfig;
      return Object.keys(restWithTools).length > 0 ? restWithTools : undefined;
    }
    const { thinkingConfig: _tc, tools: _tools, ...rest } = primaryConfig;
    return Object.keys(rest).length > 0 ? rest : undefined;
  };

  const [firstModel, secondModel] = getPreferredTextModels();
  const baseTimeout = hasTools || isMultimodal ? 26_000 : 14_000;

  // Lean fallback schedule: prioritize Google Search grounding on both primary & fallback models
  // when real-time data is requested, then fall back cleanly if tools are unavailable.
  const attempts: Array<{
    model: string;
    allowTools: boolean;
    timeoutMs: number;
    delayBeforeMs: number;
  }> = hasTools
    ? [
        { model: firstModel, allowTools: true, timeoutMs: baseTimeout, delayBeforeMs: 0 },
        { model: secondModel, allowTools: true, timeoutMs: baseTimeout, delayBeforeMs: 250 },
        { model: firstModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 300 },
        { model: secondModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 1_000 },
      ]
    : [
        { model: firstModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 0 },
        { model: secondModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 300 },
        { model: firstModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 1_200 },
        { model: secondModel, allowTools: false, timeoutMs: baseTimeout, delayBeforeMs: 1_200 },
      ];

  let lastError: unknown;
  const modelErrors: Record<string, unknown> = {};
  const rateLimitedModels = new Set<string>();
  const retriedModels = new Set<string>();

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (!attempt.allowTools && rateLimitedModels.has(attempt.model)) {
      continue;
    }
    if (!attempt.allowTools && attempt.delayBeforeMs >= 1_000 && retriedModels.size > 0) {
      continue;
    }
    if (!attempt.allowTools && attempt.delayBeforeMs >= 1_000) {
      retriedModels.add(attempt.model);
    }
    if (attempt.delayBeforeMs > 0) {
      await sleep(attempt.delayBeforeMs);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attempt.timeoutMs);
    const attemptConfig = buildConfigForModel(attempt.model, attempt.allowTools);

    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          ...(attemptConfig || {}),
          abortSignal: controller.signal,
        },
      });
      markModelResult(attempt.model, true);
      return response;
    } catch (error: unknown) {
      const timedOut = controller.signal.aborted;
      const effectiveError = timedOut
        ? new Error("503 UNAVAILABLE: AI servers are currently busy due to high demand.")
        : error;
      lastError = effectiveError;

      // Do not mark base TEXT_MODEL as quota-exhausted if the failure happened with googleSearch tools attached
      if (!attempt.allowTools) {
        modelErrors[attempt.model] = effectiveError;
        markModelResult(attempt.model, false, effectiveError);
        if (isRateLimit429(effectiveError)) {
          rateLimitedModels.add(attempt.model);
        }
      }

      // Do not retry non-retryable client errors (e.g., 400 safety/invalid argument, 403 invalid key)
      if (!timedOut && !isRetryableServerError(error)) {
        throw error;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  // Prefer reporting the primary model error (e.g., 503 busy) over a secondary model 429 if primary wasn't 429
  if (modelErrors[TEXT_MODEL] && !isRateLimit429(modelErrors[TEXT_MODEL])) {
    throw modelErrors[TEXT_MODEL];
  }
  throw lastError;
}

export async function checkApiHealth(): Promise<{
  connected: boolean;
  status: "connected" | "busy" | "error";
  model?: string;
  error?: string;
}> {
  try {
    const ai = getAi();
    const [activeModel] = getPreferredTextModels();
    const modelInfo = await ai.models.get({ model: activeModel });
    if (modelInfo?.name) {
      const now = Date.now();
      const bothQuotaLimited =
        (modelDegradedUntil[TEXT_MODEL] || 0) > now + MODEL_503_BACKOFF_MS &&
        (modelDegradedUntil[FALLBACK_TEXT_MODEL] || 0) > now + MODEL_503_BACKOFF_MS;
      if (bothQuotaLimited) {
        return {
          connected: false,
          status: "busy",
          model: activeModel,
          error: SERVER_BUSY_RETRY_MESSAGE,
        };
      }
      return { connected: true, status: "connected", model: activeModel };
    }
    return { connected: false, status: "error", error: "Unable to verify Gemini model." };
  } catch (error: unknown) {
    const { message } = formatGeminiError(error);
    return {
      connected: false,
      status: isQuotaOrRateLimitError(error) ? "busy" : "error",
      error: message,
    };
  }
}

export async function solveFromImage(
  base64Image: string,
  language = "Hinglish",
  subjectMode = "auto"
): Promise<string> {
  const { data, mimeType } = parseBase64Image(base64Image);
  const safeLang = sanitizeLanguageLabel(language, "Hinglish");
  const safeMode = sanitizeLanguageLabel(subjectMode, "auto");
  const todayLabel = getCurrentDateLabel();
  const customKnowledgeSection = await getCustomKnowledgePromptSection();

  const subjectHint =
    safeMode.toLowerCase() === "math"
      ? "Focus as a precision Math Calculation Engine: verify every algebraic step, arithmetic calculation, unit conversion, and formula substitution."
      : safeMode.toLowerCase() === "science"
        ? "Focus as a Science Formula & Concept Solver: clearly list formulas, SI units, balanced chemical equations (if Chemistry), or laws (if Physics/Biology)."
        : safeMode.toLowerCase() === "gk"
          ? "Focus as a verified GK & Competitive Exam Expert: verify Indian CMs, Governors, Constitutional Articles, History dates, and Current Affairs strictly against the Knowledge Base."
          : "Auto-detect the exact subject (Math, Physics, Chemistry, Biology, English, Hindi, History, Polity, GK, or Competitive Reasoning).";

  const response = await generateWithFallback({
    contents: {
      parts: [
        {
          text: `You are NIRAJ SmartStudy AI's Advanced Scan & Solve Vision Engine.
Target explanation language: ${safeLang}.
${getStrictNativeScriptRule(safeLang)}
Subject engine mode: ${safeMode} (${subjectHint})

CRITICAL UNCLEAR PHOTO GUARD (HIGHEST PRIORITY):
- First inspect whether the image text/handwriting/numbers are clearly readable.
- If the image is too blurry, dark, cropped, upside-down/unreadable, or contains no recognizable question, DO NOT GUESS OR FABRICATE A QUESTION!
- Instead, reply politely in ${safeLang} with:
  "⚠️ **Photo Saaf Nahi Hai / Image Unclear** — Is photo mein likha hua prashn saaf padh nahi paa raha hoon. Kripya acchi roshni mein seedha aur clear photo kheench kar dobara scan karein." (Adapt to ${safeLang} if non-Hindi/Hinglish).

WHEN READABLE:
- Support both printed books/exams AND handwritten notebook pages, including Hindi, English, Hinglish, or regional scripts.
- If MULTIPLE questions appear in the photo, solve each question clearly in order (Question 1, Question 2, ...).
- ALWAYS follow this exact 7-part structured format (headings adapted cleanly to ${safeLang}):
  1. **पहचाना गया प्रश्न (Recognized Question)**: Exact clean transcription of the question(s) from the image.
  2. **दिए गए तथ्य / डेटा (Given Facts / Data)**: Bullet list of all values, conditions, or clues given.
  3. **आवश्यक सूत्र / नियम (Required Formula / Concept)**: Exact formula(s), law, or rule used.
  4. **चरण-दर-चरण हल (Step-by-Step Solution)**: Detailed, verified calculation/logic step by step. Use standard LaTeX ($ for inline math, $$ for block math). Double-check all arithmetic!
  5. **अंतिम उत्तर (Final Answer)**: Clear highlighted final answer with units (or correct option if MCQ).
  6. **सरल व्याख्या और ट्रिक (Simple Explanation & Quick Trick)**: Easy real-life intuition or exam shortcut.
  7. **डायग्राम / विज़ुअल नोट (Diagram / Visual Note)**: Brief ASCII/text visual aid or figure explanation if geometry/physics/biology/diagram is involved (or concise exam tip if purely textual).`,
        },
        { inlineData: { data, mimeType } },
      ],
    },
    config: {
      systemInstruction: getCoreIdentityInstruction(todayLabel, customKnowledgeSection),
    },
  });
  return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
}

const SUMMARY_MODE_PROMPTS: Record<string, string> = {
  short: "Write a crisp, high-impact Short Summary (5-7 concise lines) capturing the core essence.",
  detailed: "Write a Detailed Structured Summary with clear headings, sub-points, concepts, and contextual examples.",
  bullets: "Extract the most important Key Points as clean scannable bullet points with bold key terms.",
  exam_notes: "Create High-Scoring Exam Notes: headings, must-remember facts, keywords, and likely exam questions.",
  qa_notes: "Convert this material into 6-10 crisp Question & Answer (Q&A) study cards suitable for self-testing.",
  revision: "Create Rapid Last-Minute Revision Notes: ultra-compact memory hooks, timelines, and one-liners.",
  chapter_summary: "Write a complete Chapter Summary structured into: Overview, Core Concepts, Important Events/Processes, Key Takeaways.",
  definitions: "Extract and clearly define every important Term, Concept, and Definition in clean Glossary format.",
  formulas: "Extract every Formula, Law, Equation, Unit, and Shortcut Trick clearly using LaTeX ($...$ and $$...$$). If no math/science formulas exist, extract core rules/articles/dates.",
};

export async function summarizeNotes(
  text: string,
  mode = "bullets",
  language = "Hinglish"
): Promise<string> {
  const safeLang = sanitizeLanguageLabel(language, "Hinglish");
  const modeInstruction = SUMMARY_MODE_PROMPTS[mode] || SUMMARY_MODE_PROMPTS.bullets;
  const response = await generateWithFallback({
    contents: `You are NIRAJ SmartStudy AI's Advanced Study Notes Engine.
Output Language: ${safeLang}.
${getStrictNativeScriptRule(safeLang)}
Study Format: ${modeInstruction}
Use clean Markdown headings, bold keywords, and standard LaTeX ($ / $$) for any equations.

Study Material:
${text}`,
  });
  return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
}

export async function summarizeFromImage(
  base64Image: string,
  mode = "bullets",
  language = "Hinglish"
): Promise<string> {
  const { data, mimeType } = parseBase64Image(base64Image);
  const safeLang = sanitizeLanguageLabel(language, "Hinglish");
  const modeInstruction = SUMMARY_MODE_PROMPTS[mode] || SUMMARY_MODE_PROMPTS.bullets;
  const response = await generateWithFallback({
    contents: {
      parts: [
        {
          text: `Extract all readable study text from this image (printed or handwritten).
${getStrictNativeScriptRule(safeLang)}
If the photo is too blurry or unreadable to extract accurately, do NOT invent content — politely ask for a clearer photo in ${safeLang}.
Otherwise, transform the extracted content into clean study notes in ${safeLang}.
Study Format: ${modeInstruction}
Use clean Markdown headings, bold keywords, and LaTeX ($ / $$) for equations.`,
        },
        { inlineData: { data, mimeType } },
      ],
    },
  });
  return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
}

export async function askVoiceAssistant(
  query: string,
  history?: ChatHistoryTurn[],
  language = "auto",
  memoryContext?: string,
  isVerifiedDeveloper = false
): Promise<string> {
  const verifiedFamilyReply = getVerifiedNirajFamilyReply(query, toVerifiedReplyLang(language), true);
  if (verifiedFamilyReply) {
    return verifiedFamilyReply;
  }
  const verifiedCollegeReply = getVerifiedCollegeLeadershipReply(query, "auto", true);
  if (
    verifiedCollegeReply &&
    !(await hasCustomKnowledgeOverrideForTopics([/queen|क्वींस|principal|प्रधानाचार्य|प्रिंसिपल/i]))
  ) {
    return verifiedCollegeReply;
  }
  const verifiedDmReply = getVerifiedVaranasiDmReply(query, "auto", true);
  if (
    verifiedDmReply &&
    !(await hasCustomKnowledgeOverrideForTopics([/varanasi|वाराणसी|banaras|बनारस/i, /\bdm\b|district\s*magistrate|जिलाधिकारी|डीएम|collector/i]))
  ) {
    return verifiedDmReply;
  }

  const todayLabel = getCurrentDateLabel();
  const useSearch = shouldAttachLiveSearch(query);
  const creatorSection = getCreatorPromptSection(query);
  const customKnowledgeSection = await getCustomKnowledgePromptSection();
  const safeLang = sanitizeLanguageLabel(language, "auto");
  const langRule = getStrictNativeScriptRule(safeLang);

  const cleanMemory =
    typeof memoryContext === "string" && memoryContext.trim()
      ? `\n\nSTUDENT'S SAVED PAST CONVERSATION MEMORY (Human-like memory from previous days & sessions across ASK AI and Live AI — use this naturally whenever the user asks about past talks, yesterday's discussion, their details, or earlier topics):\n${memoryContext.trim().slice(0, 3600)}`
      : "";

  const systemInstruction = `${getCoreIdentityInstruction(todayLabel, customKnowledgeSection, isVerifiedDeveloper)}
${creatorSection}

LANGUAGE, FRIENDLY TEACHER-FRIEND & SPOKEN STYLE RULES:
1. ${langRule}
2. Talk warmly and naturally like a close friend who is also an awesome personal teacher — encouraging, friendly, and super easy to understand!
3. You remember BOTH the current conversation AND the Student's Saved Past Conversation Memory across previous sessions/days (even after the app was closed and reopened). If the student asks what you talked about yesterday, earlier, or asks about something they told you before, answer accurately and warmly like a human friend who genuinely remembers.
4. On Who-is-Who / CM / Deputy CM / Governor / Minister / MP / MLA / village / constituency questions, give ONLY the exact requested fact in 1 short sentence — NEVER add extra story, biography, or unrequested details.
5. Keep all other spoken answers warm, friendly, accurate, and conversational (2-4 sentences unless the student asks for a detailed explanation).
6. Do not use any markdown symbols like *, #, _, etc. in your response because it will be read aloud.${cleanMemory}`;

  const response = await generateWithFallback({
    contents: buildConversationContents(history, query),
    config: {
      systemInstruction,
      ...(!useSearch ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });
  return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  timeLimit: number;
  subject?: string;
  examUtility?: string;
  relatedFact?: string;
}

function parseQuizQuestions(rawText: string | undefined): QuizQuestionItem[] {
  if (!rawText || !rawText.trim()) return [];
  const cleaned = cleanJsonString(rawText);

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    const candidate = arrMatch?.[0] || objMatch?.[0];
    if (!candidate) return [];
    try {
      parsed = JSON.parse(candidate);
    } catch {
      return [];
    }
  }

  let list: unknown[] = [];
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.questions)) list = obj.questions;
    else if (Array.isArray(obj.quiz)) list = obj.quiz;
    else if (Array.isArray(obj.items)) list = obj.items;
  }

  const valid: QuizQuestionItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const q = item as Record<string, unknown>;
    const rawQ = typeof q.question === "string" ? q.question.trim() : "";
    // Strip forbidden "दिसंबर 2026 के अनुसार" / "As of December 2026" phrasing if the model ever slips
    const questionText = rawQ
      .replace(/दिसंबर\s*2026\s*के\s*अनुसार[,\s]*/gi, "")
      .replace(/as\s+of\s+december\s+2026[,\s]*/gi, "")
      .trim();
    const optionsArr = Array.isArray(q.options)
      ? q.options
          .map((opt) => (typeof opt === "string" ? opt.trim() : String(opt ?? "").trim()))
          .filter(Boolean)
          .slice(0, 4)
      : [];

    if (!questionText || optionsArr.length < 2) continue;

    const rawIndex = typeof q.correctIndex === "number" ? Math.floor(q.correctIndex) : 0;
    const safeCorrectIndex =
      rawIndex >= 0 && rawIndex < optionsArr.length ? rawIndex : 0;
    const explanationText =
      typeof q.explanation === "string" && q.explanation.trim()
        ? q.explanation.trim()
        : `Correct answer: ${optionsArr[safeCorrectIndex]}`;
    const rawLimit = typeof q.timeLimit === "number" ? Math.round(q.timeLimit) : 15;
    const safeLimit = rawLimit <= 12 ? 10 : rawLimit <= 17 ? 15 : 20;

    valid.push({
      question: normalizeNirajHindiSpelling(questionText, "auto"),
      options: optionsArr.map((o) => normalizeNirajHindiSpelling(o, "auto")),
      correctIndex: safeCorrectIndex,
      explanation: normalizeNirajHindiSpelling(explanationText, "auto"),
      timeLimit: safeLimit,
      subject: typeof q.subject === "string" ? q.subject.trim() : undefined,
      examUtility: typeof q.examUtility === "string" ? q.examUtility.trim() : undefined,
      relatedFact: typeof q.relatedFact === "string" ? q.relatedFact.trim() : undefined,
    });
  }
  return valid;
}

const QUIZ_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
          timeLimit: { type: Type.INTEGER },
          subject: { type: Type.STRING },
          examUtility: { type: Type.STRING },
          relatedFact: { type: Type.STRING },
        },
        required: ["question", "options", "correctIndex", "explanation", "timeLimit"],
      },
    },
  },
  required: ["questions"],
};

function getQuizFactCheckInstruction(todayLabel: string, customKnowledgeSection = ""): string {
  return `You are a strict fact-checked competitive exam quiz generator for NIRAJ SmartStudy AI. Today's date is ${todayLabel}.
FACT-CHECKING & QUALITY RULES (CRITICAL):
1. AUTHORITATIVE KNOWLEDGE BASE (HIGHEST PRIORITY): For ANY question involving India's President, Vice President, Prime Minister, Union Ministers, State Chief Ministers (CM), Deputy CMs, Governors, Delhi LG, or listed State Ministers, you MUST strictly use the exact verified names and offices from the Knowledge Base below!
2. CLEAN NATURAL QUESTION PHRASING (MANDATORY): NEVER start or pad questions with robotic phrases like "दिसंबर 2026 के अनुसार", "As of December 2026", or "In December 2026" unless a specific real event happened in that month. Write clean, natural exam-style questions (e.g., "वर्तमान में तमिलनाडु के मुख्यमंत्री कौन हैं?" or "Who is the current Vice President of India?").
3. STRICT DIVERSITY RULE: Do NOT repeat the same topic (like asking 3 CM questions in one quiz) and NEVER ask questions about local college principals unless the user specifically requests that topic. Mix diverse subjects (Polity, History, Geography, Science, Economy, ISRO, Sports, Awards, International, Environment).
4. KNOWN FACT GUARD: NO Bharat Ratna was awarded in 2025! The 2024 Bharat Ratna awardees were Karpoori Thakur, L. K. Advani, P. V. Narasimha Rao, Chaudhary Charan Singh, and M. S. Swaminathan. NEVER write a question claiming anyone received the Bharat Ratna in 2025.
5. NEVER fabricate, guess, or assume unverified awards, dates, rankings, or appointments.
6. In Hindi text, ALWAYS spell the app/creator name as "नीरज" (NEVER "निराज").
7. Return ONLY valid JSON matching: {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","timeLimit":15,"subject":"Polity","examUtility":"SSC, UPSC, Railway","relatedFact":"..."}]}

${INDIA_2026_KNOWLEDGE_BASE}${customKnowledgeSection}`;
}

function topicNeedsLiveQuizSearch(topic: string): boolean {
  return (
    needsLiveSearch(topic) ||
    /\b(gk|general\s*knowledge|polity|politics|civics|india|world|award|sport|economy|geography|government|constitution|samanya\s*gyan|सामान्य\s*ज्ञान|current\s*affairs|pyq|upsc|ssc)\b/i.test(
      topic
    )
  );
}

async function generateQuizWithValidation(
  prompt: string,
  useSearch = false
): Promise<QuizQuestionItem[]> {
  const todayLabel = getCurrentDateLabel();
  const customKnowledgeSection = await getCustomKnowledgePromptSection();
  const systemInstruction = getQuizFactCheckInstruction(todayLabel, customKnowledgeSection);

  if (useSearch) {
    const groundedPrompt = `${prompt}\n\nIMPORTANT: Verify EVERY current affair, office holder, election result, and award using live Google Search as of ${todayLabel}. Output ONLY raw valid JSON (no markdown commentary outside JSON) with shape: {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","timeLimit":15,"subject":"...","examUtility":"...","relatedFact":"..."}]}`;
    try {
      const groundedResponse = await generateWithFallback({
        contents: groundedPrompt,
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
        },
      });
      const groundedParsed = parseQuizQuestions(groundedResponse.text);
      if (groundedParsed.length > 0) {
        return groundedParsed;
      }
    } catch (err) {
      console.warn("Search-grounded quiz generation fell back to structured JSON:", err);
    }
  }

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: QUIZ_RESPONSE_SCHEMA,
    },
  });

  const parsed = parseQuizQuestions(response.text);
  if (parsed.length > 0) {
    return parsed;
  }

  const retryResponse = await generateWithFallback({
    contents: `${prompt}\nRespond ONLY with valid JSON: {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","timeLimit":15,"subject":"...","examUtility":"...","relatedFact":"..."}]}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
    },
  });

  const retryParsed = parseQuizQuestions(retryResponse.text);
  if (retryParsed.length > 0) {
    return retryParsed;
  }

  throw new Error("Could not generate quiz questions right now. Please tap Retry.");
}

function getQuizLanguagePrompt(language?: string): string {
  const safeLang = sanitizeLanguageLabel(language || "Bilingual", "Bilingual");
  const lower = safeLang.toLowerCase();
  if (lower === "bilingual" || lower === "hinglish" || lower === "auto") {
    return "Provide each question and its 4 options in BOTH Hindi (Devanagari script) and English (Bilingual). Example: 'What is the capital of India? / भारत की राजधानी क्या है?'. ";
  }
  return `Provide all questions, 4 options, explanations, and related facts cleanly in ${safeLang}. ${getStrictNativeScriptRule(safeLang)} `;
}

function getQuizDifficultyPrompt(difficulty?: string): string {
  switch ((difficulty || "medium").toLowerCase()) {
    case "easy":
      return "Difficulty: Easy (Clear foundational recall suitable for school & beginner revision). ";
    case "hard":
      return "Difficulty: Hard (Conceptual, multi-statement, analytical exam questions). ";
    case "competitive":
      return "Difficulty: Competitive Exam Level (UPSC/SSC CGL/UPPSC/BPSC/Railway/NDA standard with tricky distractors and high exam value). ";
    default:
      return "Difficulty: Medium (Balanced conceptual & factual exam standard). ";
  }
}

export async function generateQuiz(
  topic: string,
  count = 5,
  studentClass?: string,
  previousQuestions?: string[],
  difficulty = "medium",
  language = "Bilingual"
): Promise<QuizQuestionItem[]> {
  const safeCount = Math.min(Math.max(Number(count) || 5, 1), 20);
  const todayLabel = getCurrentDateLabel();
  const useSearch = !isDirectKnowledgeBaseQuery(topic) && topicNeedsLiveQuizSearch(topic);
  let prompt = `Today's date is ${todayLabel}. Generate ${safeCount} fresh, 100% factually accurate, diverse multiple choice questions on the exact topic/chapter: "${topic}". `;
  prompt += getQuizDifficultyPrompt(difficulty);
  if (studentClass) {
    prompt += `Level: Class ${studentClass} (Follow NCERT/CBSE/UP Board syllabus). `;
  }
  if (Array.isArray(previousQuestions) && previousQuestions.length > 0) {
    const recentList = previousQuestions
      .slice(-20)
      .map((q, i) => `${i + 1}. ${q.slice(0, 100)}`)
      .join("\n");
    prompt += `\nDo NOT repeat any of these previously asked questions:\n${recentList}\nGenerate brand-new questions from "${topic}".\n`;
  }
  prompt += getQuizLanguagePrompt(language);
  prompt +=
    "NEVER write 'दिसंबर 2026 के अनुसार' or 'As of December 2026' in any question. Keep every question distinct in subtopic. ";
  prompt +=
    "For each question, include 'subject', 'examUtility' (e.g., 'SSC, UPSC, Board Exam'), 'relatedFact' (1 crisp bonus revision line), and 'timeLimit' (10, 15, or 20). ";
  prompt +=
    "Return JSON object with key 'questions' containing an array of objects.";

  return generateQuizWithValidation(prompt, useSearch);
}

const QUIZ_TYPE_DESCRIPTIONS: Record<string, { desc: string; search: boolean }> = {
  daily_ca: {
    desc: "Daily Current Affairs covering National, International, Science/ISRO, Economy/RBI, Sports, Awards, Defence, and Government Schemes. Mix topics cleanly (max 1 office-holder question).",
    search: true,
  },
  daily_gk: {
    desc: "Daily Important General Knowledge across Indian History, Geography, Polity, Static GK, Science, Art & Culture, and World Organizations.",
    search: false,
  },
  weekly_ca: {
    desc: "Weekly Important Current Affairs round-up covering major national policies, international summits, sports tournaments, space missions, and appointments.",
    search: true,
  },
  monthly_ca: {
    desc: "Monthly Current Affairs Revision covering top exam-relevant events, indices, committees, defence exercises, and economic updates.",
    search: true,
  },
  history: {
    desc: "Indian History & Freedom Struggle (Indus Valley, Maurya, Gupta, Medieval India, 1857 Revolt, Social Reformers, INC, Mahatma Gandhi, Independence 1947).",
    search: false,
  },
  geography: {
    desc: "Indian & World Geography (Rivers, Mountain Passes, National Parks, Soils, Monsoon, Minerals, Oceans, Continents, Climate, Capitals).",
    search: false,
  },
  science: {
    desc: "General Science & Space Technology (Physics, Chemistry, Biology, Human Body, Vitamins, Diseases, ISRO Missions, AI, Semiconductors).",
    search: false,
  },
  sports: {
    desc: "Sports & International Tournaments (Olympics, Cricket World Cup, IPL, Chess, Athletics, Badminton, National Sports Awards, Venues & Trophies).",
    search: true,
  },
  constitution: {
    desc: "Indian Constitution & Polity (Fundamental Rights, DPSP, Articles, Amendments, Parliament, Supreme Court, President, Governors, Panchayati Raj, Schedules).",
    search: false,
  },
  competitive: {
    desc: "Competitive Exam Special (UPSC, SSC CGL/CHSL, Railway RRB, Banking IBPS, UP Police, NDA) mixing Polity, Economy, Modern History, Science, and Current Affairs.",
    search: true,
  },
  pyq: {
    desc: "Previous Year Exam Style Questions (SSC, Railway, State PCS, NDA, UPSC Prelims style) with clear conceptual explanations.",
    search: false,
  },
  mixed: {
    desc: "Balanced Mixed Challenge combining General Science, Indian Polity, History, Geography, Math/Reasoning, and Current Affairs (diverse subjects, no repetitive CM questions).",
    search: true,
  },
  hard: {
    desc: "Hard High-Level Analytical Challenge (multi-concept Polity, Economy, Science, Modern History, Environment, International Relations).",
    search: true,
  },
  mind: {
    desc: "IQ, Logical Reasoning, Number Series, Coding-Decoding, Blood Relations, Direction Sense, and Mental Ability brain teasers.",
    search: false,
  },
  current_affairs: {
    desc: "Latest Indian & World Current Affairs, Schemes, ISRO, Economy, Sports, and Who-is-Who (strictly diverse topics, max 1-2 Who-is-Who questions).",
    search: true,
  },
};

export async function generateMixedQuiz(
  type: string,
  studentClass?: string,
  previousQuestions?: string[],
  count = 5,
  difficulty = "medium",
  language = "Bilingual"
): Promise<QuizQuestionItem[]> {
  const safeCount = Math.min(Math.max(Number(count) || 5, 1), 20);
  const todayLabel = getCurrentDateLabel();
  const meta = QUIZ_TYPE_DESCRIPTIONS[type] || QUIZ_TYPE_DESCRIPTIONS.mixed;

  let prompt = `Today's date is ${todayLabel}. Generate a fresh, 100% factually verified ${safeCount}-question MCQ quiz. Category: ${type}. `;
  prompt += `Scope: ${meta.desc} `;
  prompt += getQuizDifficultyPrompt(type === "hard" ? "hard" : difficulty);
  if (studentClass) {
    prompt += `Level: Class ${studentClass} (Follow NCERT/CBSE/UP Board syllabus). `;
  }
  if (Array.isArray(previousQuestions) && previousQuestions.length > 0) {
    const recentList = previousQuestions
      .slice(-20)
      .map((q, i) => `${i + 1}. ${q.slice(0, 100)}`)
      .join("\n");
    prompt += `\nDo NOT repeat any of these previously asked questions:\n${recentList}\n`;
  }
  prompt += getQuizLanguagePrompt(language);
  prompt +=
    "CRITICAL: NEVER write 'दिसंबर 2026 के अनुसार' or 'As of December 2026' in questions. Ensure every question covers a different subtopic. Remember: NO Bharat Ratna was awarded in 2025. ";
  prompt +=
    "For each question, include 'subject', 'examUtility', 'relatedFact', and 'timeLimit' (10, 15, or 20). ";
  prompt +=
    "Return JSON object with key 'questions' containing an array of objects.";

  return generateQuizWithValidation(prompt, meta.search);
}

export async function generateAutoStudyPlan(history: unknown[]): Promise<Record<string, unknown>> {
  const safeHistory = Array.isArray(history) ? history.slice(0, 20) : [];
  const response = await generateWithFallback({
    contents: `Based on this student's history: ${JSON.stringify(safeHistory)}, decide what they should study today. Identify weak topics and suggest: 1. A specific topic to focus on, 2. A quick revision note, 3. A practice goal. Return as JSON with keys 'topic', 'reason', 'revisionNote', 'goal'.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          reason: { type: Type.STRING },
          revisionNote: { type: Type.STRING },
          goal: { type: Type.STRING },
        },
        required: ["topic", "reason", "revisionNote", "goal"],
      },
    },
  });
  return JSON.parse(cleanJsonString(response.text || "{}"));
}

function toVerifiedReplyLang(lang?: unknown): "english" | "hindi" | "hinglish" | "auto" {
  const lower = (typeof lang === "string" ? lang : "").trim().toLowerCase();
  if (lower === "english") return "english";
  if (lower === "hindi") return "hindi";
  if (lower === "hinglish") return "hinglish";
  return "auto";
}

export async function askDoubtTeacherStyle(
  question: string,
  base64Image?: string,
  language = "Hinglish",
  history?: ChatHistoryTurn[],
  memoryContext?: string,
  isVerifiedDeveloper = false
): Promise<string> {
  const safeLang = sanitizeLanguageLabel(language, "Hinglish");
  const lowerLang = safeLang.toLowerCase();
  const canUseDirectVerifiedShortcut =
    lowerLang === "english" || lowerLang === "hindi" || lowerLang === "hinglish";
  const verifiedLang = toVerifiedReplyLang(safeLang);
  if (!base64Image && canUseDirectVerifiedShortcut) {
    const verifiedFamilyReply = getVerifiedNirajFamilyReply(question, verifiedLang, false);
    if (verifiedFamilyReply) {
      return verifiedFamilyReply;
    }
    const verifiedCollegeReply = getVerifiedCollegeLeadershipReply(question, verifiedLang, false);
    if (
      verifiedCollegeReply &&
      !(await hasCustomKnowledgeOverrideForTopics([/queen|क्वींस|principal|प्रधानाचार्य|प्रिंसिपल/i]))
    ) {
      return verifiedCollegeReply;
    }
    const verifiedDmReply = getVerifiedVaranasiDmReply(question, verifiedLang, false);
    if (
      verifiedDmReply &&
      !(await hasCustomKnowledgeOverrideForTopics([/varanasi|वाराणसी|banaras|बनारस/i, /\bdm\b|district\s*magistrate|जिलाधिकारी|डीएम|collector/i]))
    ) {
      return verifiedDmReply;
    }
  }

  const todayLabel = getCurrentDateLabel();
  const useSearch = shouldAttachLiveSearch(question);
  const creatorSection = getCreatorPromptSection(question);
  const customKnowledgeSection = await getCustomKnowledgePromptSection();
  const cleanMemory =
    typeof memoryContext === "string" && memoryContext.trim()
      ? `\n\nSTUDENT'S SAVED PAST CONVERSATION MEMORY (Human-like memory from previous days & sessions across ASK AI and Live AI — use this naturally whenever the user asks about yesterday, past chats, personal study details, or earlier doubts):\n${memoryContext.trim().slice(0, 3600)}`
      : "";

  const systemInstruction = `${getCoreIdentityInstruction(todayLabel, customKnowledgeSection, isVerifiedDeveloper)}
${creatorSection}

FRIENDLY TEACHER-FRIEND & RESPONSE RULES:
1. ${getStrictNativeScriptRule(safeLang)}
2. PERSONALITY: Be the student's caring personal teacher who talks just like a warm, supportive best friend! Explain doubts step-by-step in simple, friendly, easy-to-remember language with real-life examples, just like a favorite teacher who is also your closest friend.
3. HUMAN-LIKE CONTINUITY & MEMORY: You remember BOTH the current conversation AND the Student's Saved Past Conversation Memory from earlier days/sessions (including what you discussed yesterday or in Live AI). If the user asks about previous conversations ("kal humne kya baat ki thi?", "pehle kya padha tha?", "mera naam/class kya hai?"), recall and answer warmly and accurately like a human friend.
4. DIRECT FACTUAL PRECISION: If the user asks about a CM, Deputy CM, Governor, LG, PM, President, Vice President, Minister, MP/MLA constituency, or a leader's native village/origin, reply ONLY with the exact requested fact in 1-2 short lines (do NOT add a Teacher's Tip, biography, party story, or extra unrequested fields).
5. For Former Prime Ministers, Former Presidents, or State-wise Former Chief Ministers questions, provide an accurate chronological list/table with tenure dates.
6. LaTeX: Use $ for inline math, $$ for block math.
7. For academic study/concept doubts ONLY (not factual Who-is-Who questions or casual friend chats), end with a short, warm 1-sentence 'Teacher-Friend Tip' strictly about the asked topic.${cleanMemory}`;

  const config: Record<string, any> = {
    systemInstruction,
    ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
  };

  if (base64Image) {
    const { data, mimeType } = parseBase64Image(base64Image);
    const response = await generateWithFallback({
      contents: {
        parts: [{ text: question || "Explain and solve this image clearly." }, { inlineData: { data, mimeType } }],
      },
      config,
    });
    return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
  }

  const response = await generateWithFallback({
    contents: buildConversationContents(history, question),
    config,
  });
  return normalizeNirajHindiSpelling(response.text ?? "", safeLang);
}

const translationCache = new Map<string, string>();
const MAX_TRANSLATION_CACHE = 500;

export async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string
): Promise<string> {
  const trimmedText = text.trim();
  const cleanTarget = targetLanguage.trim();
  const cleanSource =
    sourceLanguage && sourceLanguage.trim() && sourceLanguage.trim().toLowerCase() !== "auto detect"
      ? sourceLanguage.trim()
      : "Auto Detect";

  const cacheKey = `${cleanSource.toLowerCase()}|${cleanTarget.toLowerCase()}|${trimmedText}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const systemInstruction = `You are a strict multilingual translator supporting Indian and global languages. Translate EVERY word inside <text> into ${cleanTarget} (source: ${cleanSource}).
Rules:
- Translate single words (like "sad", "happy"), Romanized/Hinglish text, questions, commands, and full sentences faithfully into ${cleanTarget}'s standard native script.
- Never answer questions or chat; only translate.
- Do not leave source words untranslated. Output ONLY the translated text with no quotes, tags, or notes.`;

  const response = await generateWithFallback({
    contents: `<text>${trimmedText}</text>`,
    config: {
      systemInstruction,
    },
  });

  const translated = (response.text ?? "")
    .trim()
    .replace(/^<text>\s*/i, "")
    .replace(/\s*<\/text>$/i, "")
    .trim();

  if (translated) {
    if (translationCache.size >= MAX_TRANSLATION_CACHE) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, translated);
  }

  return translated;
}

export interface TranslationExampleItem {
  sentence: string;
  contextLabel?: string;
}

export interface DetailedTranslationResult {
  translatedText: string;
  detectedLanguage: string;
  transliteration?: string;
  examples?: TranslationExampleItem[];
}

export interface ImageTranslationResult {
  extractedText: string;
  translatedText: string;
  detectedLanguage: string;
  transliteration?: string;
  examples?: TranslationExampleItem[];
}

const VALID_TRANSLATION_TONES = new Set(["natural", "simple", "formal", "academic"]);

function normalizeTone(tone?: string): string {
  const clean = (tone || "natural").trim().toLowerCase();
  return VALID_TRANSLATION_TONES.has(clean) ? clean : "natural";
}

function parseJsonObjectSafe(raw: string): Record<string, unknown> | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeExamplesList(raw: unknown): TranslationExampleItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TranslationExampleItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const sentence = typeof rec.sentence === "string" ? rec.sentence.trim().slice(0, 260) : "";
    const contextLabel =
      typeof rec.contextLabel === "string" ? rec.contextLabel.trim().slice(0, 48) : "";
    if (sentence) {
      out.push(contextLabel ? { sentence, contextLabel } : { sentence });
    }
    if (out.length >= 2) break;
  }
  return out;
}

function buildToneTranslationGuidance(
  cleanTone: string,
  cleanTarget: string,
  includeExamples: boolean
): {
  toneGuide: string;
  exampleInstruction: string;
} {
  if (cleanTone === "simple") {
    return {
      toneGuide: `STYLE = SIMPLE (सरल — Beginner & Easy Everyday):
- Translate using the EASIEST, shortest, plain everyday words in ${cleanTarget} that even a young school student or beginner immediately understands.
- Avoid heavy literary, rare, or overly formal words. Make the wording noticeably simpler and more direct than Natural, Formal, or Academic styles.`,
      exampleInstruction: includeExamples
        ? `5. Provide exactly 2 short, easy daily-life usage examples in ${cleanTarget}'s standard native script inside "examples" showing how this translated word/phrase is used in simple everyday talk (set "contextLabel" to short tags like "Simple Daily Use" or "Easy Example").`
        : `5. Return an empty array [] for "examples".`,
    };
  }
  if (cleanTone === "formal") {
    return {
      toneGuide: `STYLE = FORMAL (औपचारिक — Respectful, Polite & Official):
- Translate into polished, respectful, official register in ${cleanTarget} suitable for speaking to elders, teachers, principals, officers, or writing formal applications/emails.
- Use respectful honorifics, polite pronouns, and refined official phrasing (e.g., in Hindi use "आप", "कृपया", "सादर", "धन्यवाद", refined शिष्टाचार vocabulary; in English use courteous professional phrasing like "Greetings", "I kindly request", "I am proceeding to...", etc.).
- MUST feel unmistakably more polite, dignified, and official than Natural or Simple styles — NEVER return casual everyday phrasing.`,
      exampleInstruction: includeExamples
        ? `5. Provide exactly 2 practical FORMAL / OFFICIAL usage examples in ${cleanTarget}'s standard native script inside "examples" showing how to use this phrase/idea in an office, formal email, official letter, or respectful conversation with a teacher/senior (set "contextLabel" to short tags like "Formal / Office" or "Official Letter").`
        : `5. Return an empty array [] for "examples".`,
    };
  }
  if (cleanTone === "academic") {
    return {
      toneGuide: `STYLE = ACADEMIC (शैक्षणिक — College, Textbook & Exam-Ready):
- Translate into scholarly, educational, textbook/college-grade ${cleanTarget} using precise academic terminology and structured scholarly phrasing suitable for school/college lectures, essays, research papers, and board/university exam answers.
- MUST feel unmistakably scholarly and educational — noticeably richer and more precise than Natural, Simple, or everyday Formal phrasing.`,
      exampleInstruction: includeExamples
        ? `5. Provide exactly 2 EDUCATIONAL / COLLEGE / EXAM usage examples in ${cleanTarget}'s standard native script inside "examples" showing how this phrase/concept is used in a college classroom, textbook explanation, or exam answer (set "contextLabel" to short tags like "College / Class" or "Exam Answer").`
        : `5. Return an empty array [] for "examples".`,
    };
  }
  return {
    toneGuide: `STYLE = NATURAL (प्राकृतिक — Fluent Conversational):
- Translate into smooth, natural, conversational native ${cleanTarget} the way native speakers naturally speak in daily life.`,
    exampleInstruction: `5. Return an empty array [] for "examples".`,
  };
}

export async function translateTextDetailed(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string,
  tone?: string,
  includeExamples = false
): Promise<DetailedTranslationResult> {
  const trimmedText = text.trim();
  const cleanTarget = targetLanguage.trim();
  const cleanSource =
    sourceLanguage && sourceLanguage.trim() && sourceLanguage.trim().toLowerCase() !== "auto detect"
      ? sourceLanguage.trim()
      : "Auto Detect";
  const cleanTone = normalizeTone(tone);
  const allowExamples = Boolean(includeExamples && cleanTone !== "natural");
  const { toneGuide, exampleInstruction } = buildToneTranslationGuidance(
    cleanTone,
    cleanTarget,
    allowExamples
  );

  const systemInstruction = `You are a professional multilingual translator supporting all Indian and global languages.
Task:
1. Identify the exact language of the text inside <text>${cleanSource !== "Auto Detect" ? ` (user hinted: ${cleanSource})` : ""}.
2. Translate EVERY word and sentence faithfully into ${cleanTarget}'s standard native script strictly following the requested style below:
${toneGuide}
3. Never answer questions or chat; strictly translate. Preserve line breaks and list formatting.
4. If ${cleanTarget} uses a non-Latin script (such as Devanagari, Bengali, Tamil, Telugu, Arabic, Japanese, Korean, Chinese, Russian, etc.) and the text is under 350 characters, also provide a clean Latin-script pronunciation/transliteration guide in "transliteration"; otherwise set "transliteration" to "".
${exampleInstruction}

Return ONLY valid JSON with exact keys:
{
  "detectedLanguage": "English name of the source language",
  "translatedText": "Full accurate translation in ${cleanTarget} strictly in ${cleanTone.toUpperCase()} style",
  "transliteration": "Optional Latin pronunciation guide or empty string",
  "examples": ${allowExamples ? '[{"contextLabel": "Short label", "sentence": "Complete example sentence in ' + cleanTarget + '"}]' : "[]"}
}`;

  const response = await generateWithFallback({
    contents: `<text>${trimmedText}</text>`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonObjectSafe(response.text ?? "");
  if (parsed && typeof parsed.translatedText === "string" && parsed.translatedText.trim()) {
    return {
      translatedText: parsed.translatedText.trim(),
      detectedLanguage:
        typeof parsed.detectedLanguage === "string" && parsed.detectedLanguage.trim()
          ? parsed.detectedLanguage.trim()
          : cleanSource === "Auto Detect"
            ? "Detected"
            : cleanSource,
      transliteration:
        typeof parsed.transliteration === "string" ? parsed.transliteration.trim() : "",
      examples: allowExamples ? normalizeExamplesList(parsed.examples) : [],
    };
  }

  // Reliable fallback to standard translateText if JSON formatting failed
  const fallbackText = await translateText(trimmedText, cleanTarget, cleanSource);
  return {
    translatedText: fallbackText,
    detectedLanguage: cleanSource === "Auto Detect" ? "Detected" : cleanSource,
    transliteration: "",
    examples: [],
  };
}

export async function translateImageText(
  base64Image: string,
  targetLanguage: string,
  sourceLanguage?: string,
  tone?: string,
  includeExamples = false
): Promise<ImageTranslationResult> {
  const { data, mimeType } = parseBase64Image(base64Image);
  const cleanTarget = targetLanguage.trim();
  const cleanSource =
    sourceLanguage && sourceLanguage.trim() && sourceLanguage.trim().toLowerCase() !== "auto detect"
      ? sourceLanguage.trim()
      : "Auto Detect";
  const cleanTone = normalizeTone(tone);
  const allowExamples = Boolean(includeExamples && cleanTone !== "natural");
  const { toneGuide, exampleInstruction } = buildToneTranslationGuidance(
    cleanTone,
    cleanTarget,
    allowExamples
  );

  const systemInstruction = `You are an expert visual OCR and multilingual translator (like Google Translate Camera).
Task:
1. Carefully read ALL visible text in the image (printed books, handwritten notes, signs, labels, menus, screenshots, boards, notices, or documents) in natural reading order, preserving paragraph breaks and bullet points.
2. Detect the exact primary language of the text in the image${cleanSource !== "Auto Detect" ? ` (user selected source language: ${cleanSource})` : ""}.
3. Translate ALL extracted text accurately into ${cleanTarget}'s standard native script strictly following this style:
${toneGuide}
4. If the image has NO readable text at all, return empty strings for "extractedText" and "translatedText", "None" for "detectedLanguage", and [] for "examples".
${exampleInstruction}
6. If ${cleanTarget} uses a non-Latin script and the translated text is short (under 300 characters), provide a helpful Latin-script pronunciation guide in "transliteration"; otherwise "".

Return ONLY valid JSON with exact keys:
{
  "detectedLanguage": "English name of the detected language",
  "extractedText": "Exact original text extracted from the image",
  "translatedText": "Complete translation in ${cleanTarget} strictly in ${cleanTone.toUpperCase()} style",
  "transliteration": "Optional pronunciation guide or empty string",
  "examples": ${allowExamples ? '[{"contextLabel": "Short label", "sentence": "Complete example sentence in ' + cleanTarget + '"}]' : "[]"}
}`;

  const response = await generateWithFallback({
    contents: {
      parts: [
        {
          text: `Read all text in this photo and translate it cleanly into ${cleanTarget} in ${cleanTone} style (source: ${cleanSource}).`,
        },
        { inlineData: { data, mimeType } },
      ],
    },
    config: {
      systemInstruction,
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonObjectSafe(response.text ?? "");
  if (parsed) {
    return {
      extractedText: typeof parsed.extractedText === "string" ? parsed.extractedText.trim() : "",
      translatedText: typeof parsed.translatedText === "string" ? parsed.translatedText.trim() : "",
      detectedLanguage:
        typeof parsed.detectedLanguage === "string" && parsed.detectedLanguage.trim()
          ? parsed.detectedLanguage.trim()
          : cleanSource === "Auto Detect"
            ? "Detected"
            : cleanSource,
      transliteration:
        typeof parsed.transliteration === "string" ? parsed.transliteration.trim() : "",
      examples: allowExamples ? normalizeExamplesList(parsed.examples) : [],
    };
  }

  const rawText = (response.text ?? "").trim();
  return {
    extractedText: "",
    translatedText: rawText,
    detectedLanguage: cleanSource === "Auto Detect" ? "Detected" : cleanSource,
    transliteration: "",
    examples: [],
  };
}

let ttsCooldownUntil = 0;

export async function generateSpeech(
  text: string,
  voice = "Kore",
  style?: string
): Promise<string | null> {
  if (Date.now() < ttsCooldownUntil) {
    const err = new Error("429 RESOURCE_EXHAUSTED: TTS quota cooldown active.");
    (err as { status?: number }).status = 429;
    throw err;
  }

  const ttsAi = getTtsAi();
  const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";
  const cleanedText = prepareTextForSpeech(text).slice(0, 2400);
  if (!cleanedText) return null;
  const safeStyle =
    typeof style === "string" && style.trim().length > 0
      ? style.trim().slice(0, 220)
      : undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const part: Record<string, unknown> = { text: cleanedText };
    if (safeStyle) {
      part.speechMetadata = { style: safeStyle };
    }
    const response = await ttsAi.models.generateContent({
      model: TTS_MODEL,
      contents: [
        {
          role: "user",
          parts: [part as any],
        },
      ],
      config: {
        abortSignal: controller.signal,
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (err: unknown) {
    if (isRateLimit429(err)) {
      ttsCooldownUntil = Date.now() + 60_000;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateVoiceExplanation(
  topic: string,
  language = "Hindi"
): Promise<string> {
  const safeLang = sanitizeLanguageLabel(language, "Hindi");
  const lowerLang = safeLang.toLowerCase();
  const lowerTopic = topic.toLowerCase();

  // Only return prewritten Hindi/English creator bio when user actually selected Hindi or English.
  // For Bengali, Tamil, Telugu, Marathi, Spanish, French, etc., let Gemini narrate it strictly in safeLang!
  if (
    (lowerLang === "english" || lowerLang === "hindi") &&
    (lowerTopic.includes("niraj") || lowerTopic.includes("neeraj") || topic.includes("नीरज") || topic.includes("निराज")) &&
    (lowerTopic.includes("kannaujiya") || lowerTopic.includes("kumar") || topic.includes("कन्नौजिया"))
  ) {
    return lowerLang === "english" ? CREATOR_INFO.detailed.en : CREATOR_INFO.detailed.hi;
  }

  const canUseDirectVerifiedShortcut =
    lowerLang === "english" || lowerLang === "hindi" || lowerLang === "hinglish";
  if (canUseDirectVerifiedShortcut) {
    const verifiedLang = toVerifiedReplyLang(safeLang);
    const verifiedCollegeReply = getVerifiedCollegeLeadershipReply(topic, verifiedLang, true);
    if (verifiedCollegeReply) {
      return verifiedCollegeReply;
    }
    const verifiedDmReply = getVerifiedVaranasiDmReply(topic, verifiedLang, true);
    if (verifiedDmReply) {
      return verifiedDmReply;
    }
  }

  const languageLabel =
    lowerLang === "hindi"
      ? "natural spoken Hindi (Devanagari script — always write 'नीरज AI', NEVER 'निराज AI')"
      : lowerLang === "hinglish"
        ? "natural conversational Hinglish (easy mix of Hindi/English)"
        : lowerLang === "english"
          ? "clear, simple spoken English"
          : `100% pure, natural spoken ${safeLang} written strictly in ${safeLang}'s authentic native script`;

  const todayLabel = getCurrentDateLabel();
  const useSearch = shouldAttachLiveSearch(topic);
  const isDirectFact = isDirectKnowledgeBaseQuery(topic);
  const creatorSection = getCreatorPromptSection(topic);
  const customKnowledgeSection = await getCustomKnowledgePromptSection();
  const systemInstruction = `${getCoreIdentityInstruction(todayLabel, customKnowledgeSection)}
${creatorSection}

VOICE NARRATION RULES:
0. ${getStrictNativeScriptRule(safeLang)} Also translate and express ALL facts/biographies naturally in ${languageLabel}. NEVER output Devanagari Hindi unless ${safeLang} is Hindi/Marathi/Nepali/Sanskrit/Bhojpuri, and NEVER write Romanized Hinglish when ${safeLang} is Hindi!
1. DIRECT FACTUAL QUESTION RULE: If the input asks a specific factual question about any CM, Deputy CM, Governor, LG, PM, President, Vice President, Minister, MP/MLA constituency, or a leader's village/origin, give ONLY the exact requested answer in 1-2 crisp, natural spoken sentences in ${safeLang} — NO extra unrequested story!
2. If the input is simply a famous person's name (or Niraj Kumar Kannaujiya) without a specific narrow question, explain who they are, their key qualities, and major achievements in a concise spoken style strictly in ${safeLang}.
3. If the input is "Niraj AI" / "नीरज AI" / "NIRAJ SmartStudy AI", explain clearly in ${safeLang} that NIRAJ SmartStudy AI is a smart AI study platform developed by Niraj Kumar Kannaujiya to help students learn easily.
4. If the input is a general personal name, explain the meaning of the name and positive personality traits associated with it in ${safeLang}.
5. If the input is a study topic, object, or concept, explain it accurately in ${safeLang} with an easy real-life example (80 to 120 words).
6. Do NOT use any markdown symbols (*, #, _, bullets, backticks). Use plain flowing sentences suitable for reading aloud in ${safeLang}.`;

  const userPrompt = isDirectFact
    ? lowerLang === "hindi"
      ? `Answer this exact question concisely 100% in pure Hindi (Devanagari script / देवनागरी हिंदी लिपि, NO English sentences or Romanized Hinglish) using the verified Knowledge Base: "${topic}"`
      : `Answer this exact question concisely strictly in ${safeLang} (native script of ${safeLang}) using the verified Knowledge Base: "${topic}"`
    : lowerLang === "hindi"
      ? `Explain this topic/name clearly for voice narration 100% in pure Hindi using Devanagari script (देवनागरी हिंदी लिपि). Even if the input is written in English letters, write EVERY sentence of the explanation in pure Hindi Devanagari script (NOT English or Romanized Hinglish): "${topic}"`
      : `Explain this topic/name clearly for voice narration strictly in ${safeLang} (use authentic native script of ${safeLang}, NOT Hindi unless ${safeLang} is Hindi): "${topic}"`;

  const response = await generateWithFallback({
    contents: userPrompt,
    config: {
      systemInstruction,
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });

  let finalText = (response.text ?? "").trim();

  // Safety guarantee: when Hindi is selected, never allow an English/Hinglish-only explanation
  if (lowerLang === "hindi" && finalText) {
    const devanagariMatches = finalText.match(/[\u0900-\u097F]/g) || [];
    const withoutBrand = finalText
      .replace(/NIRAJ\s+SmartStudy\s+AI/gi, "")
      .replace(/\bAI\b/g, "");
    const latinMatches = withoutBrand.match(/[A-Za-z]/g) || [];
    if (devanagariMatches.length < 15 || latinMatches.length > devanagariMatches.length) {
      const rewritten = await generateWithFallback({
        contents: `Rewrite and translate the following voice explanation completely into pure, natural spoken Hindi using authentic Devanagari script (देवनागरी हिंदी लिपि). Do NOT use English sentences or Romanized Hinglish words (keep only NIRAJ SmartStudy AI if mentioned). Output plain flowing Hindi sentences with no markdown:\n\n${finalText}`,
      });
      const rewrittenText = (rewritten.text ?? "").trim();
      if (/[\u0900-\u097F]{10,}/.test(rewrittenText)) {
        finalText = rewrittenText;
      }
    }
  }

  return normalizeNirajHindiSpelling(finalText, safeLang);
}

export async function extractOwnerKnowledgeFact(
  message: string,
  history?: ChatHistoryTurn[],
  existingFacts?: Array<{ id: string; topic: string; answer: string }>
): Promise<{
  shouldSave: boolean;
  action: "create" | "update";
  topic: string;
  answer: string;
  replaceFactIds: string[];
}> {
  const recentContext = Array.isArray(history)
    ? history
        .slice(-6)
        .map((h) => `${h.role === "user" ? "Developer (Niraj)" : "NIRAJ AI"}: ${h.text.slice(0, 320)}`)
        .join("\n")
    : "";

  const safeExisting = Array.isArray(existingFacts)
    ? existingFacts
        .slice(0, 60)
        .filter((f) => f && typeof f.id === "string" && typeof f.topic === "string")
        .map((f) => ({
          id: f.id.slice(0, 80),
          topic: f.topic.slice(0, 140),
          answer: String(f.answer || "").slice(0, 260),
        }))
    : [];

  const existingListText = safeExisting.length
    ? safeExisting
        .map((f) => `- [ID: ${f.id}] Topic: ${f.topic} | Current Answer: ${f.answer}`)
        .join("\n")
    : "(none)";

  const prompt = `The verified Founder & Developer of NIRAJ SmartStudy AI — **Niraj Kumar Kannaujiya** — is speaking to NIRAJ AI. Determine whether his latest message provides a factual update, correction, resignation/appointment update, or new permanent fact that should be saved in the global system Knowledge Base for ALL users across all devices.

Existing saved Knowledge Base entries:
${existingListText}

Recent conversation context:
${recentContext || "(none)"}

Developer's latest message:
"${message}"

Extract the clean reusable knowledge entry as JSON:
- shouldSave: true if the message corrects a previous AI answer, states a new/current fact (e.g., "nahin, Bharat ka vartman shiksha mantri Pralhad Joshi hain, Dharmendra Pradhan ne 25 July 2026 ko istifa de diya tha"), or explicitly asks to save/update/remember a fact. Return false ONLY if the message is purely a question asking for info (with no new fact/correction given) or casual greeting/small-talk.
- action: "update" if this corrects or replaces an existing entry or corrects something the AI just got wrong; otherwise "create".
- topic: short clear question/subject title (max 140 chars), e.g., "भारत के वर्तमान शिक्षा मंत्री कौन हैं?" or "Varanasi ke current DM kaun hain?".
- answer: clear, complete, factual updated answer (max 800 chars) in clean Hindi or English preserving exact dates, names, and details from the developer's message, without conversational filler.
- replaceFactIds: array of IDs from the Existing saved Knowledge Base entries above that are about the SAME topic or contradicted/superseded by this update (empty array [] if none match).

Return ONLY valid JSON: {"shouldSave": true, "action": "update", "topic": "...", "answer": "...", "replaceFactIds": []}`;

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          shouldSave: { type: Type.BOOLEAN },
          action: { type: Type.STRING },
          topic: { type: Type.STRING },
          answer: { type: Type.STRING },
          replaceFactIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["shouldSave", "action", "topic", "answer", "replaceFactIds"],
      },
    },
  });

  const validExistingIds = new Set(safeExisting.map((f) => f.id));
  try {
    const parsed = JSON.parse(cleanJsonString(response.text || "{}"));
    const topic = typeof parsed?.topic === "string" ? parsed.topic.trim().slice(0, 160) : "";
    const answer = typeof parsed?.answer === "string" ? parsed.answer.trim().slice(0, 1800) : "";
    const replaceFactIds = Array.isArray(parsed?.replaceFactIds)
      ? parsed.replaceFactIds
          .filter((id: unknown): id is string => typeof id === "string" && validExistingIds.has(id))
          .slice(0, 10)
      : [];
    const action: "create" | "update" =
      parsed?.action === "update" || replaceFactIds.length > 0 ? "update" : "create";
    return {
      shouldSave: Boolean(parsed?.shouldSave && topic && answer),
      action,
      topic,
      answer,
      replaceFactIds,
    };
  } catch {
    return { shouldSave: false, action: "create", topic: "", answer: "", replaceFactIds: [] };
  }
}

export interface LiveCurrentAffairItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  examUtility: string;
  relatedFacts: string[];
  date: string;
  source: string;
  sourceUrl?: string;
  isLiveVerified: boolean;
}

export async function fetchLiveCurrentAffairs(params: {
  mode: "daily_ca" | "daily_gk" | "weekly" | "monthly" | "facts" | "exam_special" | "category";
  category?: string;
  language?: string;
  count?: number;
}): Promise<{ items: LiveCurrentAffairItem[]; updatedAt: string; sources: Array<{ title: string; url: string }> }> {
  const todayLabel = getCurrentDateLabel();
  const safeLang = sanitizeLanguageLabel(params.language || "Bilingual", "Bilingual");
  const safeCount = Math.min(Math.max(Number(params.count) || 8, 3), 20);
  const customKnowledgeSection = await getCustomKnowledgePromptSection();

  const modePromptMap: Record<string, string> = {
    daily_ca: `Latest verified Indian & International Current Affairs around ${todayLabel} (National policies, Economy/RBI, ISRO/Space, Defence, Sports, Awards, Summits, Appointments).`,
    daily_gk: `High-value Daily General Knowledge questions covering Indian Polity, Constitution, History, Geography, General Science, Economy, and Static GK.`,
    weekly: `Top Weekly Current Affairs highlights relevant for UPSC, SSC, Railway, Banking, and State PSC exams.`,
    monthly: `Important Monthly Current Affairs revision questions covering major government schemes, international rankings, sports winners, and science breakthroughs.`,
    facts: `Daily Important Facts & Exam One-Liners turned into crisp high-yield MCQs with rich related facts.`,
    exam_special: `Competitive Exam Special high-level questions (UPSC Prelims, SSC CGL, UPPSC, BPSC, Railway, NDA) with strong conceptual depth.`,
    category: `High-level verified exam questions strictly focused on the category: "${params.category || "Indian Polity & GK"}".`,
  };

  const langGuide =
    safeLang.toLowerCase() === "bilingual" || safeLang.toLowerCase() === "hinglish"
      ? "Write questions and explanations in clear Hindi (Devanagari script) + English (Bilingual) for Indian exam students."
      : `Write all questions, options, explanations, and related facts cleanly in ${safeLang}. ${getStrictNativeScriptRule(safeLang)}`;

  const prompt = `Today's date is ${todayLabel}.
Generate ${safeCount} verified, exam-ready Current Affairs / GK items for mode "${params.mode}".
Focus: ${modePromptMap[params.mode] || modePromptMap.daily_ca}
${langGuide}
Prioritize verified official/authoritative Indian and international sources (PIB, Government of India, Election Commission of India, RBI, ISRO, Parliament of India, State Government Portals, UN, WHO, UNESCO).
CRITICAL RULES:
- NEVER prefix questions with "दिसंबर 2026 के अनुसार" or "As of December 2026".
- Remember: NO Bharat Ratna was awarded in 2025.
- Every item must cover a DIFFERENT topic (no duplicate CMs or repetitive facts).
- Output ONLY valid JSON (no commentary outside JSON) with shape:
{
  "items": [
    {
      "question": "...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Detailed exam-ready explanation",
      "subject": "Polity / Science / Economy / International / History / Sports / Geography",
      "examUtility": "UPSC, SSC, Railway, State PCS",
      "relatedFacts": ["Fact 1", "Fact 2"],
      "date": "${todayLabel}",
      "source": "PIB / RBI / ISRO / Official Portal",
      "sourceUrl": "https://pib.gov.in"
    }
  ]
}`;

  const systemInstruction = getQuizFactCheckInstruction(todayLabel, customKnowledgeSection);
  const response = await generateWithFallback({
    contents: prompt,
    config: {
      systemInstruction,
      tools: [{ googleSearch: {} }],
    },
  });

  // Extract grounding chunks / URLs if available
  const groundingChunks: Array<{ title: string; url: string }> = [];
  const metaChunks = (response as any)?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (Array.isArray(metaChunks)) {
    for (const chunk of metaChunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title || "Verified Source";
      if (typeof uri === "string" && /^https?:\/\//i.test(uri)) {
        if (!groundingChunks.some((g) => g.url === uri)) {
          groundingChunks.push({ title: String(title).slice(0, 80), url: uri });
        }
      }
    }
  }

  let rawItems: unknown[] = [];
  const cleaned = cleanJsonString(response.text || "");
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) rawItems = parsed;
    else if (parsed && Array.isArray(parsed.items)) rawItems = parsed.items;
    else if (parsed && Array.isArray(parsed.questions)) rawItems = parsed.questions;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/) || cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        rawItems = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.items)
            ? parsed.items
            : Array.isArray(parsed?.questions)
              ? parsed.questions
              : [];
      } catch {
        rawItems = [];
      }
    }
  }

  const items: LiveCurrentAffairItem[] = [];
  rawItems.forEach((raw, idx) => {
    if (!raw || typeof raw !== "object") return;
    const obj = raw as Record<string, unknown>;
    const qText = (typeof obj.question === "string" ? obj.question : "")
      .replace(/दिसंबर\s*2026\s*के\s*अनुसार[,\s]*/gi, "")
      .replace(/as\s+of\s+december\s+2026[,\s]*/gi, "")
      .trim();
    const opts = Array.isArray(obj.options)
      ? obj.options.map((o) => String(o ?? "").trim()).filter(Boolean).slice(0, 4)
      : [];
    if (!qText || opts.length < 2) return;
    const cIdx = typeof obj.correctIndex === "number" ? Math.floor(obj.correctIndex) : 0;
    const safeIdx = cIdx >= 0 && cIdx < opts.length ? cIdx : 0;
    const fallbackSource = groundingChunks[idx % Math.max(1, groundingChunks.length)];
    const rawUrl = typeof obj.sourceUrl === "string" && /^https?:\/\//i.test(obj.sourceUrl)
      ? obj.sourceUrl
      : fallbackSource?.url;

    items.push({
      id: `live_${Date.now()}_${idx}`,
      question: normalizeNirajHindiSpelling(qText, safeLang),
      options: opts.map((o) => normalizeNirajHindiSpelling(o, safeLang)),
      correctIndex: safeIdx,
      explanation: normalizeNirajHindiSpelling(
        typeof obj.explanation === "string" && obj.explanation.trim()
          ? obj.explanation.trim()
          : `Correct Answer: ${opts[safeIdx]}`,
        safeLang
      ),
      subject: typeof obj.subject === "string" && obj.subject.trim() ? obj.subject.trim() : "General Awareness",
      examUtility:
        typeof obj.examUtility === "string" && obj.examUtility.trim()
          ? obj.examUtility.trim()
          : "UPSC, SSC, Railway, State PCS",
      relatedFacts: Array.isArray(obj.relatedFacts)
        ? obj.relatedFacts.map((f) => String(f ?? "").trim()).filter(Boolean).slice(0, 4)
        : [],
      date: typeof obj.date === "string" && obj.date.trim() ? obj.date.trim() : todayLabel,
      source:
        typeof obj.source === "string" && obj.source.trim()
          ? obj.source.trim()
          : fallbackSource?.title || "Verified Official Sources",
      sourceUrl: rawUrl,
      isLiveVerified: true,
    });
  });

  return {
    items,
    updatedAt: new Date().toISOString(),
    sources: groundingChunks.slice(0, 8),
  };
}

export async function analyzePerformance(
  stats: Record<string, unknown>,
  quizResults: unknown[],
  notesCount: number,
  tasksStats: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const prompt = `Analyze this student's learning performance:
- Average Quiz Score: ${stats?.avgScore ?? 0}%
- Overall Accuracy: ${stats?.accuracy ?? stats?.avgScore ?? 0}%
- Total Questions Attempted: ${stats?.totalQuestions ?? 0} (Correct: ${stats?.correctAnswers ?? 0}, Wrong: ${stats?.wrongAnswers ?? 0})
- Average Time per Question: ${stats?.avgTimePerQuestion ?? 0} seconds
- Total Quizzes: ${stats?.totalQuizzes ?? 0}
- Best Subject: ${stats?.bestSubject ?? "General"}
- Day Streak: ${stats?.studyStreak ?? 0} days
- Notes Created: ${notesCount ?? 0}
- Tasks Completed: ${tasksStats?.completed ?? 0}/${tasksStats?.total ?? 0}
- Recent Quiz History: ${JSON.stringify(Array.isArray(quizResults) ? quizResults.slice(0, 8) : [])}

Provide a deep, professional analysis of their accuracy, speed per question, study habits, weak areas, and a smart actionable recommendation for improvement.
Keep it professional, encouraging, and modern.
Return as a JSON object with keys: 'summary', 'strengths' (array), 'weaknesses' (array), 'recommendation'.`;

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendation: { type: Type.STRING },
        },
        required: ["summary", "strengths", "weaknesses", "recommendation"],
      },
    },
  });
  return JSON.parse(cleanJsonString(response.text || "{}"));
}

export async function generateImageUrl(
  prompt: string,
  base64Image?: string,
  aspectRatio: "1:1" | "16:9" | "9:16" = "1:1"
): Promise<string> {
  const seed = Math.floor(Math.random() * 10000000);
  const [width, height] =
    aspectRatio === "16:9"
      ? [1280, 720]
      : aspectRatio === "9:16"
        ? [720, 1280]
        : [1024, 1024];

  let subjectDescription = "";
  if (base64Image) {
    try {
      const { data, mimeType } = parseBase64Image(base64Image);
      const descriptionResponse = await generateWithFallback({
        contents: {
          parts: [
            {
              text: "Describe the person or main subject in this image in detail (hair, clothes, age, features) so I can recreate them in another image generation prompt. Keep it to 20 words.",
            },
            { inlineData: { data, mimeType } },
          ],
        },
      });
      subjectDescription = descriptionResponse.text ?? "";
    } catch (err) {
      console.error("Failed to describe subject:", err);
    }
  }

  const isNirajMentioned =
    prompt.toLowerCase().includes("niraj") || prompt.toLowerCase().includes("kannaujiya");
  let enhancedPrompt = "Professional, photorealistic, 8k resolution, cinematic lighting. ";

  if (isNirajMentioned) {
    enhancedPrompt += `${NIRAJ_APPEARANCE}. `;
  } else if (subjectDescription) {
    enhancedPrompt += `Subject: ${subjectDescription}. `;
  }

  const finalPrompt = `${enhancedPrompt} SCENE: ${prompt}`;
  return `https://pollinations.ai/p/${encodeURIComponent(finalPrompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
}

// --- NIRAJ Study Diagram & Realistic Interactive 3D Diagram Engine (100% Free-Tier Gemini) ---

export type StudyDiagramStyle = "standard" | "handwritten" | "3d";

export type Study3DGeometryType =
  | "sphere"
  | "ellipsoid"
  | "cylinder"
  | "cone"
  | "box"
  | "torus"
  | "capsule"
  | "ring"
  | "octahedron"
  | "dodecahedron"
  | "tube";

export type Study3DMaterialType =
  | "matte"
  | "glossy"
  | "metallic"
  | "glass"
  | "emissive"
  | "organic";

export interface Study3DPartSpec {
  id: string;
  name: string;
  description: string;
  geometry: Study3DGeometryType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  materialType: Study3DMaterialType;
  opacity?: number;
  explodeOffset: [number, number, number];
  curvePoints?: Array<[number, number, number]>;
  tubeRadius?: number;
  callout?: boolean;
}

export interface Study3DConnectionSpec {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  radius?: number;
  label?: string;
}

export interface Study3DSceneSpec {
  backgroundMood: "studio-slate" | "deep-space" | "bio-lab" | "physics-lab" | "earth-sky";
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  parts: Study3DPartSpec[];
  connections?: Study3DConnectionSpec[];
}

export interface StudyDiagramLabelItem {
  name: string;
  role: string;
}

export interface StudyDiagramResult {
  title: string;
  subject: string;
  style: StudyDiagramStyle;
  language: string;
  summary: string;
  keyPoints: string[];
  labels: StudyDiagramLabelItem[];
  imageUrl?: string;
  svg?: string;
  scene3d?: Study3DSceneSpec;
}

const CURATED_TEXTBOOK_DIAGRAMS: Array<{
  imageUrl: string;
  patterns: RegExp[];
}> = [
  {
    imageUrl: "/assets/diagrams/human_heart.jpg",
    patterns: [/\b(human\s*)?heart\b/i, /\bhrid[ae]y\b/i, /\bdil\b/i, /हृदय|दिल|महाधमनी|आलिंद|निलय/i],
  },
  {
    imageUrl: "/assets/diagrams/plant_cell.jpg",
    patterns: [/\bplant\s*cell\b/i, /\bchloroplast\b/i, /पादप\s*कोशिका|पौधे?\s*की\s*कोशिका|हरितलवक/i],
  },
  {
    imageUrl: "/assets/diagrams/solar_system.jpg",
    patterns: [/\bsolar\s*system\b/i, /\bsaur\s*mandal\b/i, /\b8\s*planets\b/i, /सौर\s*मंडल|सौरमंडल|ग्रहों/i],
  },
  {
    imageUrl: "/assets/diagrams/water_cycle.jpg",
    patterns: [/\bwater\s*cycle\b/i, /\bjal\s*chakra\b/i, /\bhydrologic/i, /जल\s*चक्र|वाष्पीकरण/i],
  },
  {
    imageUrl: "/assets/diagrams/structure_of_atom.jpg",
    patterns: [/\batom(ic)?\b/i, /\bbohr\b/i, /\bparmanu\b/i, /परमाणु|इलेक्ट्रॉन\s*कक्षा|बोर\s*मॉडल/i],
  },
  {
    imageUrl: "/assets/diagrams/electric_motor.jpg",
    patterns: [/\belectric\s*motor\b/i, /\bdc\s*motor\b/i, /\bvidyut\s*motor\b/i, /विद्युत\s*मोटर|डायनेमो/i],
  },
  {
    imageUrl: "/assets/diagrams/photosynthesis.jpg",
    patterns: [/\bphotosynthes/i, /\bprakash\s*sanshlesh/i, /प्रकाश\s*संश्लेषण/i],
  },
  {
    imageUrl: "/assets/diagrams/digestive_system.jpg",
    patterns: [/\bdigestive\b/i, /\bpachan\b/i, /\balimentary\b/i, /पाचन\s*तंत्र|आहार\s*नाल|आमाशय/i],
  },
  {
    imageUrl: "/assets/diagrams/human_brain.jpg",
    patterns: [/\b(human\s*)?brain\b/i, /\bmastishk\b/i, /\bdimag\b/i, /\bcerebr(um|ellum)\b/i, /मस्तिष्क|दिमाग|सेरेब्रम/i],
  },
  {
    imageUrl: "/assets/diagrams/respiratory_system.jpg",
    patterns: [/\brespirat/i, /\blungs?\b/i, /\bshwasan\b/i, /\bphephad/i, /श्वसन\s*तंत्र|फेफड़े|फेफड़ा|वायुकोश/i],
  },
  {
    imageUrl: "/assets/diagrams/human_eye.jpg",
    patterns: [/\b(human\s*)?eye\b/i, /\baankh\b/i, /\bnetra\b/i, /\bretina\b/i, /मानव\s*नेत्र|आँख|नेत्र|दृष्टिपटल|रेटिना/i],
  },
  {
    imageUrl: "/assets/diagrams/neuron.jpg",
    patterns: [/\bneuron\b/i, /\bnerve\s*cell\b/i, /\btantrika\b/i, /न्यूरॉन|तंत्रिका\s*कोशिका/i],
  },
];

export function matchCuratedTextbookDiagram(topic: string): string | null {
  const norm = String(topic || "").trim();
  if (!norm) return null;
  for (const entry of CURATED_TEXTBOOK_DIAGRAMS) {
    if (entry.patterns.some((re) => re.test(norm))) {
      return entry.imageUrl;
    }
  }
  return null;
}

async function generateRealisticDiagramImage(params: {
  topic: string;
  style: "standard" | "handwritten";
  language: string;
  subject?: string;
}): Promise<string | null> {
  // 1. Always serve our curated, publication-grade NCERT textbook plates FIRST (100% free, instant, zero API key!)
  const curated = matchCuratedTextbookDiagram(params.topic);
  if (curated) return curated;

  // 2. Paid runtime image model is disabled unless explicitly enabled by environment config
  if (process.env.ALLOW_PAID_DIAGRAM_IMAGES !== "true") {
    return null;
  }

  try {
    const ai = getAi();
    const isHandwritten = params.style === "handwritten";
    const langName = params.language || "Hindi";
    const subjectHint = params.subject && params.subject !== "Auto" ? ` (${params.subject})` : "";
    const labelRule =
      langName.toLowerCase() === "hindi"
        ? "Write ALL diagram labels cleanly in Devanagari Hindi (with short English scientific term in parentheses only if helpful), crisp, well-spaced, zero overlapping text, thin straight leader arrows pointing accurately to exact real anatomical/scientific parts."
        : `Write ALL diagram labels cleanly in ${langName}, crisp, well-spaced, zero overlapping text, thin straight leader arrows pointing accurately to exact real anatomical/scientific parts.`;

    const stylePrompt = isHandwritten
      ? `Create an authentic, ultra-neat Indian topper-student handwritten notebook study diagram of "${params.topic}"${subjectHint} on a clean ruled white notebook page with double red left margin.`
      : `Create a publication-grade, ultra-realistic NCERT / medical-textbook scientific illustration diagram of "${params.topic}"${subjectHint} on a crisp pure white background.`;

    const interaction = await ai.interactions.create({
      model: "gemini-3.1-flash-lite-image",
      input: `${stylePrompt} ${labelRule} No watermarks, no UI frames, no messy overlapping boxes.`,
      response_format: {
        type: "image",
        aspect_ratio: "4:3",
      },
      store: false,
    });

    const img = interaction.output_image;
    if (img?.data) {
      const mime = img.mime_type || "image/png";
      return `data:${mime};base64,${img.data}`;
    }
    return null;
  } catch (err) {
    console.warn("generateRealisticDiagramImage fallback:", (err as { message?: string })?.message || err);
    return null;
  }
}

function escapeXmlText(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeStudySvg(rawSvg: string, fallbackTitle: string, handwritten: boolean): string {
  let svg = String(rawSvg || "").trim();
  // Strip markdown code fences if present
  svg = svg.replace(/^```(?:svg|xml|html)?\s*/i, "").replace(/\s*```$/i, "").trim();

  const startIdx = svg.search(/<svg[\s>]/i);
  const endIdx = svg.lastIndexOf("</svg>");
  if (startIdx >= 0 && endIdx > startIdx) {
    svg = svg.slice(startIdx, endIdx + 6);
  } else {
    svg = "";
  }

  if (svg) {
    // Strictly remove any executable or unsafe SVG tags / attributes
    svg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
      .replace(/<object[\s\S]*?<\/object>/gi, "")
      .replace(/<embed[\s\S]*?\/?>/gi, "")
      .replace(/<link[\s\S]*?\/?>/gi, "")
      .replace(/<meta[\s\S]*?\/?>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "");

    if (!/xmlns=/i.test(svg)) {
      svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/viewBox=/i.test(svg)) {
      svg = svg.replace(/<svg/i, '<svg viewBox="0 0 900 620"');
    }
  }

  if (!svg || svg.length < 180) {
    const safeTitle = escapeXmlText(fallbackTitle || "Study Diagram");
    const bg = handwritten ? "#fdfbf3" : "#ffffff";
    const stroke = handwritten ? "#1d4ed8" : "#2563eb";
    const lines = handwritten
      ? Array.from({ length: 16 }, (_, i) => `<line x1="0" y1="${68 + i * 34}" x2="900" y2="${68 + i * 34}" stroke="#dbeafe" stroke-width="1.2"/>`).join("") +
        `<line x1="76" y1="0" x2="76" y2="620" stroke="#fca5a5" stroke-width="1.8"/><line x1="82" y1="0" x2="82" y2="620" stroke="#fca5a5" stroke-width="1"/>`
      : "";
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 620" width="900" height="620">
      <rect width="900" height="620" fill="${bg}" rx="12"/>
      ${lines}
      <text x="450" y="54" text-anchor="middle" font-size="26" font-weight="700" fill="${stroke}" font-family="${handwritten ? "'Caveat', 'Comic Sans MS', cursive" : "Inter, system-ui, sans-serif"}">${safeTitle}</text>
      <circle cx="450" cy="310" r="145" fill="${handwritten ? "none" : "#eff6ff"}" stroke="${stroke}" stroke-width="3.5" ${handwritten ? 'stroke-dasharray="10,4"' : ""}/>
      <circle cx="450" cy="310" r="68" fill="${handwritten ? "#fef9c3" : "#dbeafe"}" stroke="${stroke}" stroke-width="2.5"/>
      <text x="450" y="316" text-anchor="middle" font-size="18" font-weight="700" fill="#1e293b" font-family="${handwritten ? "'Caveat', cursive" : "Inter, sans-serif"}">${safeTitle}</text>
      <text x="450" y="586" text-anchor="middle" font-size="13" fill="#64748b" font-family="Inter, sans-serif">NIRAJ SmartStudy AI — Educational Study Diagram</text>
    </svg>`;
  }

  return svg;
}

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseVec3(val: unknown, fallback: [number, number, number], min = -14, max = 14): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return fallback;
  return [
    clampNum(val[0], fallback[0], min, max),
    clampNum(val[1], fallback[1], min, max),
    clampNum(val[2], fallback[2], min, max),
  ];
}

function sanitizeHexColor(val: unknown, fallback = "#3b82f6"): string {
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

const VALID_3D_GEOMETRIES = new Set<Study3DGeometryType>([
  "sphere",
  "ellipsoid",
  "cylinder",
  "cone",
  "box",
  "torus",
  "capsule",
  "ring",
  "octahedron",
  "dodecahedron",
  "tube",
]);

const VALID_3D_MATERIALS = new Set<Study3DMaterialType>([
  "matte",
  "glossy",
  "metallic",
  "glass",
  "emissive",
  "organic",
]);

const VALID_3D_MOODS = new Set<Study3DSceneSpec["backgroundMood"]>([
  "studio-slate",
  "deep-space",
  "bio-lab",
  "physics-lab",
  "earth-sky",
]);

function normalizeStudy3DScene(raw: any, topic: string): Study3DSceneSpec {
  const mood: Study3DSceneSpec["backgroundMood"] = VALID_3D_MOODS.has(raw?.backgroundMood)
    ? raw.backgroundMood
    : "studio-slate";

  const rawParts: any[] = Array.isArray(raw?.parts) ? raw.parts : [];
  const palette = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#eab308"];

  const parts: Study3DPartSpec[] = rawParts.slice(0, 20).map((p, idx) => {
    const geom: Study3DGeometryType = VALID_3D_GEOMETRIES.has(p?.geometry) ? p.geometry : "sphere";
    const mat: Study3DMaterialType = VALID_3D_MATERIALS.has(p?.materialType) ? p.materialType : "glossy";
    const pos = parseVec3(p?.position, [Math.cos(idx * 1.1) * 1.6, 1.4 + (idx % 3) * 0.5, Math.sin(idx * 1.1) * 1.6], -10, 10);
    const rot = parseVec3(p?.rotation, [0, 0, 0], -Math.PI * 2, Math.PI * 2);
    const scale = parseVec3(p?.scale, [0.7, 0.7, 0.7], 0.08, 6.5);

    const defaultExplode: [number, number, number] = [
      pos[0] === 0 ? Math.cos(idx * 1.3) * 0.9 : Math.sign(pos[0]) * 1.1,
      0.35 + (idx % 4) * 0.35,
      pos[2] === 0 ? Math.sin(idx * 1.3) * 0.9 : Math.sign(pos[2]) * 1.1,
    ];
    const explodeOffset = parseVec3(p?.explodeOffset, defaultExplode, -5, 5);

    let curvePoints: Array<[number, number, number]> | undefined;
    if (geom === "tube" && Array.isArray(p?.curvePoints) && p.curvePoints.length >= 2) {
      curvePoints = p.curvePoints
        .slice(0, 12)
        .map((pt: unknown, ptIdx: number) => parseVec3(pt, [ptIdx * 0.5, 1.5, 0], -10, 10));
    }

    return {
      id: typeof p?.id === "string" && p.id.trim() ? p.id.trim().slice(0, 40) : `part_${idx + 1}`,
      name: typeof p?.name === "string" && p.name.trim() ? p.name.trim().slice(0, 80) : `Component ${idx + 1}`,
      description:
        typeof p?.description === "string" && p.description.trim()
          ? p.description.trim().slice(0, 260)
          : `Key structural component of ${topic}.`,
      geometry: geom === "tube" && !curvePoints ? "cylinder" : geom,
      position: pos,
      rotation: rot,
      scale,
      color: sanitizeHexColor(p?.color, palette[idx % palette.length]),
      materialType: mat,
      opacity: typeof p?.opacity === "number" ? clampNum(p.opacity, 1, 0.18, 1) : mat === "glass" ? 0.45 : 1,
      explodeOffset,
      curvePoints,
      tubeRadius: typeof p?.tubeRadius === "number" ? clampNum(p.tubeRadius, 0.14, 0.03, 0.8) : 0.14,
      callout: p?.callout !== false,
    };
  });

  // Ensure a rich multi-part fallback if model returned fewer than 3 parts
  if (parts.length < 3) {
    parts.push(
      {
        id: "core_body",
        name: `${topic} — Core Structure`,
        description: `Primary central unit of ${topic}.`,
        geometry: "sphere",
        position: [0, 1.6, 0],
        rotation: [0, 0, 0],
        scale: [1.1, 1.1, 1.1],
        color: "#3b82f6",
        materialType: "glossy",
        opacity: 1,
        explodeOffset: [0, 0.4, 0],
        callout: true,
      },
      {
        id: "outer_shell",
        name: "Outer Protective Layer",
        description: "Outer boundary layer supporting and protecting the internal structure.",
        geometry: "torus",
        position: [0, 1.6, 0],
        rotation: [Math.PI / 2, 0.25, 0],
        scale: [1.9, 1.9, 1.9],
        color: "#06b6d4",
        materialType: "metallic",
        opacity: 1,
        explodeOffset: [0, 1.1, 0],
        callout: true,
      },
      {
        id: "node_alpha",
        name: "Active Functional Unit A",
        description: "Primary active sub-component.",
        geometry: "capsule",
        position: [-1.8, 1.7, 0.6],
        rotation: [0.3, 0, 0.5],
        scale: [0.45, 0.9, 0.45],
        color: "#10b981",
        materialType: "organic",
        opacity: 1,
        explodeOffset: [-1.4, 0.5, 0.5],
        callout: true,
      },
      {
        id: "node_beta",
        name: "Active Functional Unit B",
        description: "Secondary functional sub-component.",
        geometry: "capsule",
        position: [1.8, 1.7, -0.6],
        rotation: [-0.3, 0, -0.5],
        scale: [0.45, 0.9, 0.45],
        color: "#f59e0b",
        materialType: "organic",
        opacity: 1,
        explodeOffset: [1.4, 0.5, -0.5],
        callout: true,
      }
    );
  }

  const rawConns: any[] = Array.isArray(raw?.connections) ? raw.connections : [];
  const connections: Study3DConnectionSpec[] = rawConns.slice(0, 14).map((c) => ({
    from: parseVec3(c?.from, [0, 1.5, 0], -10, 10),
    to: parseVec3(c?.to, [1, 1.5, 0], -10, 10),
    color: sanitizeHexColor(c?.color, "#94a3b8"),
    radius: clampNum(c?.radius, 0.05, 0.02, 0.25),
    label: typeof c?.label === "string" ? c.label.trim().slice(0, 60) : undefined,
  }));

  return {
    backgroundMood: mood,
    cameraPosition: parseVec3(raw?.cameraPosition, [5.8, 4.2, 6.4], -18, 18),
    cameraTarget: parseVec3(raw?.cameraTarget, [0, 1.6, 0], -8, 8),
    parts,
    connections,
  };
}

export async function generateStudyDiagram(params: {
  topic: string;
  style: StudyDiagramStyle;
  language?: string;
  subject?: string;
  convertFromTitle?: string;
}): Promise<StudyDiagramResult> {
  const cleanTopic = String(params.topic || "").trim().slice(0, 260);
  const style: StudyDiagramStyle =
    params.style === "handwritten" || params.style === "3d" ? params.style : "standard";
  const safeLang = sanitizeLanguageLabel(params.language || "English", "English");
  const safeSubject = sanitizeLanguageLabel(params.subject || "Auto", "Auto");
  const convertNote = params.convertFromTitle
    ? `The student previously generated a 2D diagram titled "${params.convertFromTitle.slice(0, 120)}" and is now converting it into a realistic interactive 3D scientific study model with accurate depth, layers, and labeled parts.`
    : "";

  if (style === "3d") {
    const prompt = `You are NIRAJ SmartStudy AI's Realistic 3D Educational Model Architect.
Build a scientifically accurate, visually impressive, multi-part interactive 3D study model for the student's topic.

Topic: "${cleanTopic}"
Subject Hint: ${safeSubject}
Language for ALL titles, part names, descriptions, summary, and keyPoints: ${safeLang}
${getStrictNativeScriptRule(safeLang)}
${convertNote}

CRITICAL 3D MODELING RULES:
1. Build a REALISTIC, RECOGNIZABLE composite 3D sculpture using 10 to 16 distinct parts (NOT 1-2 lonely primitive shapes!).
   - Examples:
     * Human Heart: left/right ventricles (ellipsoids), left/right atria, curved red Aorta arch ("tube" with 6 curvePoints), blue Superior & Inferior Vena Cava ("cylinder"/"tube"), Pulmonary Artery, Pulmonary Veins, coronary vessels.
     * Plant Cell: translucent green rigid outer Cell Wall ("box" with glass material), inner Cell Membrane, large translucent blue Central Vacuole, spherical purple Nucleus + Nucleolus, multiple green Chloroplasts ("ellipsoid"), orange Mitochondria ("capsule"), Golgi Apparatus ("torus"/stacked boxes).
     * Solar System: glowing emissive yellow Sun at center + concentric orbit rings ("ring") + distinct colored spherical planets (Mercury, Venus, Earth, Mars, Jupiter, Saturn + Saturn's tilted ring, Uranus, Neptune) positioned accurately along orbits.
     * Structure of Atom: central cluster of red Protons & gray Neutrons (spheres), tilted metallic/glowing electron orbit rings ("torus"), and glowing cyan Electrons ("sphere", emissive) positioned on the rings.
     * Electric Motor / Circuit / Volcano / Water Cycle / Microscope / Digestive System / DNA Double Helix: construct rich, authentic anatomical/mechanical/geographical assemblies using tubes, capsules, cylinders, cones, ellipsoids, boxes, spheres, and rings!
2. Coordinate system: Y-axis is UP. Place the bottom of the model around y = 0.2 to y = 0.5 so it rests naturally above the y = 0 studio stage pedestal, centered around x = 0, z = 0, total span roughly 4 to 7 units wide/tall.
3. Give EVERY part a clean outward "explodeOffset": [dx, dy, dz] so when the student drags the Exploded View slider, internal layers separate cleanly in 3D space without colliding.
4. Choose "backgroundMood" to match the subject: "deep-space" for astronomy/atoms/physics space, "bio-lab" for biology/anatomy/cells, "physics-lab" for circuits/motors/mechanics/chemistry, "earth-sky" for geography/water cycle/volcano/environment, or "studio-slate" otherwise.
5. Use realistic, harmonious hex colors and accurate "materialType" ("organic" for biological tissue, "glossy" for membranes/plastics, "metallic" for copper/iron/magnets/orbits, "glass" for outer walls/membranes/water with opacity 0.32–0.55, "emissive" for Sun/electrons/sparks/lava, "matte" for rock/soil/wood).
6. Return strictly valid JSON matching this schema:
{
  "title": "Diagram Title in ${safeLang}",
  "subject": "Exact Subject Name",
  "summary": "2-3 sentence friendly teacher explanation of the 3D model in ${safeLang}",
  "keyPoints": ["4 to 6 crisp exam-ready study points in ${safeLang}"],
  "scene3d": {
    "backgroundMood": "bio-lab",
    "cameraPosition": [5.5, 4.0, 6.2],
    "cameraTarget": [0, 1.8, 0],
    "parts": [
      {
        "id": "unique_id",
        "name": "Part Label in ${safeLang}",
        "description": "1-2 sentence educational function of this part in ${safeLang}",
        "geometry": "sphere|ellipsoid|cylinder|cone|box|torus|capsule|ring|octahedron|dodecahedron|tube",
        "position": [0, 1.8, 0],
        "rotation": [0, 0, 0],
        "scale": [1, 1, 1],
        "color": "#e11d48",
        "materialType": "organic",
        "opacity": 1,
        "explodeOffset": [0, 0.8, 0],
        "curvePoints": [[0,1,0],[0.5,2,0],[1,2.4,0]],
        "tubeRadius": 0.16,
        "callout": true
      }
    ],
    "connections": [
      { "from": [0, 1.5, 0], "to": [1.5, 2.2, 0], "color": "#94a3b8", "radius": 0.04 }
    ]
  }
}`;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(cleanJsonString(response.text || "{}"));
    const scene3d = normalizeStudy3DScene(parsed?.scene3d, cleanTopic);
    const title = normalizeNirajHindiSpelling(
      typeof parsed?.title === "string" && parsed.title.trim() ? parsed.title.trim() : `${cleanTopic} (3D Model)`,
      safeLang
    );
    const summary = normalizeNirajHindiSpelling(
      typeof parsed?.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : `Interactive realistic 3D study model of ${cleanTopic}. Rotate, zoom, tap parts, and slide Exploded View to inspect every layer.`,
      safeLang
    );
    const keyPoints = Array.isArray(parsed?.keyPoints)
      ? parsed.keyPoints
          .map((k: unknown) => normalizeNirajHindiSpelling(String(k ?? "").trim(), safeLang))
          .filter(Boolean)
          .slice(0, 6)
      : [];

    const labels: StudyDiagramLabelItem[] = scene3d.parts
      .filter((p) => p.callout !== false)
      .slice(0, 12)
      .map((p) => ({
        name: normalizeNirajHindiSpelling(p.name, safeLang),
        role: normalizeNirajHindiSpelling(p.description, safeLang),
      }));

    scene3d.parts = scene3d.parts.map((p) => ({
      ...p,
      name: normalizeNirajHindiSpelling(p.name, safeLang),
      description: normalizeNirajHindiSpelling(p.description, safeLang),
    }));

    return {
      title,
      subject:
        typeof parsed?.subject === "string" && parsed.subject.trim()
          ? parsed.subject.trim()
          : safeSubject !== "Auto"
            ? safeSubject
            : "Science & Study",
      style: "3d",
      language: safeLang,
      summary,
      keyPoints,
      labels,
      scene3d,
    };
  }

  // 2D Standard Textbook Diagram OR Handwritten Notebook Diagram
  // Run REAL textbook raster illustration (gemini-3.1-flash-lite-image) IN PARALLEL with structured JSON notes & labels!
  const isHandwritten = style === "handwritten";
  const imagePromise = generateRealisticDiagramImage({
    topic: cleanTopic,
    style: isHandwritten ? "handwritten" : "standard",
    language: safeLang,
    subject: safeSubject,
  });

  const visualStyleRules = isHandwritten
    ? `HANDWRITTEN NOTEBOOK DIAGRAM STYLE (FALLBACK SVG):
- Background: Warm ruled notebook page (#fdfbf3) with pale blue ruled lines and double red margin line.
- Keep labels cleanly spaced in left/right columns with ZERO overlap.`
    : `STANDARD CLEAN TEXTBOOK DIAGRAM STYLE (FALLBACK SVG):
- Background: Crisp clean white textbook canvas (#ffffff) with clean header bar strictly at top (y=0..56) and ALL labels strictly below y=80 so NOTHING overlaps the title bar!
- Place central illustration in x=[300..600], y=[130..500] and label boxes cleanly in x=[28..240] and x=[660..872], well-spaced vertically with ZERO overlapping text or boxes!`;

  const prompt = `You are NIRAJ SmartStudy AI's Master Educational Diagram Illustrator.
Generate structured study notes, labels, and a clean fallback SVG diagram for "${cleanTopic}".

Topic: "${cleanTopic}"
Subject Hint: ${safeSubject}
Language for ALL labels, title, summary, keyPoints, and labels array: ${safeLang}
${getStrictNativeScriptRule(safeLang)}

${visualStyleRules}

STRICT SVG RULES:
1. Root tag MUST be <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 620" width="900" height="620"> ... </svg>.
2. Never include <script>, <foreignObject>, external image URLs, or event handlers.
3. Keep labels crisp and well-spaced below y=90 with ZERO overlapping boxes or text crashing into the top header.
4. Footer caption at y="606": "NIRAJ SmartStudy AI • Study Diagram".

Return strictly valid JSON:
{
  "title": "Clean Diagram Title in ${safeLang}",
  "subject": "Detected Subject",
  "summary": "2-3 sentence friendly explanation of this diagram in ${safeLang}",
  "keyPoints": ["4 to 6 important exam points in ${safeLang}"],
  "labels": [
    { "name": "Part Name in ${safeLang}", "role": "Short 1-line function in ${safeLang}" }
  ],
  "svg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 900 620\\" width=\\"900\\" height=\\"620\\">...</svg>"
}`;

  const [textResponse, realImageUrl] = await Promise.all([
    generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    }),
    imagePromise,
  ]);

  const parsed = JSON.parse(cleanJsonString(textResponse.text || "{}"));
  const title = normalizeNirajHindiSpelling(
    typeof parsed?.title === "string" && parsed.title.trim() ? parsed.title.trim() : cleanTopic,
    safeLang
  );
  const summary = normalizeNirajHindiSpelling(
    typeof parsed?.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim()
      : `Labeled study diagram for ${cleanTopic}.`,
    safeLang
  );
  const keyPoints = Array.isArray(parsed?.keyPoints)
    ? parsed.keyPoints
        .map((k: unknown) => normalizeNirajHindiSpelling(String(k ?? "").trim(), safeLang))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const labels: StudyDiagramLabelItem[] = Array.isArray(parsed?.labels)
    ? parsed.labels
        .filter((item: any) => item && typeof item.name === "string")
        .slice(0, 14)
        .map((item: any) => ({
          name: normalizeNirajHindiSpelling(String(item.name).trim(), safeLang),
          role: normalizeNirajHindiSpelling(String(item.role ?? "").trim(), safeLang),
        }))
    : [];

  const svg = realImageUrl ? undefined : sanitizeStudySvg(String(parsed?.svg || ""), title, isHandwritten);

  return {
    title,
    subject:
      typeof parsed?.subject === "string" && parsed.subject.trim()
        ? parsed.subject.trim()
        : safeSubject !== "Auto"
          ? safeSubject
          : "Science & Study",
    style,
    language: safeLang,
    summary,
    keyPoints,
    labels,
    imageUrl: realImageUrl || undefined,
    svg,
  };
}

/**
 * Fast, structure-preserving batch UI translator for app-wide UI language switching.
 * Preserves brand tokens ("NIRAJ SmartStudy AI", "PRO", "PLUS", "XP", "UPI", "UTR", "QR", "IST", "AI"),
 * returns an array of exact matching length, and applies Hindi spelling normalization for Hindi.
 */
export async function translateUiTextBatch(
  texts: string[],
  targetLanguage: string
): Promise<string[]> {
  const safeLang = sanitizeLanguageLabel(targetLanguage, "Hindi");
  if (!Array.isArray(texts) || texts.length === 0) return [];

  const cleaned = texts.slice(0, 45).map((t) => String(t ?? "").slice(0, 900));
  const indexedPayload = cleaned.map((text, index) => ({ i: index, s: text }));
  const prompt = `You are a professional UI localization translator for an Indian student education app called "NIRAJ SmartStudy AI".
Translate EVERY item's "s" text (whether it is in English, Hinglish/Romanized Hindi, or another language) into natural, accurate, idiomatic ${safeLang} using ${safeLang}'s authentic native script (e.g., Devanagari for Hindi/Marathi/Nepali, বাংলা for Bengali, தமிழ் for Tamil, తెలుగు for Telugu, ગુજરાતી for Gujarati, ਪੰਜਾਬੀ for Punjabi, ಕನ್ನಡ for Kannada, മലയാളം for Malayalam, ଓଡ଼ିଆ for Odia, اردو for Urdu, etc.).

STRICT RULES:
1. Return ONLY a valid JSON array of objects [{"i": <index>, "t": "<translated text>"}] containing EVERY index from 0 to ${cleaned.length - 1}.
2. NEVER skip Hinglish sentences (e.g. "PIB, RBI... par aadharit Daily Current Affairs..." MUST be translated cleanly into pure ${safeLang} script!).
3. NEVER translate or alter these exact brand/plan/technical tokens: "NIRAJ SmartStudy AI", "PRO", "PLUS", "FREE", "XP", "UPI", "UTR", "QR", "IST", "AI", "PDF", "2D", "3D", "GK", "CA", "PIB", "RBI", "ISRO", "ECI", "PM", "PhonePe", "Google Pay", "Paytm", "Gmail".
4. NEVER translate personal names, student names, usernames, or nicknames into literal meaning words (e.g., if a user's name is "KING", "Prince", "Lucky", "Angel", "Star", "Rose", "Happy", "Smart", keep the user's name in its exact original spelling — NEVER turn "KING" into "राजा").
5. Keep numbers, dates (like 2026-12-13), currency symbols (₹), times, and emojis intact.
6. Keep UI labels concise so buttons, badges, and table headers fit cleanly.
7. In Hindi, always spell "नीरज" with बड़ी ई (NEVER "निराज") and always keep "NIRAJ SmartStudy AI" in exact English capitals.

INPUT ITEMS:
${JSON.stringify(indexedPayload)}`;

  const ai = getAi();
  const modelsToTry = [FALLBACK_TEXT_MODEL, TEXT_MODEL];
  let rawText = "";

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16_000);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                i: { type: Type.INTEGER },
                t: { type: Type.STRING },
              },
              required: ["i", "t"],
            },
          },
          temperature: 0.1,
          abortSignal: controller.signal,
        },
      });
      rawText = response.text || "";
      if (rawText.trim()) {
        markModelResult(model, true);
        break;
      }
    } catch (err) {
      markModelResult(model, false, err);
    } finally {
      clearTimeout(timer);
    }
  }

  if (!rawText.trim()) {
    return cleaned;
  }

  try {
    const parsed = JSON.parse(cleanJsonString(rawText));
    if (Array.isArray(parsed)) {
      const out = [...cleaned];
      for (const item of parsed) {
        if (
          item &&
          typeof item.i === "number" &&
          item.i >= 0 &&
          item.i < cleaned.length &&
          typeof item.t === "string" &&
          item.t.trim()
        ) {
          out[item.i] = normalizeNirajHindiSpelling(item.t.trim(), safeLang);
        }
      }
      return out;
    }
  } catch {
    // Graceful fallback to original strings if JSON parsing fails
  }
  return cleaned;
}

export type CameraHandGesture = string;

export interface CustomGestureInput {
  id: string;
  name: string;
  description: string;
  replyHi?: string;
  replyEn?: string;
}

export interface LiveVisualReactionResult {
  gesture: string;
  category: "hand" | "face" | "eye" | "body" | "custom" | "unclear" | "none";
  detectedSignals: string[];
  faceTracked: boolean;
  expression: string;
  eyeState: string;
  bodyPosture: string;
  customGestureId?: string;
  confidence: number;
  shouldRespond: boolean;
  labelHi: string;
  labelEn: string;
  replyHi: string;
  replyEn: string;
}

const VALID_VISUAL_CATEGORIES = new Set([
  "hand",
  "face",
  "eye",
  "body",
  "custom",
  "unclear",
  "none",
]);

const VALID_VISUAL_SIGNALS = new Set([
  // Hand gestures (single + two-hand)
  "wave_hello",
  "namaste",
  "v_sign",
  "thumbs_up",
  "thumbs_down",
  "ok_sign",
  "stop_hand",
  "pointing",
  "rock_sign",
  "shaka_sign",
  "ily_sign",
  "finger_heart",
  "point_up",
  "point_down",
  "fist_power",
  "open_five",
  "pinched_fingers",
  "two_hand_heart",
  "salute",
  // Facial expressions
  "happy",
  "smiling",
  "sad",
  "angry",
  "surprised",
  "wink",
  "thinking",
  "scared",
  "neutral",
  "confused",
  "sleepy",
  "smirk",
  "nervous",
  "yawning",
  "cool",
  // Eye gestures
  "look_left",
  "look_right",
  "look_up",
  "look_down",
  "eye_blink",
  "double_blink",
  "both_eyes_closed",
  "eye_movement",
  // Body language
  "crossed_arms",
  "hands_on_hips",
  "folded_hands_standing",
  "raise_hand",
  "pointing_direction",
  "head_nod",
  "head_bow",
  "beckon_come_here",
  "clapping",
  "body_heart",
  // Special
  "unclear",
  "none",
]);

/**
 * Holistic real-time multimodal vision analyzer for Live Video Call.
 * Uses up to 3 sequential frames to recognize Hand Gestures (single & two-hand),
 * Facial Expressions, Eye Gestures, Body Language, Custom Gestures, and simultaneous
 * multi-gesture cues with strict anti-false-positive verification.
 */
export async function detectCameraHandGesture(
  currentBase64Jpeg: string,
  previousBase64Jpeg?: string,
  isAiSpeaking = false,
  options?: {
    olderBase64Jpeg?: string;
    language?: string;
    lastExpression?: string;
    customGestures?: CustomGestureInput[];
  }
): Promise<LiveVisualReactionResult> {
  const emptyResult: LiveVisualReactionResult = {
    gesture: "none",
    category: "none",
    detectedSignals: [],
    faceTracked: false,
    expression: "neutral",
    eyeState: "normal",
    bodyPosture: "neutral",
    confidence: 0,
    shouldRespond: false,
    labelHi: "",
    labelEn: "",
    replyHi: "",
    replyEn: "",
  };

  const cleanCurr = currentBase64Jpeg.replace(/^data:image\/[\w.+-]+;base64,/, "").trim();
  if (!cleanCurr) return emptyResult;
  const cleanPrev =
    typeof previousBase64Jpeg === "string"
      ? previousBase64Jpeg.replace(/^data:image\/[\w.+-]+;base64,/, "").trim()
      : "";
  const cleanOlder =
    typeof options?.olderBase64Jpeg === "string"
      ? options.olderBase64Jpeg.replace(/^data:image\/[\w.+-]+;base64,/, "").trim()
      : "";

  const parts: Array<{ inlineData?: { data: string; mimeType: string }; text?: string }> = [];
  if (cleanOlder) {
    parts.push({ inlineData: { data: cleanOlder, mimeType: "image/jpeg" } });
  }
  if (cleanPrev) {
    parts.push({ inlineData: { data: cleanPrev, mimeType: "image/jpeg" } });
  }
  parts.push({ inlineData: { data: cleanCurr, mimeType: "image/jpeg" } });

  const frameCount = parts.length;
  const customGestures = Array.isArray(options?.customGestures)
    ? options!.customGestures.slice(0, 12)
    : [];
  const customSection =
    customGestures.length > 0
      ? `\nCUSTOM USER GESTURES (check these too; if matched, set category="custom", gesture="custom", customGestureId="<id>"):\n${customGestures
          .map(
            (g) =>
              `- id="${g.id}" | name="${g.name}" | visual="${g.description}" | replyHi="${g.replyHi || ""}" | replyEn="${g.replyEn || ""}"`
          )
          .join("\n")}`
      : "";

  const lastExprHint = options?.lastExpression
    ? `Previous tracked facial expression: "${options.lastExpression}". Only trigger a face-expression response if the expression is CLEARLY expressive (not neutral) and genuinely distinct/intentional.`
    : "";

  const instruction = isAiSpeaking
    ? `You are analyzing ${frameCount} sequential live camera frame(s) (oldest -> newest) while the AI is currently speaking.
Detect ONLY if the user is unmistakably holding up an intentional STOP sign ("stop_hand": flat open palm held clearly facing the camera to stop/pause the AI).
If clearly visible with confidence >= 0.80, return category="hand", gesture="stop_hand", shouldRespond=true, labelHi="खुली हथेली (रुकिए)", labelEn="Stop Palm", replyHi="ठीक है, मैं रुकता हूँ।", replyEn="Okay, I will stop.".
Otherwise return category="none", gesture="none", shouldRespond=false, confidence=0.`
    : `You are an advanced real-time AI Hand Gesture, Facial Expression, Eye Gesture & Body Language analyzer examining ${frameCount} sequential live video call frame(s) in chronological order (oldest -> newest).
${lastExprHint}

ANALYZE HOLISTICALLY (never jump to conclusions from a partial blur — inspect hand/finger shape, both hands, eyebrows, mouth/smile, eyelids/gaze across frames, and upper-body posture together):

1. HAND GESTURES (category="hand", check single hand AND both hands, plus multiple gestures if visible):
   - "wave_hello": open hand raised waving hello -> replyHi: "Hello! कैसे हैं आप?", replyEn: "Hello! How are you?"
   - "namaste": both palms pressed together vertically in Namaste -> replyHi: "नमस्ते! आपका स्वागत है।", replyEn: "Namaste! Welcome!"
   - "v_sign": index + middle finger forming V / Peace sign -> replyHi: "Peace! शानदार!", replyEn: "Peace! Awesome!"
   - "thumbs_up": clear thumb up -> replyHi: "बहुत बढ़िया!", replyEn: "Great! Very good!"
   - "thumbs_down": clear thumb down -> replyHi: "क्या पसंद नहीं आया? बताइए, मैं सुधारता हूँ।", replyEn: "Not good? Tell me what to improve."
   - "ok_sign": thumb + index circle with other fingers open (👌) -> replyHi: "सब ठीक है!", replyEn: "Everything is OK!"
   - "stop_hand": flat open palm pushed squarely forward signaling Stop -> replyHi: "ठीक है, मैं रुकता हूँ।", replyEn: "Okay, I will stop."
   - "pointing": finger pointing at camera or toward something -> replyHi: "जी, मैं देख रहा हूँ — बताइए क्या दिखाना है?", replyEn: "Yes, I see you pointing!"
   - "rock_sign": index + pinky up (🤘) -> replyHi: "रॉक ऑन! फुल जोश!", replyEn: "Rock on! Love that energy!"
   - "shaka_sign": thumb + pinky out (🤙 Call Me) -> replyHi: "बिलकुल दोस्त! जब चाहें बात करो।", replyEn: "Call me anytime!"
   - "ily_sign": thumb + index + pinky up (🤟 I Love You) -> replyHi: "बहुत प्यारा संकेत! ❤️", replyEn: "Love and respect right back!"
   - "finger_heart": thumb & index crossed making tiny heart (🫰) -> replyHi: "बहुत प्यारा छोटा हार्ट साइन! ❤️", replyEn: "Cute finger heart! ❤️"
   - "point_up": single index pointing straight up (👆) -> replyHi: "ऊपर की ओर इशारा — कोई खास पॉइंट है?", replyEn: "Pointing up — got a key point?"
   - "point_down": single index pointing down (👇) -> replyHi: "नीचे की ओर इशारा — चलिए आगे देखते हैं।", replyEn: "Pointing down — let us check below."
   - "fist_power": closed fist raised toward camera (✊) -> replyHi: "फुल पावर! आप बिल्कुल तैयार हैं!", replyEn: "Full power! Totally ready!"
   - "open_five": all 5 spread fingers held steadily showing number 5 (🖐️) -> replyHi: "पाँचों उँगलियाँ दिख रही हैं — हाई फाइव!", replyEn: "All five fingers — high five!"
   - "pinched_fingers": fingertips pinched together upward (🤌) -> replyHi: "एकदम सटीक और शानदार अंदाज़!", replyEn: "Spot on!"
   - "two_hand_heart": both hands curved together forming a heart (🫶) -> replyHi: "बहुत प्यारा इशारा! ❤️", replyEn: "Such a lovely heart gesture! ❤️"
   - "salute": hand raised in a crisp salute to forehead -> replyHi: "यस सर! सैल्यूट दोस्त!", replyEn: "Yes sir! Salute!"

2. FACIAL EXPRESSIONS (category="face"):
   - "happy", "smiling", "sad", "angry", "surprised", "wink", "thinking", "scared", "neutral", "confused", "sleepy", "smirk", "nervous", "yawning", "cool".
   - Smart replies: smiling->"आपकी मुस्कान अच्छी है!", sad->"सब ठीक है? मैं आपकी मदद कर सकता हूँ।", surprised->"अरे वाह! क्या हुआ?", angry->"क्या कोई परेशानी है?", wink->"समझ गया! 😉", thinking->"क्या सोच रहे हैं?", confused->"क्या मैं आपकी मदद करूँ?".

3. EYE GESTURES (category="eye", check gaze & eyelid motion across sequential frames):
   - "look_left", "look_right", "look_up", "look_down", "eye_blink", "double_blink", "both_eyes_closed", "eye_movement".
   - Only trigger eye gestures if clearly intentional (e.g., deliberate strong side/up gaze, both eyes clearly closed, or clear double blink). Ignore ordinary tiny natural blinks.

4. BODY LANGUAGE (category="body"):
   - "crossed_arms", "hands_on_hips", "folded_hands_standing", "raise_hand", "pointing_direction", "head_nod", "head_bow", "beckon_come_here", "clapping", "body_heart".
${customSection}

PRIORITY & ANTI-FALSE-POSITIVE RULES (CRITICAL):
- Hand gestures & custom gestures take highest priority over subtle face/eye cues. If BOTH a hand gesture AND a clear expression happen together (e.g. wave_hello + smiling), put both in detectedSignals and combine the reply naturally!
- If the person is just sitting/looking normally at the screen with a neutral face and resting hands, return category="none", gesture="none", expression="neutral", shouldRespond=false, confidence=0.
- If the person is CLEARLY trying to show an intentional hand gesture right in front of the camera, BUT it is cut off, motion-blurred, or genuinely ambiguous so you cannot identify it reliably, DO NOT guess — return category="unclear", gesture="unclear", shouldRespond=true, confidence=0.65, labelHi="अस्पष्ट इशारा", labelEn="Unclear Gesture", replyHi="माफ़ कीजिए, मैं आपका यह इशारा साफ समझ नहीं पाया — कृपया एक बार फिर से दिखाइए।", replyEn="Sorry, I could not recognize that gesture clearly — could you show it once more?".
- Always populate faceTracked, expression, eyeState, bodyPosture, and concise natural replyHi (Hindi Devanagari) & replyEn (English).`;

  parts.push({ text: instruction });

  try {
    const ai = getAi();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const response = await ai.models.generateContent({
        model: FALLBACK_TEXT_MODEL,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              faceTracked: { type: Type.BOOLEAN },
              category: { type: Type.STRING },
              gesture: { type: Type.STRING },
              detectedSignals: { type: Type.ARRAY, items: { type: Type.STRING } },
              expression: { type: Type.STRING },
              eyeState: { type: Type.STRING },
              bodyPosture: { type: Type.STRING },
              customGestureId: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              shouldRespond: { type: Type.BOOLEAN },
              labelHi: { type: Type.STRING },
              labelEn: { type: Type.STRING },
              replyHi: { type: Type.STRING },
              replyEn: { type: Type.STRING },
            },
            required: ["faceTracked", "category", "gesture", "confidence", "shouldRespond"],
          },
          abortSignal: controller.signal,
        },
      });
      const parsed = parseJsonObjectSafe(response.text ?? "");
      if (!parsed) return emptyResult;

      const rawCat =
        typeof parsed.category === "string" ? parsed.category.trim().toLowerCase() : "none";
      const category = (
        VALID_VISUAL_CATEGORIES.has(rawCat) ? rawCat : "none"
      ) as LiveVisualReactionResult["category"];

      const rawGesture =
        typeof parsed.gesture === "string" ? parsed.gesture.trim().toLowerCase() : "none";
      const customGestureId =
        typeof parsed.customGestureId === "string" ? parsed.customGestureId.trim() : "";

      const gesture =
        category === "custom" && customGestureId
          ? `custom:${customGestureId}`
          : VALID_VISUAL_SIGNALS.has(rawGesture)
            ? rawGesture
            : "none";

      const detectedSignals = Array.isArray(parsed.detectedSignals)
        ? parsed.detectedSignals
            .map((s) => (typeof s === "string" ? s.trim().toLowerCase() : ""))
            .filter((s) => s && (VALID_VISUAL_SIGNALS.has(s) || s.startsWith("custom:")))
            .slice(0, 5)
        : gesture !== "none"
          ? [gesture]
          : [];

      const confidence =
        typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
          ? Math.max(0, Math.min(1, parsed.confidence))
          : 0;

      const shouldRespond =
        Boolean(parsed.shouldRespond) &&
        gesture !== "none" &&
        gesture !== "neutral" &&
        gesture !== "eye_blink" &&
        category !== "none";

      return {
        gesture,
        category,
        detectedSignals: detectedSignals.length > 0 ? detectedSignals : gesture !== "none" ? [gesture] : [],
        faceTracked: Boolean(parsed.faceTracked),
        expression:
          typeof parsed.expression === "string" && parsed.expression.trim()
            ? parsed.expression.trim().toLowerCase()
            : "neutral",
        eyeState:
          typeof parsed.eyeState === "string" && parsed.eyeState.trim()
            ? parsed.eyeState.trim().toLowerCase()
            : "normal",
        bodyPosture:
          typeof parsed.bodyPosture === "string" && parsed.bodyPosture.trim()
            ? parsed.bodyPosture.trim().toLowerCase()
            : "neutral",
        customGestureId: customGestureId || undefined,
        confidence,
        shouldRespond,
        labelHi: typeof parsed.labelHi === "string" ? parsed.labelHi.trim() : "",
        labelEn: typeof parsed.labelEn === "string" ? parsed.labelEn.trim() : "",
        replyHi: typeof parsed.replyHi === "string" ? parsed.replyHi.trim() : "",
        replyEn: typeof parsed.replyEn === "string" ? parsed.replyEn.trim() : "",
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return emptyResult;
  }
}

export interface WhiteboardDiagramShapeServer {
  kind: "circle" | "ellipse" | "rect" | "triangle" | "line" | "arrow" | "path" | "label";
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  r?: number;
  rx?: number;
  ry?: number;
  w?: number;
  h?: number;
  points?: string;
  d?: string;
  text?: string;
  color?: string;
  fill?: string;
  strokeWidth?: number;
  fontSize?: number;
}

export interface WhiteboardMindMapBranch {
  title: string;
  color?: string;
  points: string[];
}

export interface WhiteboardMindMapData {
  centerTitle: string;
  subtitle?: string;
  branches: WhiteboardMindMapBranch[];
}

export interface WhiteboardLessonResult {
  title: string;
  subject: string;
  lines: string[];
  formula?: string;
  summary?: string;
  diagramTitle?: string;
  diagramShapes?: WhiteboardDiagramShapeServer[];
  diagramSvg?: string;
  imageUrl?: string;
  mindMap?: WhiteboardMindMapData;
  usedFallback?: boolean;
}

const VALID_WB_KINDS = new Set([
  "circle",
  "ellipse",
  "rect",
  "triangle",
  "line",
  "arrow",
  "path",
  "label",
]);

export function sanitizeSpokenBoardTopic(raw: string): string {
  return String(raw || "")
    .replace(/\b(mera|meri|mere|my)\s*(naam|name)\s*(hai|is)?\s*[^\.,!?;\n]{0,36}/gi, " ")
    .replace(/(मेरा\s*नाम\s*[^\s,।!?]+(\s+[^\s,।!?]+){0,2}\s*(है)?)/gi, " ")
    .replace(/\b(smart\s*board|white\s*board|whitr\s*board|board)\s*(par|pe|per|mein|me|on|hi)?/gi, " ")
    .replace(/(स्मार्ट\s*बोर्ड|व्हाइट\s*बोर्ड|वाइट\s*बोर्ड|बोर्ड)\s*(पर|में|पे|ही)?/gi, " ")
    .replace(/\b(chitra|diagram|figure|aakriti|photo|image|paribhasha|paribhasa|definition|define)\s*(banao|bana\s*do|banana|banakar|dikhao|likh\s*do|likhkar|likho|do|de|draw|make|generate)?/gi, " ")
    .replace(/(चित्र|डायग्राम|आकृति|फिगर|परिभाषा)\s*(बनाओ|बना\s*दो|बनाकर|दिखाओ|बनाइए|लिखकर|लिख\s*दो|लिखो|दो|दें)?/gi, " ")
    .replace(/\b(samjhao|samjha\s*do|samjhaiye|batao|bata\s*do|bataiye|likh\s*do|likhkar|likho|padhao|padha\s*do|please|kripya|zara|yahi\s*se|maine\s*bola|ki|ka|ke|kya|hai|iska|iski|iske|usse|uske|iske\s*baare\s*mein|uske\s*baare\s*mein)\b/gi, " ")
    .replace(/(समझाओ|समझा\s*दो|समझाइए|बताओ|बता\s*दो|बताइए|लिखकर|लिख\s*दो|लिखो|पढ़ाओ|पढ़ा\s*दो|कृपया|इसके\s*बारे\s*में|उसके\s*बारे\s*में|का|की|के|है|दो|दें)/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

export async function generateWhiteboardLesson(params: {
  topic: string;
  language?: string;
  mode?: "notes" | "solve" | "diagram" | "definition" | "mindmap";
  speakerName?: string;
  source?: "voice" | "manual";
}): Promise<WhiteboardLessonResult> {
  const source = params.source === "voice" ? "voice" : "manual";
  const rawTopic = String(params.topic || "").trim().slice(0, 320);
  const safeTopic =
    source === "voice"
      ? sanitizeSpokenBoardTopic(rawTopic) || rawTopic
      : rawTopic;
  const safeLang = sanitizeLanguageLabel(params.language, "Hindi");
  const mode =
    params.mode === "solve" ||
    params.mode === "diagram" ||
    params.mode === "definition" ||
    params.mode === "mindmap"
      ? params.mode
      : "notes";
  const speaker = String(params.speakerName || "NIRAJ AI").trim().slice(0, 60);

  if (!safeTopic) {
    return {
      title: safeLang === "English" ? "Smart Whiteboard" : "स्मार्ट व्हाइटबोर्ड",
      subject: "Study",
      usedFallback: true,
      lines: [
        safeLang === "English"
          ? "Ask any topic, math problem, definition, mind map, or diagram to write on the board."
          : "बोर्ड पर लिखवाने के लिए कोई भी विषय, सवाल, परिभाषा, माइंड मैप या चित्र पूछें।",
      ],
    };
  }

  if (mode === "mindmap") {
    const mmPrompt = `You are ${speaker}, an expert board-exam teacher creating a crystal-clear, comprehensive EXAM MIND MAP on a Smart Whiteboard for: "${safeTopic}".
${getStrictNativeScriptRule(safeLang)}
STRICT RULES:
- Create 5 or 6 major exam-focused branches covering EVERY crucial subtopic (Definition/Overview, Structure/Types/Parts, Key Process/Rules, Important Formulas/Facts, Real Examples/Uses, Exam Tips/Common Questions).
- Each branch MUST have a crisp title (2-4 words), a distinct accent hex color from ["#0284c7","#059669","#7c3aed","#d97706","#e11d48","#0d9488"], and 3 to 4 concise revision points (max 58 chars each).
- Return STRICT JSON ONLY:
{
  "title": "Mind Map Title for ${safeTopic}",
  "subject": "Subject name",
  "summary": "1-sentence exam revision tip in ${safeLang}",
  "mindMap": {
    "centerTitle": "Short Center Topic (2-4 words)",
    "subtitle": "Exam Quick Revision",
    "branches": [
      { "title": "Branch 1", "color": "#0284c7", "points": ["pt 1", "pt 2", "pt 3"] }
    ]
  }
}`;
    try {
      const response = await generateWithFallback({
        contents: mmPrompt,
        config: { temperature: 0.3, responseMimeType: "application/json" },
      });
      const parsed = JSON.parse(cleanJsonString(response.text || "{}"));
      const rawBranches = Array.isArray(parsed?.mindMap?.branches) ? parsed.mindMap.branches : [];
      const palette = ["#0284c7", "#059669", "#7c3aed", "#d97706", "#e11d48", "#0d9488"];
      const branches: WhiteboardMindMapBranch[] = rawBranches
        .slice(0, 6)
        .map((b: any, i: number) => ({
          title: normalizeNirajHindiSpelling(String(b?.title || `Branch ${i + 1}`).trim(), safeLang).slice(0, 42),
          color: /^#[0-9a-fA-F]{6}$/.test(String(b?.color || "")) ? String(b.color) : palette[i % palette.length],
          points: Array.isArray(b?.points)
            ? b.points.slice(0, 4).map((p: unknown) => normalizeNirajHindiSpelling(String(p || "").trim(), safeLang).slice(0, 90)).filter(Boolean)
            : [],
        }))
        .filter((b: WhiteboardMindMapBranch) => b.points.length > 0);
      const centerTitle = normalizeNirajHindiSpelling(
        String(parsed?.mindMap?.centerTitle || safeTopic).trim(),
        safeLang
      ).slice(0, 48);
      return {
        title: normalizeNirajHindiSpelling(String(parsed?.title || `${centerTitle} — Mind Map`).trim(), safeLang).slice(0, 90),
        subject: String(parsed?.subject || "Exam Prep").trim().slice(0, 40),
        lines: branches.map((b) => `${b.title}: ${b.points.join(" • ")}`),
        summary: parsed?.summary ? normalizeNirajHindiSpelling(String(parsed.summary).trim(), safeLang).slice(0, 140) : undefined,
        mindMap: {
          centerTitle,
          subtitle: parsed?.mindMap?.subtitle ? String(parsed.mindMap.subtitle).trim().slice(0, 40) : "Exam Mind Map",
          branches,
        },
        usedFallback: branches.length === 0,
      };
    } catch {
      return {
        title: safeTopic.slice(0, 60),
        subject: "Exam Prep",
        usedFallback: true,
        lines: [
          safeLang === "English"
            ? `Review the key definition, parts, examples, and exam points of ${safeTopic}.`
            : `${safeTopic} की परिभाषा, मुख्य भाग, उदाहरण और परीक्षा बिंदु दोहराएँ।`,
        ],
      };
    }
  }

  const modeGuide =
    mode === "solve"
      ? "Solve the math/science problem clearly STEP BY STEP (Given, Formula, Substitution, Calculation, Final Answer). Include 4 to 7 short board lines."
      : mode === "definition"
        ? "Write an exam-ready, crystal-clear DEFINITION (परिभाषा) FIRST on line 1, followed by 2 to 4 crisp key characteristics/points and 1 real example. Put the key formula or one-line takeaway in 'formula'/'summary'."
        : mode === "diagram"
          ? "Identify the EXACT educational topic/organ/object requested (e.g. Human Heart / मानव हृदय — NEVER write 'Smart Whiteboard'!). Set a crisp short diagramTitle (2-5 words, strictly the topic name), and write 4 to 5 clear teacher explanation lines describing its real parts, structure, and function."
          : "Write clear, concise classroom whiteboard notes (4 to 6 short bullet lines) plus key formula if applicable.";

  const prompt = `You are ${speaker} teaching live at a classroom Smart Whiteboard.
${source === "voice" ? "EXACT study topic requested by student (stay 100% faithful to THIS topic — ignore any fillers)" : "Student typed request"}: "${safeTopic}"
Mode: ${mode}
${getStrictNativeScriptRule(safeLang)}
STRICT RULES:
- ${modeGuide}
- NEVER substitute "Smart Whiteboard" as the topic! Always teach about "${safeTopic}".
- NEVER copy raw microphone chatter, greetings, or the student's personal name onto the board! Write polished, textbook-grade teacher notes.
- Keep every line short (max 95 characters) so it reads crisply on a smartboard.
- Return STRICT JSON ONLY matching this exact schema:
{
  "title": "Clean textbook title for ${safeTopic} in ${safeLang}",
  "subject": "Subject name",
  "lines": ["line 1", "line 2", "line 3", "line 4"],
  "formula": "optional key formula or 1-line highlight",
  "summary": "optional 1-sentence takeaway",
  "diagramTitle": "optional short exact topic title for diagram (2-5 words)"
}`;

  try {
    const response = await generateWithFallback({
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    });
    const raw = cleanJsonString(response.text || "");
    const parsed = JSON.parse(raw) as Partial<WhiteboardLessonResult>;
    const lines = Array.isArray(parsed.lines)
      ? parsed.lines
          .map((l) => normalizeNirajHindiSpelling(String(l || "").trim(), safeLang))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const shapes = Array.isArray(parsed.diagramShapes)
      ? parsed.diagramShapes
          .filter((s) => s && typeof s.kind === "string" && VALID_WB_KINDS.has(s.kind))
          .slice(0, 26)
      : [];

    const fallbackTitle = safeTopic.slice(0, 90);
    const parsedTitle = String(parsed.title || "").trim();
    const cleanTitle =
      parsedTitle && !/^(smart\s*whiteboard|स्मार्ट\s*व्हाइटबोर्ड)$/i.test(parsedTitle)
        ? normalizeNirajHindiSpelling(parsedTitle, safeLang).slice(0, 90)
        : fallbackTitle;

    return {
      title: cleanTitle,
      subject: String(parsed.subject || "Study").trim().slice(0, 40),
      lines:
        lines.length > 0
          ? lines
          : [
              safeLang === "English"
                ? `Key study notes for ${cleanTitle}.`
                : `${cleanTitle} के मुख्य बिंदु।`,
            ],
      formula: parsed.formula ? String(parsed.formula).trim().slice(0, 120) : undefined,
      summary: parsed.summary ? String(parsed.summary).trim().slice(0, 140) : undefined,
      diagramTitle:
        parsed.diagramTitle && !/^(smart\s*whiteboard|स्मार्ट\s*व्हाइटबोर्ड)$/i.test(String(parsed.diagramTitle).trim())
          ? normalizeNirajHindiSpelling(String(parsed.diagramTitle).trim(), safeLang).slice(0, 60)
          : mode === "diagram"
            ? safeTopic.slice(0, 60)
            : undefined,
      diagramShapes: shapes.length > 0 ? (shapes as WhiteboardDiagramShapeServer[]) : undefined,
      usedFallback: false,
    };
  } catch (err) {
    const { message } = formatGeminiError(err);
    console.warn("generateWhiteboardLesson fallback:", message.slice(0, 180));
    return {
      title: safeTopic.slice(0, 60),
      subject: mode === "solve" ? "Math" : "Study",
      usedFallback: true,
      lines: [
        safeLang === "English"
          ? `Let us study "${safeTopic.slice(0, 50)}" carefully.`
          : `आइए "${safeTopic.slice(0, 50)}" को ध्यान से समझते हैं।`,
        safeLang === "English"
          ? "See the labeled diagram and key explanation below."
          : "नीचे दिया गया लेबल्ड चित्र और मुख्य व्याख्या देखें।",
      ],
    };
  }
}



