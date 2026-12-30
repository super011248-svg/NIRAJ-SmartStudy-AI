import {
  AppFeatureId,
  assertAiQuotaAvailable,
  consumeAiQuotaOnSuccess,
  isUsageLimitError,
} from "./levelLimits";
import {
  logUserActivity,
  isClientAccountBlocked,
  getClientBlockMessage,
} from "./activityTracker";
import { auth } from "../firebase";
import { lookupOfflineAnswer, saveLocalLearnedAnswer } from "./offlineBrain";
import { getOrCreateGuestIdentity } from "./guestIdentity";

const RETRYABLE_HTTP_STATUSES = new Set([502, 504]);

const ENDPOINT_FEATURE_META: Record<string, { label: string; featureId?: AppFeatureId }> = {
  "/api/gemini/doubt": { label: "Ask Doubt", featureId: "doubt" },
  "/api/gemini/quiz": { label: "Smart Quiz", featureId: "smart_quiz" },
  "/api/gemini/mixed-quiz": { label: "Smart Quiz", featureId: "smart_quiz" },
  "/api/gemini/solve-image": { label: "Scan", featureId: "scan" },
  "/api/gemini/summarize": { label: "Summarizer", featureId: "summarizer" },
  "/api/gemini/summarize-image": { label: "Summarizer", featureId: "summarizer" },
  "/api/gemini/translate": { label: "Translation", featureId: "translator" },
  "/api/gemini/voice-assistant": { label: "Live AI Assistant", featureId: "voice_assistant" },
  "/api/gemini/voice-explanation": { label: "Voice Explain", featureId: "voice_explain" },
  "/api/gemini/auto-study-plan": { label: "Auto Study Plan", featureId: "smart_quiz" },
  "/api/gemini/analyze-performance": { label: "Performance Insights", featureId: "smart_quiz" },
  "/api/gemini/live-current-affairs": { label: "Current Affairs & GK", featureId: "current_affairs" },
  "/api/gemini/study-diagram": { label: "NIRAJ Study Diagram", featureId: "study_diagram" },
  "/api/gemini/generate-image": { label: "AI Image Studio" },
};

export interface ChatTurnPayload {
  role: "user" | "assistant" | "model";
  text: string;
}

export async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const idToken = await currentUser.getIdToken();
      if (idToken) {
        headers["Authorization"] = `Bearer ${idToken}`;
        return headers;
      }
    }
  } catch {
    // Fall back to guest header if token retrieval fails
  }
  try {
    const guest = getOrCreateGuestIdentity();
    if (guest?.id) {
      headers["X-Guest-Id"] = guest.id;
    }
  } catch {
    // Ignore
  }
  return headers;
}

function emitCreditsUpdated(credits: unknown): void {
  if (credits && typeof credits === "object" && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("niraj-credits-updated", { detail: credits }));
  }
}

