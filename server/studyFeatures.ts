import {
  getAi,
  getPreferredTextModels,
  markModelResult,
  getCurrentIstDateTimeInfo,
  sanitizeLanguageLabel,
  getStrictNativeScriptRule,
  formatGeminiError,
} from "./gemini.ts";

export interface StudySourceLink {
  title: string;
  url: string;
}

function safeJsonParse<T>(raw: string): T | null {
  if (!raw || typeof raw !== "string") return null;
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const firstObj = cleaned.indexOf("{");
  const lastObj = cleaned.lastIndexOf("}");
  if (firstObj !== -1 && lastObj > firstObj) {
    cleaned = cleaned.slice(firstObj, lastObj + 1);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

function isRateLimitErr(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || err || "");
  return /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
}

async function generateJsonWithFallback(params: {
  contents: any;
  systemInstruction: string;
  timeoutMs?: number;
  preferFast?: boolean;
  maxOutputTokens?: number;
  temperature?: number;
  disableThinking?: boolean;
}): Promise<string> {
  const ai = getAi();
  const [firstModel, secondModel] = getPreferredTextModels();
  const orderedModels = params.preferFast
    ? [secondModel, firstModel]
    : [firstModel, secondModel];
  const timeoutMs = params.timeoutMs ?? 20_000;
  let lastError: unknown;

  for (const model of orderedModels) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const baseConfig: Record<string, any> = {
        systemInstruction: params.systemInstruction,
        responseMimeType: "application/json",
        temperature: params.temperature ?? 0.45,
      };
      if (params.maxOutputTokens) baseConfig.maxOutputTokens = params.maxOutputTokens;
      if (params.disableThinking) baseConfig.thinkingConfig = { thinkingBudget: 0 };

      const runReq = (cfg: Record<string, any>) =>
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: cfg,
        });

      const reqPromise = runReq(baseConfig).catch((err) => {
        if (params.disableThinking && /thinking/i.test(String(err?.message || err))) {
          const { thinkingConfig: _omit, ...fallbackCfg } = baseConfig;
          return runReq(fallbackCfg);
        }
        throw err;
      });
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("503 UNAVAILABLE: AI request timed out.")), timeoutMs);
      });
      const res = await Promise.race([reqPromise, timeoutPromise]);
      const text = (res.text ?? "").trim();
      if (text) {
        markModelResult(model, true);
        return text;
      }
    } catch (err) {
      lastError = err;
      if (isRateLimitErr(err)) markModelResult(model, false, err);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastError || new Error("AI response was empty. Please try again.");
}

function appendUniqueSource(target: StudySourceLink[], rawUrl: unknown, rawTitle: unknown): void {
  if (typeof rawUrl !== "string" || !/^https?:\/\//i.test(rawUrl.trim())) return;
  const url = rawUrl.trim();
  if (target.some((s) => s.url === url)) return;
  let title = typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : "";
  if (!title) {
    try {
      title = new URL(url).hostname.replace(/^www\./i, "");
    } catch {
      title = "News Source";
    }
  }
  target.push({ title: title.slice(0, 72), url });
}

function extractSourcesFromInteraction(interaction: any): StudySourceLink[] {
  const sources: StudySourceLink[] = [];
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (const step of steps) {
    if (step?.type === "model_output" && Array.isArray(step?.content)) {
      for (const block of step.content) {
        if (block?.type === "text" && Array.isArray(block?.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.type === "url_citation" && ann?.url) {
              appendUniqueSource(sources, ann.url, ann.title);
              if (sources.length >= 6) return sources;
            }
          }
        }
      }
    }
  }
  return sources;
}

function extractSourcesFromResponse(response: any): StudySourceLink[] {
  const sources: StudySourceLink[] = [];
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (Array.isArray(chunks)) {
    for (const c of chunks) {
      appendUniqueSource(sources, c?.web?.uri, c?.web?.title);
      if (sources.length >= 6) break;
    }
  }
  return sources;
}

function normalizeQuizOptions(opts: unknown): string[] {
  if (!Array.isArray(opts)) return ["Option A", "Option B", "Option C", "Option D"];
  const cleaned = opts.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 4);
  while (cleaned.length < 4) cleaned.push(`Option ${String.fromCharCode(65 + cleaned.length)}`);
  return cleaned;
}

// ---------------------------------------------------------------------------
// 1. Adaptive Weak-Area Coach (3-min voice script + targeted retry MCQs)
// ---------------------------------------------------------------------------
export interface WeakAreaCoachSegment {
  id: string;
  stage: string;
  title: string;
  bulletSummary: string;
  spokenScript: string;
  estimatedSec: number;
}

