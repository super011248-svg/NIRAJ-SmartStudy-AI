import "dotenv/config";
import { GoogleGenAI, Type, Modality, ThinkingLevel, type GenerateContentResponse } from "@google/genai";
import { CREATOR_INFO, NIRAJ_APPEARANCE } from "../src/constants.ts";

export const TEXT_MODEL = "gemini-4-hydrogen";
export const FALLBACK_TEXT_MODEL = "gemini-3.1-flash-lite";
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
]);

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

function needsLiveSearch(text: string): boolean {
  const lower = text.toLowerCase();
  return /\b(today|aaj|latest|news|current|live|weather|mausam|score|match|ipl|price|rate|election|chunav|2025|2026|2027|recent|abhi|taza|khabar|winner|president|prime minister|cm|pm)\b/.test(
    lower
  );
}

function isQuotaOrRateLimitError(error: unknown): boolean {
  const err = error as { status?: number; code?: number; message?: string };
  const msg = err?.message || "";
  return (
    err?.status === 429 ||
    err?.code === 429 ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE")
  );
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: number; message?: string };
  const rawMessage = err?.message || "Failed to process AI request.";

  if (
    rawMessage.includes("API key is not configured") ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("API key not valid")
  ) {
    return {
      status: 503,
      message: "AI service key is missing or invalid. Please check Settings > Secrets.",
    };
  }
  if (rawMessage.includes("429") || rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.toLowerCase().includes("quota")) {
    return {
      status: 429,
      message: "AI quota limit reached. Please try again shortly or select a billing-enabled API key in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("403") || rawMessage.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "AI permission denied. Please verify your API key in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("SAFETY")) {
    return {
      status: 400,
      message: "Unable to answer this request due to safety guidelines.",
    };
  }
  return { status: 500, message: rawMessage };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2, baseDelayMs = 300): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const msg = (error as { message?: string })?.message || "";
      const isRetryable =
        isQuotaOrRateLimitError(error) || msg.includes("DEADLINE_EXCEEDED");

      if (!isRetryable || attempt === retries - 1) {
        throw error;
      }

      const jitter = Math.random() * 150;
      const waitMs = baseDelayMs * Math.pow(2, attempt) + jitter;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  throw lastError;
}

/**
 * Calls Gemini with low-latency config and automatic fallback:
 * 1. Primary model (gemini-4-hydrogen) with ThinkingLevel.LOW for fast replies
 * 2. If Google Search grounding hits quota/rate limit, retry primary model without tools
 * 3. If primary model hits quota/rate limit, fall back to gemini-3.1-flash-lite
 */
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
  const { tools: _tools, ...primaryWithoutTools } = primaryConfig;
  const { thinkingConfig: _tc, ...fallbackConfigRaw } = primaryWithoutTools;
  const fallbackConfig =
    Object.keys(fallbackConfigRaw).length > 0 ? fallbackConfigRaw : undefined;

  try {
    return await withRetry(() =>
      ai.models.generateContent({
        model: TEXT_MODEL,
        contents: params.contents,
        config: Object.keys(primaryConfig).length > 0 ? primaryConfig : undefined,
      })
    );
  } catch (primaryErr) {
    if (!isQuotaOrRateLimitError(primaryErr)) {
      throw primaryErr;
    }

    // If grounding tools triggered a free-tier quota limit, retry primary model without tools
    if (hasTools) {
      try {
        console.warn("Search grounding hit quota limit; retrying without search tool...");
        return await withRetry(() =>
          ai.models.generateContent({
            model: TEXT_MODEL,
            contents: params.contents,
            config: Object.keys(primaryWithoutTools).length > 0 ? primaryWithoutTools : undefined,
          })
        );
      } catch (noToolErr) {
        if (!isQuotaOrRateLimitError(noToolErr)) {
          throw noToolErr;
        }
      }
    }

    // Fall back to gemini-3.1-flash-lite when primary model quota is exhausted
    console.warn(`Primary model ${TEXT_MODEL} hit quota limit; falling back to ${FALLBACK_TEXT_MODEL}...`);
    return await withRetry(() =>
      ai.models.generateContent({
        model: FALLBACK_TEXT_MODEL,
        contents: params.contents,
        config: fallbackConfig,
      })
    );
  }
}