function getLocalizedBusyMessage(): string {
  let lang = 'hindi';
  try {
    lang = localStorage.getItem('niraj_language') || localStorage.getItem('niraj_doubt_chat_lang') || 'hindi';
  } catch {}
  if (lang === 'english') {
    return 'Please wait a moment, your answer is being prepared...';
  }
  return 'कृपया थोड़ा प्रतीक्षा करें, उत्तर तैयार हो रहा है...';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postGemini<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  if (isClientAccountBlocked()) {
    throw new Error(getClientBlockMessage());
  }
  const meta = ENDPOINT_FEATURE_META[endpoint];
  const featureName = meta?.label || "AI Feature";
  const featureId = meta?.featureId;
  assertAiQuotaAvailable(featureName, featureId);

  const maxAttempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      const headers = await buildAuthHeaders();
      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (data?.credits) {
        emitCreditsUpdated(data.credits);
      }
      if (response.ok) {
        consumeAiQuotaOnSuccess(featureName, featureId);
        return data as T;
      }

      const rawErrorMessage = data?.error || `Request failed (${response.status})`;
      const errorMessage =
        /quota|billing-enabled|settings\s*>\s*secrets|api.?key|resource_exhausted|free-tier key|ai limit|busy|429/i.test(
          String(rawErrorMessage)
        ) || response.status === 429
          ? getLocalizedBusyMessage()
          : rawErrorMessage;
      const errObj = new Error(errorMessage) as Error & { code?: string; status?: number };
      errObj.code = data?.code;
      errObj.status = response.status;
      lastError = errObj;

      if (RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < maxAttempts) {
        await wait(1_000);
        continue;
      }
      throw lastError;
    } catch (err: unknown) {
      const isAbort = (err as { name?: string })?.name === "AbortError";
      const isNetworkErr =
        err instanceof TypeError ||
        isAbort ||
        String((err as { message?: string })?.message || "")
          .toLowerCase()
          .includes("failed to fetch");

      lastError = isAbort || isNetworkErr
        ? new Error(getLocalizedBusyMessage())
        : err instanceof Error
          ? err
          : new Error(getLocalizedBusyMessage());

      if (isNetworkErr && attempt < maxAttempts) {
        await wait(1_000);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error("AI request failed. Please retry.");
}

export interface ApiHealthStatus {
  connected: boolean;
  status: "connected" | "busy" | "error";
  model?: string;
  error?: string;
}

export async function checkApiStatus(): Promise<ApiHealthStatus> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch("/api/gemini/health", { cache: "no-store" });
      if (!response.ok) {
        if (attempt === 1 && response.status >= 500) {
          await wait(600);
          continue;
        }
        return {
          connected: false,
          status: "error",
          error: `Health check failed (${response.status}). Please retry.`,
        };
      }
      const data = await response.json();
      const connected = Boolean(data?.connected);
      const status: ApiHealthStatus["status"] =
        connected
          ? "connected"
          : data?.status === "busy"
            ? "busy"
            : "error";
      return {
        connected,
        status,
        model: typeof data?.model === "string" ? data.model : undefined,
        error: typeof data?.error === "string" ? data.error : undefined,
      };
    } catch {
      if (attempt === 1) {
        await wait(600);
        continue;
      }
    }
  }
  return {
    connected: false,
    status: "error",
    error: "Unable to reach the app server. Please check your internet connection and retry.",
  };
}

export async function checkApiKey(): Promise<boolean> {
  const result = await checkApiStatus();
  return result.connected;
}

export async function solveFromImage(
  base64Image: string,
  language = "Hindi",
  subjectMode = "auto"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/solve-image", {
    image: base64Image,
    language,
    subjectMode,
  });
  void logUserActivity({
    category: "scan",
    title: `Scanned Question (${subjectMode})`,
    prompt: `Image scan (${language}, ${subjectMode})`,
    response: data.text,
    meta: `${language} · ${subjectMode}`,
  });
  return data.text;
}

export interface ExamModePayload {
  enabled: boolean;
  targetExam?: string;
  priorityFilter?: string;
}

export async function summarizeNotes(
  text: string,
  mode = "bullets",
  language = "Hindi",
  examMode?: ExamModePayload
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/summarize", {
    text,
    mode,
    language,
    examMode,
  });
  void logUserActivity({
    category: "summarize",
    title: text.trim().slice(0, 80) || "Notes Summary",
    prompt: text,
    response: data.text,
    meta: `${mode} · ${language}${examMode?.enabled ? " · Exam Mode" : ""}`,
  });
  return data.text;
}

export async function summarizeFromImage(
  base64Image: string,
  mode = "bullets",
  language = "Hindi"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/summarize-image", {
    image: base64Image,
    mode,
    language,
  });
  void logUserActivity({
    category: "summarize",
    title: "Scanned Notes Summary",
    prompt: `Image notes summary (${mode}, ${language})`,
    response: data.text,
    meta: `${mode} · ${language}`,
  });
  return data.text;
}

export interface LiveSearchSource {
  title: string;
  url: string;
}

export interface GroundedChatReply {
  text: string;
  sources: LiveSearchSource[];
  isLiveGrounded: boolean;
}

function sanitizeClientSources(raw: unknown): LiveSearchSource[] {
  if (!Array.isArray(raw)) return [];
  const clean: LiveSearchSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as { title?: unknown; url?: unknown };
    if (typeof obj.url === "string" && /^https?:\/\//i.test(obj.url.trim())) {
      const url = obj.url.trim();
      if (!clean.some((s) => s.url === url)) {
        clean.push({
          title:
            typeof obj.title === "string" && obj.title.trim()
              ? obj.title.trim().slice(0, 80)
              : "Source",
          url,
        });
      }
    }
    if (clean.length >= 6) break;
  }
  return clean;
}