export interface StudyMcqItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WeakAreaCoachResult {
  topic: string;
  subject: string;
  language: string;
  headline: string;
  totalEstimatedSec: number;
  segments: WeakAreaCoachSegment[];
  retryQuiz: StudyMcqItem[];
  flashcardHint: {
    front: string;
    frontHi: string;
    back: string;
    backHi: string;
    example: string;
  };
}

export async function generateWeakAreaCoachLesson(params: {
  topic: string;
  subject: string;
  missedQuestions: Array<{ question: string; studentAnswer?: string; correctAnswer: string; explanation?: string }>;
  language?: string;
}): Promise<WeakAreaCoachResult> {
  const language = sanitizeLanguageLabel(params.language, "Hindi");
  const scriptRule = getStrictNativeScriptRule(language);
  const topic = String(params.topic || "Core Concept").trim().slice(0, 120);
  const subject = String(params.subject || "General").trim().slice(0, 80);
  const missedList = (Array.isArray(params.missedQuestions) ? params.missedQuestions : [])
    .slice(0, 6)
    .map(
      (q, i) =>
        `${i + 1}. Q: ${String(q.question || "").slice(0, 220)} | Student answered: ${String(q.studentAnswer || "skipped").slice(0, 120)} | Correct: ${String(q.correctAnswer || "").slice(0, 140)}`
    )
    .join("\n");

  const systemInstruction = `You are a warm, encouraging Indian senior tutor inside NIRAJ SmartStudy AI.
Generate a focused ~3-minute spoken coaching lesson (4 short audio segments) plus 4 targeted retry MCQs that fix the student's exact misconceptions.
Target Language: ${language}. ${scriptRule}
Output STRICT JSON with schema:
{
  "headline": "short encouraging title",
  "segments": [
    { "stage": "1 · Core Idea", "title": "...", "bulletSummary": "1-2 concise scannable lines", "spokenScript": "warm natural spoken script (~70-100 words, zero markdown/emojis)", "estimatedSec": 45 },
    { "stage": "2 · Common Trap", "title": "...", "bulletSummary": "...", "spokenScript": "...", "estimatedSec": 45 },
    { "stage": "3 · Memory Trick", "title": "...", "bulletSummary": "...", "spokenScript": "...", "estimatedSec": 45 },
    { "stage": "4 · Exam Recap", "title": "...", "bulletSummary": "...", "spokenScript": "...", "estimatedSec": 45 }
  ],
  "retryQuiz": [
    { "question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "brief explanation" }
  ],
  "flashcardHint": {
    "front": "English question/term",
    "frontHi": "Hindi question/term",
    "back": "Concise English answer",
    "backHi": "Concise Hindi answer",
    "example": "short real-world or formula example"
  }
}`;

  const raw = await generateJsonWithFallback({
    contents: `Subject: ${subject}\nWeak Topic: ${topic}\nMissed Quiz Questions:\n${missedList || "Student needs foundational revision on this topic."}\nCreate the 3-minute voice coaching lesson and 4 fresh retry MCQs.`,
    systemInstruction,
  });

  const parsed = safeJsonParse<any>(raw) || {};
  const segments: WeakAreaCoachSegment[] = (Array.isArray(parsed.segments) ? parsed.segments : [])
    .slice(0, 4)
    .map((s: any, idx: number) => ({
      id: `seg-${idx + 1}`,
      stage: String(s?.stage || `${idx + 1} · Step`).slice(0, 40),
      title: String(s?.title || topic).slice(0, 90),
      bulletSummary: String(s?.bulletSummary || "").slice(0, 260),
      spokenScript: String(s?.spokenScript || "").replace(/[*#`_~]/g, "").trim().slice(0, 1400),
      estimatedSec: Math.min(90, Math.max(20, Number(s?.estimatedSec) || 45)),
    }))
    .filter((s: WeakAreaCoachSegment) => s.spokenScript.length > 0);

  const retryQuiz: StudyMcqItem[] = (Array.isArray(parsed.retryQuiz) ? parsed.retryQuiz : [])
    .slice(0, 5)
    .map((q: any) => ({
      question: String(q?.question || "").trim(),
      options: normalizeQuizOptions(q?.options),
      correctIndex: Math.min(3, Math.max(0, Number(q?.correctIndex) || 0)),
      explanation: String(q?.explanation || "").trim(),
    }))
    .filter((q: StudyMcqItem) => q.question.length > 4);

  return {
    topic,
    subject,
    language,
    headline: String(parsed.headline || `${topic} — Quick Mastery Coach`).slice(0, 120),
    totalEstimatedSec: segments.reduce((sum, s) => sum + s.estimatedSec, 0) || 180,
    segments,
    retryQuiz,
    flashcardHint: {
      front: String(parsed.flashcardHint?.front || `Key concept: ${topic}`).slice(0, 220),
      frontHi: String(parsed.flashcardHint?.frontHi || `${topic} का मुख्य सिद्धांत क्या है?`).slice(0, 220),
      back: String(parsed.flashcardHint?.back || "").slice(0, 320),
      backHi: String(parsed.flashcardHint?.backHi || "").slice(0, 320),
      example: String(parsed.flashcardHint?.example || "").slice(0, 220),
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Snap-to-Study Camera Solver (Summary + Diagram + Translated Terms + Quiz)
// ---------------------------------------------------------------------------
export interface SnapDiagramNode {
  id: string;
  label: string;
  note: string;
  level: 0 | 1 | 2;
  parentId?: string;
}

export interface SnapTranslatedTerm {
  term: string;
  translated: string;
  meaning: string;
}

export interface SnapToStudyResult {
  title: string;
  subject: string;
  language: string;
  targetLanguage: string;
  summary: string;
  keyPoints: string[];
  diagramTitle: string;
  diagramNodes: SnapDiagramNode[];
  translatedTerms: SnapTranslatedTerm[];
  quickQuiz: StudyMcqItem[];
}

export async function analyzeSnapToStudyImage(params: {
  imageDataUrl: string;
  language?: string;
  targetLanguage?: string;
}): Promise<SnapToStudyResult> {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,(.+)$/i.exec(params.imageDataUrl || "");
  if (!match) {
    throw new Error("Please upload or capture a clear JPEG, PNG, or WebP image.");
  }
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const base64Data = match[2];
  const language = sanitizeLanguageLabel(params.language, "Hindi");
  const targetLanguage = sanitizeLanguageLabel(params.targetLanguage, language);
  const scriptRule = getStrictNativeScriptRule(language);

  const systemInstruction = `You are Snap-to-Study inside NIRAJ SmartStudy AI.
Analyze the textbook page, formula sheet, or handwritten note image carefully.
CRITICAL LANGUAGE RULE: Write ALL explanatory content (title, summary, keyPoints, diagramTitle, diagramNodes label/note, translatedTerms meaning, and quickQuiz question/options/explanation) STRICTLY in ${language}.
${scriptRule}
Return STRICT JSON:
{
  "title": "concise chapter/topic title in ${language}",
  "subject": "Physics / Chemistry / Maths / Biology / History / English / etc.",
  "summary": "clear 3-5 sentence easy explanation in ${language}",
  "keyPoints": ["short bullet 1 in ${language}", "short bullet 2 in ${language}", "short bullet 3 in ${language}", "short bullet 4 in ${language}"],
  "diagramTitle": "short flow diagram title in ${language}",
  "diagramNodes": [
    { "id": "root", "label": "Core Concept in ${language}", "note": "short 1-line annotation in ${language}", "level": 0 },
    { "id": "n1", "label": "Branch 1 in ${language}", "note": "short explanation in ${language}", "level": 1, "parentId": "root" },
    { "id": "n2", "label": "Branch 2 in ${language}", "note": "short explanation in ${language}", "level": 1, "parentId": "root" },
    { "id": "n3", "label": "Branch 3 in ${language}", "note": "short explanation in ${language}", "level": 1, "parentId": "root" },
    { "id": "n1a", "label": "Detail 1 in ${language}", "note": "formula or example in ${language}", "level": 2, "parentId": "n1" }
  ],
  "translatedTerms": [
    { "term": "Original key term", "translated": "Term translated to ${targetLanguage}", "meaning": "1-line student-friendly meaning in ${language}" }
  ],
  "quickQuiz": [
    { "question": "... in ${language}", "options": ["Opt A", "Opt B", "Opt C", "Opt D"], "correctIndex": 2, "explanation": "short explanation in ${language}" }
  ]
}
Place correct answers randomly across 0, 1, 2, 3 (never always 0). Keep diagramNodes between 5 and 8 nodes, translatedTerms between 4 and 6 items, and quickQuiz at exactly 3 MCQs.`;

  const raw = await generateJsonWithFallback({
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType, data: base64Data } },
          { text: `Create a Snap-to-Study breakdown (summary in ${language}, key terms translated to ${targetLanguage}, simplified concept diagram, and 3 quick check MCQs).` },
        ],
      },
    ],
    systemInstruction,
    timeoutMs: 28_000,
  });

  const parsed = safeJsonParse<any>(raw) || {};
  const diagramNodes: SnapDiagramNode[] = (Array.isArray(parsed.diagramNodes) ? parsed.diagramNodes : [])
    .slice(0, 9)
    .map((n: any, idx: number) => ({
      id: String(n?.id || `node-${idx}`),
      label: String(n?.label || `Step ${idx + 1}`).slice(0, 60),
      note: String(n?.note || "").slice(0, 180),
      level: (n?.level === 0 ? 0 : n?.level === 2 ? 2 : 1) as 0 | 1 | 2,
      parentId: typeof n?.parentId === "string" ? n.parentId : idx === 0 ? undefined : "root",
    }));

  const translatedTerms: SnapTranslatedTerm[] = (Array.isArray(parsed.translatedTerms) ? parsed.translatedTerms : [])
    .slice(0, 8)
    .map((t: any) => ({
      term: String(t?.term || "").trim().slice(0, 80),
      translated: String(t?.translated || "").trim().slice(0, 80),
      meaning: String(t?.meaning || "").trim().slice(0, 200),
    }))
    .filter((t: SnapTranslatedTerm) => t.term.length > 0);

  const quickQuiz: StudyMcqItem[] = (Array.isArray(parsed.quickQuiz) ? parsed.quickQuiz : [])
    .slice(0, 4)
    .map((q: any) => {
      const normOpts = normalizeQuizOptions(q?.options);
      const rawIdx = Math.min(Math.max(0, normOpts.length - 1), Math.max(0, Number(q?.correctIndex) || 0));
      const tagged = normOpts.map((text, idx) => ({ text, ok: idx === rawIdx }));
      for (let i = tagged.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = tagged[i];
        tagged[i] = tagged[j];
        tagged[j] = tmp;
      }
      return {
        question: String(q?.question || "").trim(),
        options: tagged.map((o) => o.text),
        correctIndex: Math.max(0, tagged.findIndex((o) => o.ok)),
        explanation: String(q?.explanation || "").trim(),
      };
    })
    .filter((q: StudyMcqItem) => q.question.length > 4);

  return {
    title: String(parsed.title || "Scanned Study Note").slice(0, 100),
    subject: String(parsed.subject || "General Studies").slice(0, 60),
    language,
    targetLanguage,
    summary: String(parsed.summary || "Could not extract summary from the image.").slice(0, 1200),
    keyPoints: (Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [])
      .map((p: any) => String(p || "").trim())
      .filter(Boolean)
      .slice(0, 6),
    diagramTitle: String(parsed.diagramTitle || "Concept Flow Diagram").slice(0, 90),
    diagramNodes,
    translatedTerms,
    quickQuiz,
  };
}