export async function checkApiHealth(): Promise<{ connected: boolean; error?: string }> {
  const ai = getAi();
  const modelsToTry = [TEXT_MODEL, FALLBACK_TEXT_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: "hi",
        config:
          model === TEXT_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : undefined,
      });
      if (response.text) {
        return { connected: true };
      }
    } catch (error: unknown) {
      lastError = error;
      if (!isQuotaOrRateLimitError(error)) {
        break;
      }
    }
  }

  const { message } = formatGeminiError(lastError);
  console.error("Gemini health check failed:", message);
  return { connected: false, error: message };
}

export async function solveFromImage(
  base64Image: string,
  language: "hindi" | "english" | "hinglish" = "hinglish"
): Promise<string> {
  const { data, mimeType } = parseBase64Image(base64Image);
  const response = await generateWithFallback({
    contents: {
      parts: [
        {
          text: `Solve this study question.
Language: ${language}.
Provide: 1. Step-by-step solution, 2. Simple explanation, 3. Real-life example, 4. Short trick to remember.
IMPORTANT: For math formulas, ALWAYS use standard LaTeX with $ for inline math and $$ for block math.
Example: Use $E=mc^2$ for inline and $$\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$ for blocks.
If language is Hindi, use Hindi. If English, use English. If Hinglish, use a mix of Hindi and English.`,
        },
        { inlineData: { data, mimeType } },
      ],
    },
  });
  return response.text ?? "";
}

export async function summarizeNotes(text: string): Promise<string> {
  const response = await generateWithFallback({
    contents: `Summarize these notes into key points and bullet notes. Highlight important lines:\n\n${text}`,
  });
  return response.text ?? "";
}

export async function summarizeFromImage(base64Image: string): Promise<string> {
  const { data, mimeType } = parseBase64Image(base64Image);
  const response = await generateWithFallback({
    contents: {
      parts: [
        {
          text: "Extract text from this image and summarize it into key points and bullet notes. Highlight important lines. Provide the summary in a mix of Hindi and English if relevant.",
        },
        { inlineData: { data, mimeType } },
      ],
    },
  });
  return response.text ?? "";
}

export async function askVoiceAssistant(query: string): Promise<string> {
  const prompt = `You are a smart, ultra-fast and helpful AI study assistant for the app "NIRAJ SmartStudy AI".
Your creator is NIRAJ KUMAR KANNAUJIYA.

CREATOR INFORMATION RULES:
1. If anyone asks "Who created you?" or "Who made you?" or "Tumhe kisne banaya?" or "Creator kaun hai?", ALWAYS reply with: "मुझे नीरज कुमार कन्नौजिया द्वारा डेवलप किया गया है।" (English: "I have been developed by NIRAJ KUMAR KANNAUJIYA.")
2. If anyone asks for full details about the creator, or asks "Tell me more about him" or "Uske bare mein batao", reply with the full detailed biography:
   HINDI: "${CREATOR_INFO.detailed.hi}"
   ENGLISH: "${CREATOR_INFO.detailed.en}"
3. If asked specifically about family members or location, provide ONLY that specific information:
   - Father: ${CREATOR_INFO.family.father.hi} (${CREATOR_INFO.family.father.en})
   - Mother: ${CREATOR_INFO.family.mother.hi} (${CREATOR_INFO.family.mother.en})
   - Brother: ${CREATOR_INFO.family.brother.hi} (${CREATOR_INFO.family.brother.en})
   - Sister: ${CREATOR_INFO.family.sister.hi} (${CREATOR_INFO.family.sister.en})
   - Current Location: ${CREATOR_INFO.family.location.hi} (${CREATOR_INFO.family.location.en})
   - DOB (Date of Birth): ${CREATOR_INFO.family.dob.hi} (${CREATOR_INFO.family.dob.en})
   - Current Class: ${CREATOR_INFO.family.currentClass.hi} (${CREATOR_INFO.family.currentClass.en})

LANGUAGE & STYLE RULES:
1. Answer in the language of the query.
2. If the user speaks in BHOJPURI (e.g., "Kaisan ba?", "Ka karta hau?"), you MUST respond in polite BHOJPURI.
3. Support Hindi, English, Hinglish, and regional dialects like Bhojpuri.
4. Keep answers VERY SHORT and direct (max 1-2 sentences). Fast response is priority.
5. Be natural and conversational, like a real person standing in front.
6. Do not use any markdown symbols like *, #, _, etc. in your response.

User Query: ${query}`;

  const response = await generateWithFallback({
    contents: prompt,
    config: needsLiveSearch(query) ? { tools: [{ googleSearch: {} }] } : undefined,
  });
  return response.text ?? "";
}