export async function askVoiceAssistantWithSources(
  query: string,
  history?: ChatTurnPayload[],
  language = "auto",
  memoryContext?: string
): Promise<GroundedChatReply> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const offline = lookupOfflineAnswer(query);
    if (offline) {
      return {
        text: `${offline.answer}\n\n(ऑफ़लाइन ज्ञान बैंक से)`,
        sources: [],
        isLiveGrounded: false,
      };
    }
  }
  try {
    const data = await postGemini<{
      text?: string;
      sources?: unknown;
      isLiveGrounded?: boolean;
    }>("/api/gemini/voice-assistant", {
      query,
      history,
      language,
      memoryContext,
    });
    const reply =
      typeof data?.text === "string" && data.text.trim()
        ? data.text
        : "Maaf kijiye, abhi jawab nahi mil paaya. Kripya dobara try karein.";
    const sources = sanitizeClientSources(data?.sources);
    const isLiveGrounded = Boolean(data?.isLiveGrounded || sources.length > 0);
    if (!isLiveGrounded) {
      saveLocalLearnedAnswer(query, reply, "Voice Q&A");
    }
    void logUserActivity({
      category: "voice_talk",
      title: query.trim().slice(0, 80) || "Voice Talk",
      prompt: query,
      response: reply,
      meta: isLiveGrounded ? `${language} · Live Search` : language,
    });
    return { text: reply, sources, isLiveGrounded };
  } catch (err: unknown) {
    if (isUsageLimitError(err)) {
      return { text: err.message, sources: [], isLiveGrounded: false };
    }
    const offlineHit = lookupOfflineAnswer(query);
    if (offlineHit) {
      return {
        text: `${offlineHit.answer}\n\n(ऑफ़लाइन ज्ञान बैंक से)`,
        sources: [],
        isLiveGrounded: false,
      };
    }
    console.error(err);
    const msg = (err as { message?: string })?.message || "";
    if (msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("upgrade") || msg.toLowerCase().includes("plan")) {
      return { text: msg, sources: [], isLiveGrounded: false };
    }
    return {
      text: "Sorry, the server is busy right now. Please try again in a moment.",
      sources: [],
      isLiveGrounded: false,
    };
  }
}

export async function askVoiceAssistant(
  query: string,
  history?: ChatTurnPayload[],
  language = "auto",
  memoryContext?: string
): Promise<string> {
  const result = await askVoiceAssistantWithSources(query, history, language, memoryContext);
  return result.text;
}

export async function generateQuiz(
  topic: string,
  count: number = 5,
  studentClass?: string,
  previousQuestions?: string[],
  difficulty = "medium",
  language = "Bilingual",
  examMode?: ExamModePayload
) {
  const data = await postGemini<{ questions: any[] }>("/api/gemini/quiz", {
    topic,
    count,
    studentClass,
    previousQuestions,
    difficulty,
    language,
    examMode,
  });
  return data.questions || [];
}

export async function generateAutoStudyPlan(history: any[]) {
  const data = await postGemini<{ plan: any }>("/api/gemini/auto-study-plan", {
    history,
  });
  return data.plan || {};
}

export async function generateMixedQuiz(
  type: string,
  studentClass?: string,
  previousQuestions?: string[],
  count: number = 5,
  difficulty = "medium",
  language = "Bilingual",
  examMode?: ExamModePayload
) {
  const data = await postGemini<{ questions: any[] }>("/api/gemini/mixed-quiz", {
    type,
    studentClass,
    previousQuestions,
    count,
    difficulty,
    language,
    examMode,
  });
  return data.questions || [];
}

export interface ExamPriorityTopic {
  id: string;
  title: string;
  subject: string;
  priority: "critical" | "high" | "expected";
  frequencyLabel: string;
  weightageHint: string;
  expectedQuestionStyle: string;
  keyRevisionPoints: string[];
  quizTopic: string;
  summaryPrompt: string;
}

export interface ExamPriorityQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  priority: "critical" | "high" | "expected";
  askedTag: string;
}

export interface ExamPriorityPack {
  topic: string;
  targetExam: string;
  language: string;
  examOverview: string;
  expectedTopics: ExamPriorityTopic[];
  frequentQuestions: ExamPriorityQuestion[];
}