// ---------------------------------------------------------------------------
// 3. Daily Current Affairs Audio Brief (Live Search Grounded, volatile: true)
// ---------------------------------------------------------------------------
export interface DailyBriefSegment {
  id: string;
  category: string;
  title: string;
  bulletSummary: string;
  spokenScript: string;
}

export interface DailyAudioBriefResult {
  dateKey: string;
  dateDisplay: string;
  language: string;
  headline: string;
  segments: DailyBriefSegment[];
  sources: StudySourceLink[];
  mcqs: StudyMcqItem[];
  isLiveGrounded: boolean;
  quotaFallback: boolean;
  fallbackNotice?: string;
  volatile: true;
  fetchedAt: string;
}

export async function generateDailyCurrentAffairsBrief(params: {
  language?: string;
}): Promise<DailyAudioBriefResult> {
  const ist = getCurrentIstDateTimeInfo();
  const istIsoDate = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const language = sanitizeLanguageLabel(params.language, "Hindi");
  const scriptRule = getStrictNativeScriptRule(language);

  const systemInstruction = `You are the Daily Current Affairs News Anchor for NIRAJ SmartStudy AI.
Today's IST Date: ${ist.dateEn} (${istIsoDate}).
${scriptRule}
Produce a crisp ~2-minute spoken daily digest focused on exam-relevant India & World news, economy, science, sports, and government updates from today/recent days.
IMPORTANT: Always return STRICT JSON ONLY (no markdown fences) with this exact shape:
{
  "headline": "Short headline for today's brief",
  "segments": [
    { "category": "India", "title": "Story title", "bulletSummary": "1-2 line crisp fact", "spokenScript": "natural 45-65 word spoken news script, zero emojis/markdown" },
    { "category": "Economy", "title": "...", "bulletSummary": "...", "spokenScript": "..." },
    { "category": "Science & Tech", "title": "...", "bulletSummary": "...", "spokenScript": "..." },
    { "category": "World / Sports", "title": "...", "bulletSummary": "...", "spokenScript": "..." }
  ],
  "mcqs": [
    { "question": "exam-style MCQ", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "concise factual reason" },
    { "question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 1, "explanation": "..." },
    { "question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 2, "explanation": "..." }
  ]
}`;

  const prompt = `Search for today's (${ist.dateEn}) most important exam-relevant India & World current affairs news. Create a 2-minute spoken daily brief in ${language} and 3 exam-style MCQs grounded in those verified news stories.`;

  const ai = getAi();
  const [firstModel, secondModel] = getPreferredTextModels();
  let rawText = "";
  let sources: StudySourceLink[] = [];
  let isLiveGrounded = false;
  let quotaFallback = false;
  let fallbackNotice: string | undefined;

  // Attempt 1: Modern Interactions API with Google Search grounding (store: false)
  for (const model of [firstModel, secondModel]) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const ixPromise = (ai as any).interactions.create({
        model,
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: "google_search" }],
        store: false,
      });
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Live search timeout")), 18_000);
      });
      const ix = await Promise.race([ixPromise, timeoutPromise]);
      const out = typeof ix?.output_text === "string" ? ix.output_text.trim() : "";
      if (out) {
        rawText = out;
        sources = extractSourcesFromInteraction(ix);
        isLiveGrounded = true;
        markModelResult(model, true);
        break;
      }
    } catch (err) {
      if (isRateLimitErr(err)) {
        quotaFallback = true;
        fallbackNotice = "Live Google Search quota is temporarily busy. Showing a quick exam-oriented brief without live web citations.";
        markModelResult(model, false, err);
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // Attempt 2: generateContent with googleSearch tool
  if (!rawText && !quotaFallback) {
    try {
      const res = await ai.models.generateContent({
        model: secondModel,
        contents: prompt,
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
        },
      });
      const out = (res.text ?? "").trim();
      if (out) {
        rawText = out;
        sources = extractSourcesFromResponse(res);
        isLiveGrounded = sources.length > 0;
      }
    } catch (err) {
      if (isRateLimitErr(err)) {
        quotaFallback = true;
        fallbackNotice = "Live Google Search quota is temporarily busy. Showing an exam-oriented revision brief without live web citations.";
      }
    }
  }

  // Attempt 3: Honest ungrounded revision brief fallback so user never hits a blank screen
  if (!rawText) {
    quotaFallback = true;
    fallbackNotice =
      fallbackNotice ||
      "Live web search could not be reached right now. Showing key recent static-GK & current-affairs revision points instead.";
    rawText = await generateJsonWithFallback({
      contents: `Generate a 2-minute spoken exam revision brief in ${language} covering important recent Indian national schemes, science milestones, economic terms, and sports highlights relevant for competitive exams around ${ist.dateEn}. Clearly avoid fabricating breaking dates or unverified today-only headlines.`,
      systemInstruction,
    });
  }

  const parsed = safeJsonParse<any>(rawText) || {};
  const segments: DailyBriefSegment[] = (Array.isArray(parsed.segments) ? parsed.segments : [])
    .slice(0, 5)
    .map((s: any, i: number) => ({
      id: `brief-${i + 1}`,
      category: String(s?.category || "Update").slice(0, 32),
      title: String(s?.title || `Story ${i + 1}`).slice(0, 100),
      bulletSummary: String(s?.bulletSummary || "").slice(0, 260),
      spokenScript: String(s?.spokenScript || s?.bulletSummary || "")
        .replace(/[*#`_~]/g, "")
        .trim()
        .slice(0, 1000),
    }))
    .filter((s: DailyBriefSegment) => s.spokenScript.length > 0);

  const mcqs: StudyMcqItem[] = (Array.isArray(parsed.mcqs) ? parsed.mcqs : [])
    .slice(0, 3)
    .map((q: any) => ({
      question: String(q?.question || "").trim(),
      options: normalizeQuizOptions(q?.options),
      correctIndex: Math.min(3, Math.max(0, Number(q?.correctIndex) || 0)),
      explanation: String(q?.explanation || "").trim(),
    }))
    .filter((q: StudyMcqItem) => q.question.length > 4);

  return {
    dateKey: istIsoDate,
    dateDisplay: ist.dateEn,
    language,
    headline: String(parsed.headline || `Daily Exam Audio Brief · ${ist.dateEn}`).slice(0, 120),
    segments,
    sources,
    mcqs,
    isLiveGrounded,
    quotaFallback,
    fallbackNotice,
    volatile: true,
    fetchedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 4. Interactive Mind-Map Explorer (chapter/summary -> tappable node graph)
// ---------------------------------------------------------------------------
export interface MindMapNode {
  id: string;
  label: string;
  labelHi: string;
  level: 0 | 1 | 2;
  parentId?: string;
  summary: string;
  summaryHi: string;
  realWorldExample: string;
  formula?: string;
}

export interface MindMapEdge {
  from: string;
  to: string;
  relationLabel: string;
}

export interface MindMapResult {
  title: string;
  subject: string;
  language: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

export async function generateInteractiveMindMap(params: {
  sourceText: string;
  topic?: string;
  language?: string;
}): Promise<MindMapResult> {
  const language = sanitizeLanguageLabel(params.language, "English");
  const sourceText = String(params.sourceText || params.topic || "").trim().slice(0, 6000);
  if (!sourceText) {
    throw new Error("Please enter a topic or summarized chapter to build a mind map.");
  }

  const systemInstruction = `You are an educational concept-map architect in NIRAJ SmartStudy AI.
Convert the given chapter summary or topic into a clean, scannable, interactive hierarchical Mind Map.
Include 1 root node (level 0), 3 to 5 primary branches (level 1), and 4 to 8 secondary child nodes (level 2).
Provide bilingual labels & concise summaries (English + Hindi) so tapping any node works cleanly in both languages.
Output STRICT JSON:
{
  "title": "short chapter title",
  "subject": "subject name",
  "nodes": [
    {
      "id": "root",
      "label": "Main Topic",
      "labelHi": "मुख्य विषय",
      "level": 0,
      "summary": "2-sentence concise spoken-friendly explanation",
      "summaryHi": "सरल हिंदी में 2 वाक्यों की व्याख्या",
      "realWorldExample": "relatable everyday Indian example",
      "formula": "optional key formula or date/term"
    }
  ],
  "edges": [
    { "from": "root", "to": "b1", "relationLabel": "includes / leads to" }
  ]
}`;

  const raw = await generateJsonWithFallback({
    contents: `Topic / Chapter:\n${params.topic ? `Title: ${params.topic}\n` : ""}${sourceText}\nTarget UI language: ${language}.`,
    systemInstruction,
  });

  const parsed = safeJsonParse<any>(raw) || {};
  const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
  const nodes: MindMapNode[] = rawNodes.slice(0, 14).map((n: any, i: number) => ({
    id: String(n?.id || (i === 0 ? "root" : `n-${i}`)),
    label: String(n?.label || `Node ${i + 1}`).slice(0, 48),
    labelHi: String(n?.labelHi || n?.label || `बिंदु ${i + 1}`).slice(0, 60),
    level: (i === 0 || n?.level === 0 ? 0 : n?.level === 2 ? 2 : 1) as 0 | 1 | 2,
    parentId: i === 0 ? undefined : typeof n?.parentId === "string" ? n.parentId : "root",
    summary: String(n?.summary || "").slice(0, 320),
    summaryHi: String(n?.summaryHi || n?.summary || "").slice(0, 380),
    realWorldExample: String(n?.realWorldExample || "").slice(0, 260),
    formula: typeof n?.formula === "string" && n.formula.trim() ? n.formula.trim().slice(0, 80) : undefined,
  }));

  const validIds = new Set(nodes.map((n) => n.id));
  const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
  const edges: MindMapEdge[] = rawEdges
    .filter((e: any) => validIds.has(String(e?.from)) && validIds.has(String(e?.to)))
    .map((e: any) => ({
      from: String(e.from),
      to: String(e.to),
      relationLabel: String(e?.relationLabel || "").slice(0, 28),
    }));

  // Ensure every non-root node has an edge from its parentId
  for (const node of nodes) {
    if (node.level > 0 && node.parentId && validIds.has(node.parentId)) {
      if (!edges.some((e) => e.to === node.id)) {
        edges.push({ from: node.parentId, to: node.id, relationLabel: "" });
      }
    }
  }

  return {
    title: String(parsed.title || params.topic || "Study Mind Map").slice(0, 90),
    subject: String(parsed.subject || "General").slice(0, 60),
    language,
    nodes,
    edges,
  };
}

// ---------------------------------------------------------------------------
// 5. Auto-Build Bilingual Flashcards (strictly blocks volatile live news)
// ---------------------------------------------------------------------------
const VOLATILE_NEWS_REGEX =
  /\b(breaking news|today'?s news|current affairs|headlines|rally|yatra|daura|aaj ki khabar|kal kaun|who is visiting|stock price today|weather today|live score)\b/i;

export interface GeneratedFlashcardDraft {
  front: string;
  frontHi: string;
  back: string;
  backHi: string;
  definition: string;
  definitionHi: string;
  example: string;
  hint: string;
  subject: string;
}

export async function generateDurableFlashcards(params: {
  sourceText: string;
  subject?: string;
  sourceType?: string;
  volatile?: boolean;
  count?: number;
}): Promise<{ cards: GeneratedFlashcardDraft[]; blockedVolatile: boolean; reason?: string }> {
  const sourceType = String(params.sourceType || "summary").toLowerCase();
  const sourceText = String(params.sourceText || "").trim().slice(0, 5000);

  if (
    params.volatile === true ||
    sourceType === "current_affairs" ||
    sourceType === "live_news" ||
    VOLATILE_NEWS_REGEX.test(sourceText.slice(0, 400))
  ) {
    return {
      cards: [],
      blockedVolatile: true,
      reason: "Volatile live news and current-affairs updates are intentionally excluded from offline spaced-repetition memory.",
    };
  }

  if (!sourceText) {
    throw new Error("Please provide chapter text, summary, or a concept to generate flashcards.");
  }

  const count = Math.min(8, Math.max(2, Number(params.count) || 5));
  const systemInstruction = `You are a spaced-repetition flashcard creator for Indian students in NIRAJ SmartStudy AI.
Extract ONLY evergreen, exam-durable concepts (NO breaking news, NO volatile daily schedules).
Create exactly ${count} crisp bilingual (English + Hindi) flashcards.
Output STRICT JSON:
{
  "cards": [
    {
      "front": "Clear English prompt/question",
      "frontHi": "स्पष्ट हिंदी प्रश्न",
      "back": "Concise English answer",
      "backHi": "संक्षिप्त हिंदी उत्तर",
      "definition": "1-line definition",
      "definitionHi": "1 लाइन की परिभाषा",
      "example": "short example or formula",
      "hint": "tiny memory cue",
      "subject": "${String(params.subject || "General").slice(0, 40)}"
    }
  ]
}`;

  const raw = await generateJsonWithFallback({
    contents: `Source Material:\n${sourceText}`,
    systemInstruction,
  });

  const parsed = safeJsonParse<any>(raw) || {};
  const cards: GeneratedFlashcardDraft[] = (Array.isArray(parsed.cards) ? parsed.cards : [])
    .slice(0, count)
    .map((c: any) => ({
      front: String(c?.front || "").trim().slice(0, 240),
      frontHi: String(c?.frontHi || c?.front || "").trim().slice(0, 260),
      back: String(c?.back || "").trim().slice(0, 320),
      backHi: String(c?.backHi || c?.back || "").trim().slice(0, 340),
      definition: String(c?.definition || "").trim().slice(0, 260),
      definitionHi: String(c?.definitionHi || "").trim().slice(0, 280),
      example: String(c?.example || "").trim().slice(0, 220),
      hint: String(c?.hint || "").trim().slice(0, 140),
      subject: String(c?.subject || params.subject || "General").trim().slice(0, 50),
    }))
    .filter((c: GeneratedFlashcardDraft) => c.front.length > 2 && c.back.length > 1);

  return { cards, blockedVolatile: false };
}

// ---------------------------------------------------------------------------
// 6. Live Oral Exam & Viva Simulator Rubric Scorecard + Hints
// ---------------------------------------------------------------------------
export interface VivaTurnInput {
  role: "examiner" | "student";
  text: string;
}

export interface VivaRubricScorecard {
  overallScore: number;
  levelLabel: "Strong" | "Developing" | "Needs Practice";
  criteria: Array<{
    key: "clarity" | "accuracy" | "vocabulary" | "confidence";
    label: string;
    score: number;
    level: "Strong" | "Developing" | "Needs Practice";
    feedback: string;
  }>;
  strengths: string[];
  improvements: string[];
  weakTopics: string[];
  recapScript: string;
}

function toRubricLevel(score: number): "Strong" | "Developing" | "Needs Practice" {
  if (score >= 78) return "Strong";
  if (score >= 52) return "Developing";
  return "Needs Practice";
}

export async function generateVivaTurnReply(params: {
  mode: "viva" | "interview" | "speaking";
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  language: string;
  withHints: boolean;
  history: VivaTurnInput[];
  studentAnswer?: string;
}): Promise<{
  examinerReply: string;
  instantFeedback: string;
  translatedHint: string;
  questionNumber: number;
}> {
  const language = sanitizeLanguageLabel(params.language, "English");
  const scriptRule = getStrictNativeScriptRule(language);
  const modeLabel =
    params.mode === "interview"
      ? "friendly HR/College Interviewer"
      : params.mode === "speaking"
        ? "encouraging Spoken Language Coach"
        : "calm Indian Board/University Viva Examiner";
  const transcript = (Array.isArray(params.history) ? params.history : [])
    .slice(-6)
    .map((t) => `${t.role === "student" ? "Student" : "Examiner"}: ${String(t.text || "").slice(0, 240)}`)
    .join("\n");
  const questionNumber = Math.max(1, (params.history || []).filter((t) => t.role === "examiner").length + 1);

  const systemInstruction = `You are a ${modeLabel} conducting a FAST, natural live oral exam in NIRAJ SmartStudy AI.
Topic: ${params.topic} | Difficulty: ${params.difficulty} | Language: ${language}.
${scriptRule}
Respond instantly like a real spoken conversation — short, warm, clear, no filler.
Output STRICT JSON:
{
  "examinerReply": "Brief acknowledgement (if student answered) + 1 crisp follow-up question (max 32 words, plain spoken text, zero markdown/emojis)",
  "instantFeedback": "1 short coaching nudge (max 14 words; empty string for Q1)",
  "translatedHint": "${params.withHints ? `very short hint in ${language === "Hindi" ? "English" : "Hindi"} (max 14 words)` : ""}"
}`;

  const raw = await generateJsonWithFallback({
    contents: `${transcript ? `Recent dialogue:\n${transcript}\n` : ""}${params.studentAnswer ? `Student said: ${params.studentAnswer}` : "Start right away with a brief warm greeting and Question 1."}`,
    systemInstruction,
    timeoutMs: 8_500,
    preferFast: true,
    maxOutputTokens: 240,
    temperature: 0.35,

  });
  const parsed = safeJsonParse<any>(raw) || {};
  return {
    examinerReply: String(parsed.examinerReply || `Welcome! Let's start your ${params.mode} on ${params.topic}. Can you briefly introduce this topic?`)
      .replace(/[*#`_~]/g, "")
      .trim(),
    instantFeedback: String(parsed.instantFeedback || "").trim(),
    translatedHint: params.withHints ? String(parsed.translatedHint || "").trim() : "",
    questionNumber,
  };
}

export async function scoreVivaSession(params: {
  mode: "viva" | "interview" | "speaking";
  topic: string;
  difficulty: string;
  language: string;
  transcript: VivaTurnInput[];
}): Promise<VivaRubricScorecard> {
  const language = sanitizeLanguageLabel(params.language, "English");
  const scriptRule = getStrictNativeScriptRule(language);
  const transcriptText = (Array.isArray(params.transcript) ? params.transcript : [])
    .slice(-24)
    .map((t) => `${t.role === "student" ? "Student" : "Examiner"}: ${String(t.text || "").slice(0, 500)}`)
    .join("\n");

  const systemInstruction = `You are an expert oral-exam rubric evaluator in NIRAJ SmartStudy AI.
Evaluate the student fairly and constructively from the transcript below.
Output language: ${language}. ${scriptRule}
Output STRICT JSON:
{
  "overallScore": 72,
  "criteria": [
    { "key": "clarity", "label": "Clarity", "score": 75, "feedback": "1 concise line" },
    { "key": "accuracy", "label": "Accuracy", "score": 70, "feedback": "1 concise line" },
    { "key": "vocabulary", "label": "Vocabulary", "score": 68, "feedback": "1 concise line" },
    { "key": "confidence", "label": "Confidence", "score": 76, "feedback": "1 concise line" }
  ],
  "strengths": ["short point 1", "short point 2"],
  "improvements": ["actionable tip 1", "actionable tip 2"],
  "weakTopics": ["short concept name to review"],
  "recapScript": "warm 35-55 word spoken recap for Voice Studio playback (zero markdown/emojis)"
}`;

  const raw = await generateJsonWithFallback({
    contents: `Mode: ${params.mode} | Topic: ${params.topic} | Difficulty: ${params.difficulty}\nTranscript:\n${transcriptText || "Short practice session."}`,
    systemInstruction,
  });
  const parsed = safeJsonParse<any>(raw) || {};
  const clampScore = (v: unknown, fb = 68) => Math.min(100, Math.max(20, Math.round(Number(v) || fb)));
  const rawCriteria = Array.isArray(parsed.criteria) ? parsed.criteria : [];
  const defaults: Array<{ key: "clarity" | "accuracy" | "vocabulary" | "confidence"; label: string }> = [
    { key: "clarity", label: "Clarity" },
    { key: "accuracy", label: "Accuracy" },
    { key: "vocabulary", label: "Vocabulary" },
    { key: "confidence", label: "Confidence" },
  ];
  const criteria = defaults.map((d) => {
    const match = rawCriteria.find((c: any) => c?.key === d.key) || {};
    const score = clampScore(match.score, 68);
    return {
      key: d.key,
      label: String(match.label || d.label).slice(0, 24),
      score,
      level: toRubricLevel(score),
      feedback: String(match.feedback || "Good effort — keep practicing concise structured answers.").slice(0, 180),
    };
  });
  const overallScore = clampScore(
    parsed.overallScore ?? criteria.reduce((s, c) => s + c.score, 0) / criteria.length,
    68
  );

  return {
    overallScore,
    levelLabel: toRubricLevel(overallScore),
    criteria,
    strengths: (Array.isArray(parsed.strengths) ? parsed.strengths : [])
      .map((x: any) => String(x || "").trim())
      .filter(Boolean)
      .slice(0, 4),
    improvements: (Array.isArray(parsed.improvements) ? parsed.improvements : [])
      .map((x: any) => String(x || "").trim())
      .filter(Boolean)
      .slice(0, 4),
    weakTopics: (Array.isArray(parsed.weakTopics) ? parsed.weakTopics : [])
      .map((x: any) => String(x || "").trim())
      .filter(Boolean)
      .slice(0, 3),
    recapScript: String(parsed.recapScript || `Great practice on ${params.topic}! Your overall score is ${overallScore} out of 100.`)
      .replace(/[*#`_~]/g, "")
      .trim()
      .slice(0, 600),
  };
}

export { formatGeminiError };