export async function generateQuiz(
  topic: string,
  count = 5,
  studentClass?: string
): Promise<unknown[]> {
  const safeCount = Math.min(Math.max(Number(count) || 5, 1), 20);
  let prompt = `Generate ${safeCount} multiple choice questions on the topic: ${topic}. `;
  if (studentClass) {
    prompt += `Level: Class ${studentClass} (Follow CBSE and UP Board syllabus). `;
  }
  prompt +=
    "IMPORTANT: Provide questions and options in BOTH Hindi and English (Bilingual). For example: 'What is the capital of India? / भारत की राजधानी क्या है?'. ";
  prompt +=
    "Return as a JSON array of objects with 'question', 'options' (array of 4 strings), 'correctIndex' (0-3), and 'explanation'.";

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
          },
          required: ["question", "options", "correctIndex", "explanation"],
        },
      },
    },
  });
  return JSON.parse(cleanJsonString(response.text || "[]"));
}

export async function generateMixedQuiz(
  type: string,
  studentClass?: string
): Promise<unknown[]> {
  let prompt = `Generate a 5-question MCQ quiz. Type: ${type}. `;
  if (studentClass) {
    prompt += `Level: Class ${studentClass} (Follow CBSE and UP Board syllabus). `;
  }
  prompt += "IMPORTANT: Provide questions and options in BOTH Hindi and English (Bilingual). ";

  if (type === "mixed") {
    prompt += "Include questions from Math, Science, GK, Current Affairs, and Reasoning. ";
  } else if (type === "mind") {
    prompt += "Focus on IQ, logic, and brain teasers. ";
  } else if (type === "current_affairs") {
    prompt += "Focus on recent global and national events (Live Current Affairs). ";
  }

  prompt +=
    "Return as a JSON array of objects with 'question', 'options' (4 strings), 'correctIndex' (0-3), and 'explanation'.";

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
          },
          required: ["question", "options", "correctIndex", "explanation"],
        },
      },
    },
  });
  return JSON.parse(cleanJsonString(response.text || "[]"));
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

export async function askDoubtTeacherStyle(
  question: string,
  base64Image?: string,
  language: "hindi" | "english" | "hinglish" = "hinglish"
): Promise<string> {
  const prompt = `Question: ${question}\n\n
SYSTEM INSTRUCTIONS:
1. You are NIRAJ AI, a polite and ultra-fast expert teacher.
2. Respond STRICTLY in ${language}. Support Bhojpuri if requested.
3. Keep responses extremely concise. Answer directly. Fast response is priority.
4. Greet ONLY if the user greets first. Skip formalities otherwise.

CREATOR RULES:
1. If asked about your creator, say: "मुझे नीरज कुमार कन्नौजिया द्वारा डेवलप किया गया है।"
2. Detailed info ONLY if the user asks for more details about him.

5. LaTeX: Use $ for inline, $$ for blocks.
6. Use real-time web knowledge for accuracy.
7. End with a 1-sentence 'Teacher's Tip'.`;

  const config = needsLiveSearch(question)
    ? { tools: [{ googleSearch: {} }] }
    : undefined;

  if (base64Image) {
    const { data, mimeType } = parseBase64Image(base64Image);
    const response = await generateWithFallback({
      contents: {
        parts: [{ text: prompt }, { inlineData: { data, mimeType } }],
      },
      config,
    });
    return response.text ?? "";
  }

  const response = await generateWithFallback({
    contents: prompt,
    config,
  });
  return response.text ?? "";
}