export async function generateExamPriorityPack(params: {
  topic: string;
  targetExam?: string;
  language?: string;
  questionCount?: number;
}): Promise<ExamPriorityPack> {
  const data = await postGemini<{ pack: ExamPriorityPack }>("/api/gemini/exam-mode", params);
  return data.pack;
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
  excludeQuestions?: string[];
}): Promise<{
  items: LiveCurrentAffairItem[];
  updatedAt: string;
  sources: Array<{ title: string; url: string }>;
}> {
  const data = await postGemini<{
    items: LiveCurrentAffairItem[];
    updatedAt: string;
    sources: Array<{ title: string; url: string }>;
  }>("/api/gemini/live-current-affairs", params);
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    updatedAt: data?.updatedAt || new Date().toISOString(),
    sources: Array.isArray(data?.sources) ? data.sources : [],
  };
}

export async function translateCurrentAffairsItems(params: {
  items: LiveCurrentAffairItem[];
  targetLanguage: string;
}): Promise<{ items: LiveCurrentAffairItem[]; language: string }> {
  return postGemini<{ items: LiveCurrentAffairItem[]; language: string }>(
    "/api/gemini/translate-current-affairs",
    params
  );
}

export async function extractOwnerKnowledgeFact(
  message: string,
  history?: ChatTurnPayload[]
): Promise<{ shouldSave: boolean; topic: string; answer: string }> {
  const headers = await buildAuthHeaders();
  const response = await fetch("/api/gemini/extract-knowledge", {
    method: "POST",
    headers,
    body: JSON.stringify({ message, history }),
  });
  if (!response.ok) {
    return { shouldSave: false, topic: "", answer: "" };
  }
  const data = await response.json().catch(() => ({}));
  return {
    shouldSave: Boolean(data?.shouldSave),
    topic: typeof data?.topic === "string" ? data.topic : "",
    answer: typeof data?.answer === "string" ? data.answer : "",
  };
}

export async function askDoubtTeacherStyleWithSources(
  question: string,
  base64Image?: string,
  language = "Hindi",
  history?: ChatTurnPayload[],
  memoryContext?: string
): Promise<GroundedChatReply> {
  if (!base64Image && typeof navigator !== "undefined" && !navigator.onLine) {
    const offline = lookupOfflineAnswer(question);
    if (offline) {
      return {
        text: `${offline.answer}\n\n(ऑफ़लाइन ज्ञान बैंक से)`,
        sources: [],
        isLiveGrounded: false,
      };
    }
  }
  try {
    const data = await postGemini<{
      text: string;
      sources?: unknown;
      isLiveGrounded?: boolean;
    }>("/api/gemini/doubt", {
      question,
      image: base64Image,
      language,
      history,
      memoryContext,
    });
    const sources = sanitizeClientSources(data?.sources);
    const isLiveGrounded = Boolean(data?.isLiveGrounded || sources.length > 0);
    if (!base64Image && question.trim() && data?.text && !isLiveGrounded) {
      saveLocalLearnedAnswer(question, data.text, "Doubt Q&A");
    }
    void logUserActivity({
      category: "doubt_chat",
      title: question.trim().slice(0, 80) || "Ask Doubt",
      prompt: question,
      response: data.text,
      meta: base64Image
        ? `${language} + image`
        : isLiveGrounded
          ? `${language} · Live Search`
          : language,
    });
    return { text: data.text, sources, isLiveGrounded };
  } catch (err: unknown) {
    if (!base64Image && !isUsageLimitError(err)) {
      const offline = lookupOfflineAnswer(question);
      if (offline) {
        return {
          text: `${offline.answer}\n\n(ऑफ़लाइन ज्ञान बैंक से)`,
          sources: [],
          isLiveGrounded: false,
        };
      }
    }
    throw err;
  }
}

export async function askDoubtTeacherStyle(
  question: string,
  base64Image?: string,
  language = "Hindi",
  history?: ChatTurnPayload[],
  memoryContext?: string
): Promise<string> {
  const result = await askDoubtTeacherStyleWithSources(
    question,
    base64Image,
    language,
    history,
    memoryContext
  );
  return result.text;
}

export async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/translate", {
    text,
    targetLanguage,
    sourceLanguage,
  });
  void logUserActivity({
    category: "translate",
    title: `Translate: ${text.trim().slice(0, 50) || targetLanguage}`,
    prompt: text,
    response: data.text,
    meta: `${sourceLanguage || "Auto"} -> ${targetLanguage}`,
  });
  return data.text;
}

export type TranslationTone = "natural" | "simple" | "formal" | "academic";

export interface TranslationExampleItem {
  sentence: string;
  contextLabel?: string;
}

export interface AdvancedTranslationResponse {
  text: string;
  detectedLanguage: string;
  transliteration?: string;
  examples?: TranslationExampleItem[];
}

export async function translateTextAdvanced(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string,
  tone: TranslationTone = "natural"
): Promise<AdvancedTranslationResponse> {
  const data = await postGemini<AdvancedTranslationResponse>("/api/gemini/translate", {
    text,
    targetLanguage,
    sourceLanguage,
    tone,
    detailed: true,
  });
  void logUserActivity({
    category: "translate",
    title: `Translate: ${text.trim().slice(0, 50) || targetLanguage}`,
    prompt: text,
    response: data.text,
    meta: `${data.detectedLanguage || sourceLanguage || "Auto"} -> ${targetLanguage}`,
  });
  return {
    text: (data.text || "").trim(),
    detectedLanguage: (data.detectedLanguage || sourceLanguage || "Detected").trim(),
    transliteration: (data.transliteration || "").trim(),
    examples: Array.isArray(data.examples)
      ? data.examples.filter((item) => item && typeof item.sentence === "string" && item.sentence.trim())
      : [],
  };
}

export interface PhotoTranslationResponse {
  extractedText: string;
  translatedText: string;
  detectedLanguage: string;
  transliteration?: string;
  examples?: TranslationExampleItem[];
}

export async function translatePhoto(
  base64Image: string,
  targetLanguage: string,
  sourceLanguage?: string,
  tone: TranslationTone = "natural"
): Promise<PhotoTranslationResponse> {
  const data = await postGemini<PhotoTranslationResponse>("/api/gemini/translate-image", {
    image: base64Image,
    targetLanguage,
    sourceLanguage,
    tone,
  });
  void logUserActivity({
    category: "translate",
    title: `Photo Translate -> ${targetLanguage}`,
    prompt: data.extractedText ? data.extractedText.slice(0, 200) : "Photo translation",
    response: data.translatedText || "",
    meta: `${data.detectedLanguage || sourceLanguage || "Auto"} -> ${targetLanguage} (Photo)`,
  });
  return {
    extractedText: (data.extractedText || "").trim(),
    translatedText: (data.translatedText || "").trim(),
    detectedLanguage: (data.detectedLanguage || sourceLanguage || "Detected").trim(),
    transliteration: (data.transliteration || "").trim(),
    examples: Array.isArray(data.examples)
      ? data.examples.filter((item) => item && typeof item.sentence === "string" && item.sentence.trim())
      : [],
  };
}

let ttsQuotaCooldownUntil = 0;

export interface SpeechResult {
  audio: string | null;
  quotaExceeded?: boolean;
  message?: string;
}

export interface SpeechPersonaOptions {
  voiceId?: string;
  gender?: "Male" | "Female" | "Neutral";
  language?: string;
}

export async function generateSpeechResult(
  text: string,
  voice: "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr" = "Kore",
  style?: string,
  persona?: SpeechPersonaOptions
): Promise<SpeechResult> {
  if (isClientAccountBlocked()) {
    return { audio: null, message: getClientBlockMessage() };
  }
  if (Date.now() < ttsQuotaCooldownUntil) {
    return {
      audio: null,
      quotaExceeded: true,
      message: "Sorry, the server is busy right now. Please try again in a moment.",
    };
  }

  try {
    const response = await fetch("/api/gemini/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        voice,
        ...(style ? { style } : {}),
        ...(persona?.voiceId ? { voiceId: persona.voiceId } : {}),
        ...(persona?.gender ? { gender: persona.gender } : {}),
        ...(persona?.language ? { language: persona.language } : {}),
      }),
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 429 || data?.quotaExceeded) {
      ttsQuotaCooldownUntil = Date.now() + 60_000;
      return {
        audio: null,
        quotaExceeded: true,
        message: "Sorry, the server is busy right now. Please try again in a moment.",
      };
    }

    if (!response.ok) {
      console.warn("Speech generation unavailable, falling back to device voice:", data?.error || response.status);
      return { audio: null };
    }

    return { audio: data?.audio ?? null };
  } catch (err) {
    console.warn("Speech generation unavailable, falling back to device voice:", err);
    return { audio: null };
  }
}