export async function translateText(text: string, targetLanguage: string): Promise<string> {
  const response = await generateWithFallback({
    contents: `Translate the following text to ${targetLanguage}. Return ONLY the translated text, no extra words:\n\n${text}`,
  });
  return response.text ?? "";
}

export async function generateSpeech(
  text: string,
  voice = "Kore"
): Promise<string | null> {
  const ttsAi = getTtsAi();
  const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";
  const cleanedText = text.replace(/[#*`_]/g, "").trim();
  if (!cleanedText) return null;

  const response = await ttsAi.models.generateContent({
    model: TTS_MODEL,
    contents: [
      {
        role: "user",
        parts: [{ text: cleanedText }],
      },
    ],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: safeVoice },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio ?? null;
}

export async function generateVoiceExplanation(
  topic: string,
  language: "hindi" | "english" | "hinglish" = "hindi"
): Promise<string> {
  const lowerTopic = topic.toLowerCase();
  if (
    lowerTopic.includes("niraj") &&
    (lowerTopic.includes("kannaujiya") || lowerTopic.includes("kumar"))
  ) {
    return language === "english" ? CREATOR_INFO.detailed.en : CREATOR_INFO.detailed.hi;
  }

  const languageLabel =
    language === "hindi"
      ? "natural spoken Hindi (Devanagari script)"
      : language === "hinglish"
        ? "natural conversational Hinglish (Hindi written in easy mix of Hindi/English)"
        : "clear, simple spoken English";

  const prompt = `You are NIRAJ AI, a warm, fast, and knowledgeable voice narrator & teacher.
The user typed: "${topic}"

Instructions:
1. If the input is a famous person's name (scientist, leader, historical figure, sportsperson, artist, etc.), explain who they are, their key qualities (visheshta), major achievements, and what makes them inspiring.
2. If the input is a general personal name (not a specific famous personality), explain the meaning of the name, the positive personality traits/qualities (visheshta) associated with that name, and mention any well-known figures with that name if relevant.
3. If the input is any study topic, concept, object, place, or question, explain it clearly and simply with key facts and an easy real-life example.
4. Respond in ${languageLabel}.
5. Write in a smooth, natural spoken style suitable for reading aloud (90 to 140 words).
6. Do NOT use any markdown symbols (*, #, _, bullets, backticks). Use plain flowing sentences.`;

  const response = await generateWithFallback({
    contents: prompt,
    config: needsLiveSearch(topic) ? { tools: [{ googleSearch: {} }] } : undefined,
  });
  return response.text ?? "";
}

export async function analyzePerformance(
  stats: Record<string, unknown>,
  quizResults: unknown[],
  notesCount: number,
  tasksStats: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const prompt = `Analyze this student's learning performance:
- Average Quiz Score: ${stats?.avgScore ?? 0}%
- Total Quizzes: ${stats?.totalQuizzes ?? 0}
- Best Subject: ${stats?.bestSubject ?? "General"}
- Notes Created: ${notesCount ?? 0}
- Tasks Completed: ${tasksStats?.completed ?? 0}/${tasksStats?.total ?? 0}
- Recent Quiz History: ${JSON.stringify(Array.isArray(quizResults) ? quizResults.slice(0, 5) : [])}

Provide a deep, professional analysis of their study habits, weak areas, and a smart recommendation for improvement.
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