export async function generateSpeech(
  text: string,
  voice: "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr" = "Kore",
  style?: string,
  persona?: SpeechPersonaOptions
): Promise<string | null> {
  const result = await generateSpeechResult(text, voice, style, persona);
  return result.audio;
}

export async function generateVoiceExplanation(
  topic: string,
  language = "Hindi"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/voice-explanation", {
    topic,
    language,
  });
  void logUserActivity({
    category: "voice_explain",
    title: topic.trim().slice(0, 80) || "Voice Explain",
    prompt: topic,
    response: data.text,
    meta: language,
  });
  return data.text;
}

export async function analyzePerformance(
  stats: any,
  quizResults: any[],
  notesCount: number,
  tasksStats: any
) {
  const data = await postGemini<{ analysis: any }>("/api/gemini/analyze-performance", {
    stats,
    quizResults,
    notesCount,
    tasksStats,
  });
  return data.analysis || {};
}

export async function generateImage(
  prompt: string,
  base64Image?: string,
  aspectRatio: "1:1" | "16:9" | "9:16" = "1:1"
): Promise<string> {
  const data = await postGemini<{ url: string }>("/api/gemini/generate-image", {
    prompt,
    image: base64Image,
    aspectRatio,
  });
  return data.url;
}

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

export async function generateStudyDiagram(params: {
  topic: string;
  style: StudyDiagramStyle;
  language?: string;
  subject?: string;
  convertFromTitle?: string;
}): Promise<StudyDiagramResult> {
  const data = await postGemini<{ diagram: StudyDiagramResult }>("/api/gemini/study-diagram", {
    topic: params.topic,
    style: params.style,
    language: params.language || "English",
    subject: params.subject || "Auto",
    convertFromTitle: params.convertFromTitle,
  });
  if (data.diagram) {
    void logUserActivity({
      category: "study_diagram",
      title: `${params.style === "3d" ? "3D " : params.style === "handwritten" ? "Handwritten " : ""}${data.diagram.title}`.slice(0, 80),
      prompt: params.topic,
      response: data.diagram.summary,
    });
  }
  return data.diagram;
}

export async function streamGeminiResponse(
  prompt: string,
  onChunk: (text: string) => void,
  systemInstruction?: string
): Promise<void> {
  if (isClientAccountBlocked()) {
    throw new Error(getClientBlockMessage());
  }
  const headers = await buildAuthHeaders();
  const response = await fetch("/api/gemini/stream", {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt, systemInstruction }),
  });

  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    if (data?.credits) emitCreditsUpdated(data.credits);
    throw new Error(data?.error || `Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullResponse = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6).trim();
      if (payload === "[DONE]") {
        if (fullResponse.trim()) {
          void logUserActivity({
            category: "doubt_chat",
            title: prompt.trim().slice(0, 80) || "AI Chat",
            prompt,
            response: fullResponse,
          });
        }
        return;
      }
      const parsed = JSON.parse(payload);
      if (parsed.credits) emitCreditsUpdated(parsed.credits);
      if (parsed.error) throw new Error(parsed.error);
      if (parsed.text) {
        fullResponse += parsed.text;
        onChunk(parsed.text);
      }
    }
  }

  if (fullResponse.trim()) {
    void logUserActivity({
      category: "doubt_chat",
      title: prompt.trim().slice(0, 80) || "AI Chat",
      prompt,
      response: fullResponse,
    });
  }
}

export interface PdfAnalysisResult {
  title: string;
  documentType: string;
  language: string;
  whatsInside: string;
  keyPoints: string[];
  detailedSummary: string;
  shortSummary: string;
  importantQuestions: string[];
}

export async function analyzePdfDocument(params: {
  pdfDataUrl?: string;
  pdfFileName?: string;
  textContent?: string;
  fileName?: string;
  language?: string;
}): Promise<PdfAnalysisResult> {
  const data = await postGemini<{ analysis: PdfAnalysisResult }>(
    "/api/gemini/analyze-pdf",
    params
  );
  if (!data?.analysis) {
    throw new Error("Could not analyze this PDF. Please try again.");
  }
  return data.analysis;
}

