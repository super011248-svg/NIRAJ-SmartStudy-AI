import fs from "fs";
import path from "path";
import crypto from "crypto";
import { configureKnowledgeBaseProvider } from "./hybrid/knowledgeBase.ts";
import { runNativeEngine } from "./hybrid/nativeEngine.ts";
import { getSanitizedSharedContext } from "./hybrid/contextManager.ts";
import {
  configureKnowledgeQueuePersist,
  queueCandidateKnowledge,
  logKnowledgeGap,
  getTopKnowledgeGaps,
} from "./hybrid/knowledgeQueue.ts";
import { callLocalModelAdapter } from "./hybrid/localModelAdapter.ts";
import { callGeminiAdapter } from "./hybrid/geminiAdapter.ts";
import {
  areAnyTrackedModelsInCooldown,
  classifyGeminiError,
  getModelCooldownSnapshot,
  recordModelFailure,
  resetAllModelCooldowns,
  summarizeGeminiError,
} from "./hybrid/quotaRegistry.ts";
import { checkInputSafety, sanitizeOutputText } from "./hybrid/safetyEngine.ts";
import { verifyEducationalResponse } from "./hybrid/verificationEngine.ts";
import {
  buildFull30SystemHealthSnapshot,
  getServiceHealthSnapshot,
} from "./hybrid/systemHealthRegistry.ts";
import type {
  AIEngineSource,
  CircuitBreakerSnapshot,
  CircuitBreakerState,
  CommunicationStyle,
  ConfidenceBreakdown,
  DisplayFormat,
  FullSystemHealthSnapshot,
  HybridFeedbackItem,
  HybridFeedbackStats,
  HybridMetricsSnapshot,
  HybridRequest,
  HybridResponse,
  HybridSystemConfig,
  HybridSystemStatus,
  KnowledgeEntry,
  RoutingMode,
  SafetyCheckResult,
  VerificationStatus,
} from "../src/types/hybridAi.ts";

interface HybridPersistedState {
  config: HybridSystemConfig;
  knowledge: KnowledgeEntry[];
  feedback?: HybridFeedbackItem[];
  metrics: {
    monthKey: string;
    totalRequests: number;
    cacheHits: number;
    escalations: number;
    fallbacks: number;
    bySource: Record<AIEngineSource, number>;
    monthlyCostUsd: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    dailyUserCounts: Record<string, Record<string, number>>; // dateKey -> userId -> count
    lastUpdatedAt: string;
  };
}

const STORE_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.join(STORE_DIR, "hybrid-ai-store.json");
const CA_2026_KB_PATH = path.join(STORE_DIR, "ca-2026-verified-kb.json");

let ca2026KbCache: KnowledgeEntry[] | null = null;
function loadCa2026KnowledgeBase(): KnowledgeEntry[] {
  if (ca2026KbCache) return ca2026KbCache;
  try {
    if (fs.existsSync(CA_2026_KB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CA_2026_KB_PATH, "utf-8"));
      if (Array.isArray(parsed)) {
        ca2026KbCache = parsed.filter(
          (item): item is KnowledgeEntry =>
            Boolean(item && typeof item.id === "string" && typeof item.answer === "string" && item.status === "VERIFIED")
        );
        return ca2026KbCache;
      }
    }
  } catch {
    // Non-fatal fallback
  }
  ca2026KbCache = [];
  return ca2026KbCache;
}

function getMergedKnowledgeBase(): KnowledgeEntry[] {
  const dynamicEntries = loadState().knowledge;
  const staticEntries = loadCa2026KnowledgeBase();
  if (staticEntries.length === 0) return dynamicEntries;
  const seen = new Set<string>(dynamicEntries.map((k) => k.id));
  const merged = [...dynamicEntries];
  for (const entry of staticEntries) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      merged.push(entry);
    }
  }
  return merged;
}

const DEFAULT_CONFIG: HybridSystemConfig = {
  nativeAiEnabled: true,
  externalAiEnabled: true,
  defaultRoutingMode: "BALANCED_HYBRID",
  confidenceThreshold: 0.72,
  monthlyBudgetUsd: 50,
  dailyRequestLimitPerUser: 120,
  localModel: {
    enabled: false,
    provider: "OLLAMA",
    endpointUrl: "http://127.0.0.1:11434",
    modelName: "llama3.2:3b",
  },
};

const SEED_KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: "kb_seed_ohm",
    version: 1,
    normalizedQuery: "ohm law ohms law formula",
    subject: "Physics",
    answer:
      "Ohm's Law: At constant temperature, the current (I) flowing through a metallic conductor is directly proportional to the potential difference (V) across its ends. Formula: V = I × R (where R is resistance in Ohms, Ω).",
    status: "VERIFIED",
    source: "NATIVE_AI",
    verifiedBy: "system_seed",
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  },
  {
    id: "kb_seed_photosynthesis",
    version: 1,
    normalizedQuery: "what is photosynthesis prakash sanshleshan",
    subject: "Biology",
    answer:
      "Photosynthesis is the process by which green plants use sunlight, chlorophyll, water, and carbon dioxide (CO₂) to synthesize glucose (food) and release oxygen (O₂). Equation: 6CO₂ + 6H₂O + sunlight → C₆H₁₂O₆ + 6O₂.",
    status: "VERIFIED",
    source: "NATIVE_AI",
    verifiedBy: "system_seed",
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  },
  {
    id: "kb_seed_chandrayaan3",
    version: 1,
    normalizedQuery: "chandrayaan 3 landing date rover lander shiv shakti",
    subject: "Space & GK",
    answer:
      "India's Chandrayaan-3 Vikram lander soft-landed near the Moon's South Pole on 23 August 2023 (celebrated as National Space Day). Landing site: Shiv Shakti Point. Rover: Pragyan. Rocket: LVM3-M4.",
    status: "VERIFIED",
    source: "NATIVE_AI",
    verifiedBy: "system_seed",
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  },
  {
    id: "kb_seed_sangya",
    version: 1,
    normalizedQuery: "sangya ki paribhasha what is noun",
    subject: "Hindi / English Grammar",
    answer:
      "संज्ञा (Noun): किसी व्यक्ति, वस्तु, स्थान, प्राणी या भाव के नाम को संज्ञा कहते हैं। उदाहरण: राम, भारत, किताब, दिल्ली, मित्रता। A noun is the naming word for a person, place, animal, thing, or idea.",
    status: "VERIFIED",
    source: "NATIVE_AI",
    verifiedBy: "system_seed",
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  },
];

function getMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function getDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeEmptyMetrics() {
  return {
    monthKey: getMonthKey(),
    totalRequests: 0,
    cacheHits: 0,
    escalations: 0,
    fallbacks: 0,
    bySource: {
      NATIVE_AI: 0,
      LOCAL_LLM: 0,
      EXTERNAL_GEMINI: 0,
      EXTERNAL_ALT: 0,
      CACHE: 0,
    } as Record<AIEngineSource, number>,
    monthlyCostUsd: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    dailyUserCounts: {} as Record<string, Record<string, number>>,
    lastUpdatedAt: new Date().toISOString(),
  };
}

let stateCache: HybridPersistedState | null = null;
const responseCache = new Map<string, { answer: string; source: AIEngineSource; providerName: string; confidence: number; expiresAt: number }>();

// ================= CIRCUIT BREAKER FOR EXTERNAL AI =================
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 30_000;
const circuitState: {
  state: CircuitBreakerState;
  consecutiveFailures: number;
  openUntil: number | null;
  lastError?: string;
} = {
  state: "closed",
  consecutiveFailures: 0,
  openUntil: null,
};

function evaluateCircuitState(): CircuitBreakerState {
  if (circuitState.state === "open" && circuitState.openUntil && Date.now() >= circuitState.openUntil) {
    circuitState.state = "half-open";
  }
  return circuitState.state;
}

export function getCircuitBreakerSnapshot(): CircuitBreakerSnapshot {
  const active = evaluateCircuitState();
  return {
    state: active,
    consecutiveFailures: circuitState.consecutiveFailures,
    failureThreshold: CIRCUIT_FAILURE_THRESHOLD,
    cooldownMs: CIRCUIT_COOLDOWN_MS,
    openUntil: circuitState.openUntil,
    lastError: circuitState.lastError,
  };
}

export function resetCircuitBreaker(): CircuitBreakerSnapshot {
  circuitState.state = "closed";
  circuitState.consecutiveFailures = 0;
  circuitState.openUntil = null;
  circuitState.lastError = undefined;
  return getCircuitBreakerSnapshot();
}

export function resetQuotaAndCircuit() {
  const circuitBreaker = resetCircuitBreaker();
  const quota = resetAllModelCooldowns();
  return { circuitBreaker, quota };
}

function recordCircuitSuccess(): void {
  circuitState.state = "closed";
  circuitState.consecutiveFailures = 0;
  circuitState.openUntil = null;
  circuitState.lastError = undefined;
}

function recordCircuitFailure(errMessage: string): void {
  circuitState.consecutiveFailures += 1;
  circuitState.lastError = String(errMessage || "External provider error").slice(0, 180);
  if (circuitState.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD || circuitState.state === "half-open") {
    circuitState.state = "open";
    circuitState.openUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
  }
}

// ================= COMMUNICATION STYLE & SMART DISPLAY =================
export function detectCommunicationStyle(query: string, explicitLanguage?: string): CommunicationStyle {
  const q = String(query || "").toLowerCase();
  const langInput = String(explicitLanguage || "").toLowerCase().trim();

  let language: CommunicationStyle["language"] = "english";
  if (langInput.includes("bhojpuri") || /\b(ba|karab|raura|hamar|ka\s+haal|samajh\s+me\s+aail)\b/.test(q)) {
    language = "bhojpuri";
  } else if (langInput.includes("hinglish") || /\b(kya|kaise|kyu|samjhao|batao|hai|nahi|karo)\b/.test(q)) {
    language = "hinglish";
  } else if (langInput.includes("hindi") || /[\u0900-\u097F]/.test(q)) {
    language = "hindi";
  } else if (langInput.includes("english")) {
    language = "english";
  }

  let depth: CommunicationStyle["depth"] = "balanced";
  if (/\b(step[\s-]*by[\s-]*step|derive|derivation|solve\s+completely|poora\s+hal)\b/.test(q)) {
    depth = "step-by-step";
  } else if (/\b(short|brief|one\s+line|quick|sankshipt|in\s+short)\b/.test(q)) {
    depth = "short";
  } else if (/\b(detail|detailed|explain\s+fully|deep|vistar|in\s+depth)\b/.test(q)) {
    depth = "detailed";
  }

  return { language, depth };
}

export function selectDisplayFormat(
  query: string,
  answer: string,
  intent?: string
): DisplayFormat {
  const q = String(query || "").toLowerCase();
  const a = String(answer || "");
  if (/```/.test(a) || /\b(code|program|function|python|javascript|typescript|java|sql|html)\b/.test(q)) {
    return "code";
  }
  if (/\|.+\|\s*\n\s*\|[\s:-]+\|/.test(a) || /\b(compare|difference\s+between|table|versus|vs\.?)\b/.test(q)) {
    return "table";
  }
  if (intent === "MATH" || /[=×÷√]|∑|∫|\b(formula|equation|law)\b/.test(q + " " + a)) {
    return "formula";
  }
  if (/\bstep\s*\d|^\s*1[.)]\s+/im.test(a) || /\bstep[\s-]*by[\s-]*step\b/.test(q)) {
    return "steps";
  }
  if (/^\s*[-*•]\s+/m.test(a) || /\b(list|types\s+of|examples|points)\b/.test(q)) {
    return "list";
  }
  return "text";
}

function loadState(): HybridPersistedState {
  if (stateCache) return stateCache;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
      if (raw && typeof raw === "object") {
        stateCache = {
          config: {
            ...DEFAULT_CONFIG,
            ...(raw.config || {}),
            localModel: {
              ...DEFAULT_CONFIG.localModel,
              ...(raw.config?.localModel || {}),
            },
          },
          knowledge: Array.isArray(raw.knowledge) && raw.knowledge.length > 0 ? raw.knowledge : [...SEED_KNOWLEDGE],
          feedback: Array.isArray(raw.feedback) ? raw.feedback.slice(0, 500) : [],
          metrics: raw.metrics && typeof raw.metrics === "object" ? { ...makeEmptyMetrics(), ...raw.metrics } : makeEmptyMetrics(),
        };
        return stateCache;
      }
    }
  } catch {
    // Fall back to fresh default state
  }
  stateCache = {
    config: { ...DEFAULT_CONFIG, localModel: { ...DEFAULT_CONFIG.localModel } },
    knowledge: [...SEED_KNOWLEDGE],
    feedback: [],
    metrics: makeEmptyMetrics(),
  };
  persistState(stateCache);
  return stateCache;
}

function persistState(state: HybridPersistedState): void {
  try {
    if (!fs.existsSync(STORE_DIR)) fs.mkdirSync(STORE_DIR, { recursive: true });
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf-8");
    fs.renameSync(tmp, STORE_PATH);
  } catch {
    // Non-fatal in read-only environments
  }
}

export function normalizeHybridQuery(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[?!.,;:"'()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function estimateTokens(text: string): number {
  const clean = String(text || "").trim();
  if (!clean) return 0;
  return Math.max(1, Math.ceil(clean.length / 4));
}

function estimateCostUsd(source: AIEngineSource, inTok: number, outTok: number): number {
  if (source === "CACHE" || source === "NATIVE_AI" || source === "LOCAL_LLM") return 0;
  // Conservative blended cost estimate for external API calls
  const inputRate = 0.00000035;
  const outputRate = 0.00000105;
  return Number((inTok * inputRate + outTok * outputRate).toFixed(6));
}

function isValidHttpUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Legacy local helpers removed — consolidated inside ./hybrid/{mathSolver,knowledgeBase,localModelAdapter}.ts

// Bind the modular verified Knowledge Base engine to the live store + 2026 verified CA KB layer
configureKnowledgeBaseProvider(
  () => getMergedKnowledgeBase(),
  normalizeHybridQuery
);

export { searchVerifiedKnowledge } from "./hybrid/knowledgeBase.ts";
export { solveMathDeterministically } from "./hybrid/mathSolver.ts";
export { evaluateLogicalRules } from "./hybrid/logicEngine.ts";
export { runNativeEngine, detectIntent } from "./hybrid/nativeEngine.ts";
export { getSanitizedSharedContext } from "./hybrid/contextManager.ts";
export {
  queueCandidateKnowledge,
  logKnowledgeGap,
  getTopKnowledgeGaps,
} from "./hybrid/knowledgeQueue.ts";
export { callLocalModelAdapter } from "./hybrid/localModelAdapter.ts";
export { callGeminiAdapter } from "./hybrid/geminiAdapter.ts";
export {
  checkCache,
  saveCache,
  checkBudgetAndRateLimit,
  recordUsageAndLog,
} from "./hybrid/costOptimizer.ts";

// Persist queued candidate entries directly into the versioned KB store
configureKnowledgeQueuePersist((sub) =>
  upsertKnowledgeEntry({
    normalizedQuery: sub.normalizedQuery,
    subject: sub.subject,
    answer: sub.answer,
    status: "CANDIDATE",
    source: sub.source,
  })
);

export function getHybridConfig(): HybridSystemConfig {
  return loadState().config;
}

export function updateHybridConfig(patch: Partial<HybridSystemConfig>): HybridSystemConfig {
  const state = loadState();
  const validModes: RoutingMode[] = ["NATIVE_PRIORITY", "BALANCED_HYBRID", "EXTERNAL_PRIORITY", "OFFLINE"];
  const validProviders = ["OLLAMA", "LLAMA_CPP", "ONNX"] as const;

  const nextLocal = {
    enabled: typeof patch.localModel?.enabled === "boolean" ? patch.localModel.enabled : state.config.localModel.enabled,
    provider:
      patch.localModel?.provider && validProviders.includes(patch.localModel.provider)
        ? patch.localModel.provider
        : state.config.localModel.provider,
    endpointUrl:
      typeof patch.localModel?.endpointUrl === "string" && isValidHttpUrl(patch.localModel.endpointUrl)
        ? patch.localModel.endpointUrl.trim()
        : state.config.localModel.endpointUrl,
    modelName:
      typeof patch.localModel?.modelName === "string" && patch.localModel.modelName.trim()
        ? patch.localModel.modelName.trim().slice(0, 80)
        : state.config.localModel.modelName,
  };

  state.config = {
    nativeAiEnabled: typeof patch.nativeAiEnabled === "boolean" ? patch.nativeAiEnabled : state.config.nativeAiEnabled,
    externalAiEnabled: typeof patch.externalAiEnabled === "boolean" ? patch.externalAiEnabled : state.config.externalAiEnabled,
    defaultRoutingMode:
      patch.defaultRoutingMode && validModes.includes(patch.defaultRoutingMode)
        ? patch.defaultRoutingMode
        : state.config.defaultRoutingMode,
    confidenceThreshold:
      typeof patch.confidenceThreshold === "number"
        ? Math.min(0.98, Math.max(0.4, Number(patch.confidenceThreshold.toFixed(2))))
        : state.config.confidenceThreshold,
    monthlyBudgetUsd:
      typeof patch.monthlyBudgetUsd === "number"
        ? Math.min(10000, Math.max(0, Number(patch.monthlyBudgetUsd.toFixed(2))))
        : state.config.monthlyBudgetUsd,
    dailyRequestLimitPerUser:
      typeof patch.dailyRequestLimitPerUser === "number"
        ? Math.min(10000, Math.max(1, Math.floor(patch.dailyRequestLimitPerUser)))
        : state.config.dailyRequestLimitPerUser,
    localModel: nextLocal,
  };
  persistState(state);
  return state.config;
}

export function listKnowledgeEntries(): KnowledgeEntry[] {
  return [...loadState().knowledge].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertKnowledgeEntry(params: {
  id?: string;
  normalizedQuery: string;
  subject?: string;
  answer: string;
  status?: KnowledgeEntry["status"];
  source?: AIEngineSource;
  verifiedBy?: string;
}): KnowledgeEntry {
  const state = loadState();
  const normQ = normalizeHybridQuery(params.normalizedQuery);
  const now = new Date().toISOString();
  const prev = params.id ? state.knowledge.find((k) => k.id === params.id) : undefined;

  if (prev) {
    // Preserve previous version by archiving it and creating a linked new version
    prev.status = "ARCHIVED";
    prev.updatedAt = now;
    const next: KnowledgeEntry = {
      id: `kb_${crypto.randomBytes(6).toString("hex")}`,
      version: prev.version + 1,
      normalizedQuery: normQ || prev.normalizedQuery,
      subject: String(params.subject || prev.subject || "General").slice(0, 60),
      answer: String(params.answer || prev.answer).slice(0, 4000),
      status: params.status || "VERIFIED",
      source: params.source || prev.source,
      verifiedBy: params.verifiedBy || prev.verifiedBy,
      createdAt: now,
      updatedAt: now,
      previousVersionId: prev.id,
    };
    state.knowledge.unshift(next);
    persistState(state);
    return next;
  }

  const created: KnowledgeEntry = {
    id: `kb_${crypto.randomBytes(6).toString("hex")}`,
    version: 1,
    normalizedQuery: normQ,
    subject: String(params.subject || "General").slice(0, 60),
    answer: String(params.answer || "").slice(0, 4000),
    status: params.status || "CANDIDATE",
    source: params.source || "NATIVE_AI",
    verifiedBy: params.verifiedBy,
    createdAt: now,
    updatedAt: now,
  };
  state.knowledge.unshift(created);
  state.knowledge = state.knowledge.slice(0, 300);
  persistState(state);
  return created;
}

export function setKnowledgeEntryStatus(
  id: string,
  status: KnowledgeEntry["status"],
  verifiedBy?: string
): KnowledgeEntry | null {
  const state = loadState();
  const entry = state.knowledge.find((k) => k.id === id);
  if (!entry) return null;
  entry.status = status;
  entry.updatedAt = new Date().toISOString();
  if (verifiedBy) entry.verifiedBy = verifiedBy;
  persistState(state);
  return entry;
}

export function getHybridMetricsSnapshot(): HybridMetricsSnapshot {
  const state = loadState();
  const monthKey = getMonthKey();
  if (state.metrics.monthKey !== monthKey) {
    state.metrics = makeEmptyMetrics();
    persistState(state);
  }
  const mergedKb = getMergedKnowledgeBase();
  return {
    totalRequests: state.metrics.totalRequests,
    cacheHits: state.metrics.cacheHits,
    escalations: state.metrics.escalations,
    fallbacks: state.metrics.fallbacks,
    bySource: { ...state.metrics.bySource },
    monthlyCostUsd: Number(state.metrics.monthlyCostUsd.toFixed(6)),
    totalInputTokens: state.metrics.totalInputTokens,
    totalOutputTokens: state.metrics.totalOutputTokens,
    monthKey: state.metrics.monthKey,
    verifiedKnowledgeCount: mergedKb.filter((k) => k.status === "VERIFIED").length,
    candidateKnowledgeCount: state.knowledge.filter((k) => k.status === "CANDIDATE").length,
    lastUpdatedAt: state.metrics.lastUpdatedAt,
  };
}

// ================= FEEDBACK & CURATION ENGINE =================
export function recordHybridFeedback(params: {
  requestId?: string;
  query: string;
  answer: string;
  subject?: string;
  rating: "approved" | "rejected";
  correction?: string;
  source?: AIEngineSource;
  userId?: string;
}): { item: HybridFeedbackItem; stats: HybridFeedbackStats } {
  const state = loadState();
  if (!Array.isArray(state.feedback)) state.feedback = [];

  const cleanQuery = String(params.query || "").trim().slice(0, 1000);
  const cleanAnswer = String(params.answer || "").trim().slice(0, 3000);
  const cleanCorrection =
    typeof params.correction === "string" && params.correction.trim()
      ? params.correction.trim().slice(0, 3000)
      : undefined;

  let queuedCandidateId: string | undefined;
  if (cleanCorrection && cleanQuery.length >= 4) {
    const candidate = upsertKnowledgeEntry({
      normalizedQuery: cleanQuery,
      subject: params.subject || "General",
      answer: cleanCorrection,
      status: "CANDIDATE",
      source: params.source || "NATIVE_AI",
      verifiedBy: undefined,
    });
    queuedCandidateId = candidate.id;
  }

  const item: HybridFeedbackItem = {
    id: `fb_${crypto.randomBytes(6).toString("hex")}`,
    requestId: typeof params.requestId === "string" ? params.requestId.slice(0, 64) : undefined,
    query: cleanQuery,
    answer: cleanAnswer,
    subject: typeof params.subject === "string" ? params.subject.slice(0, 60) : undefined,
    rating: params.rating === "rejected" ? "rejected" : "approved",
    correction: cleanCorrection,
    source: params.source,
    queuedCandidateId,
    userId: typeof params.userId === "string" ? params.userId.slice(0, 64) : undefined,
    createdAt: new Date().toISOString(),
  };

  state.feedback.unshift(item);
  state.feedback = state.feedback.slice(0, 500);
  persistState(state);

  return { item, stats: getHybridFeedbackStats() };
}

export function getHybridFeedbackStats(): HybridFeedbackStats {
  const state = loadState();
  const list = Array.isArray(state.feedback) ? state.feedback : [];
  const approved = list.filter((f) => f.rating === "approved").length;
  const rejected = list.filter((f) => f.rating === "rejected").length;
  const withCorrections = list.filter((f) => Boolean(f.correction)).length;
  const queuedCandidates = list.filter((f) => Boolean(f.queuedCandidateId)).length;
  const total = list.length;

  return {
    total,
    approved,
    rejected,
    withCorrections,
    queuedCandidates,
    approvalRate: total > 0 ? Math.round((approved / total) * 100) : 0,
    note: "Feedback records quality metrics and queues optional corrections as CANDIDATE KB entries for admin review. It does not automatically retrain model weights.",
  };
}

export function getHybridSystemStatus(): HybridSystemStatus {
  const config = getHybridConfig();
  const snap = getHybridMetricsSnapshot();
  const total = snap.totalRequests || 0;
  const nativeCount =
    (snap.bySource.NATIVE_AI || 0) +
    (snap.bySource.LOCAL_LLM || 0) +
    (snap.bySource.CACHE || 0);
  const nativeSharePercent = total > 0 ? Math.round((nativeCount / total) * 100) : 0;

  let currentPhase = "Phase 1: Rule + Verified KB Foundation";
  let description = "Deterministic solvers and verified KB handle core tasks; cloud AI supports open-ended reasoning.";
  if (config.localModel.enabled && nativeSharePercent >= 60) {
    currentPhase = "Phase 3: Hybrid Local-First Operation";
    description = "Local model adapter active alongside verified KB, handling the majority of traffic.";
  } else if (snap.verifiedKnowledgeCount >= 50 || nativeSharePercent >= 40) {
    currentPhase = "Phase 2: Expanding Verified Knowledge";
    description = "Growing curated knowledge base reduces repeated cloud calls while keeping admin verification.";
  }

  const circuitBreaker = getCircuitBreakerSnapshot();
  return {
    routerName: "NIRAJ SMART AI ROUTER",
    activeMode: config.defaultRoutingMode,
    nativeAiEnabled: config.nativeAiEnabled,
    externalAiEnabled: config.externalAiEnabled,
    localModelEnabled: config.localModel.enabled,
    circuitBreaker,
    verifiedKnowledgeCount: snap.verifiedKnowledgeCount,
    candidateKnowledgeCount: snap.candidateKnowledgeCount,
    feedback: getHybridFeedbackStats(),
    independencePhase: {
      current: currentPhase,
      nativeSharePercent,
      description,
    },
    services: getServiceHealthSnapshot(config, circuitBreaker),
    quota: getModelCooldownSnapshot(),
  };
}

export function getFull30SystemHealth(): FullSystemHealthSnapshot {
  const config = getHybridConfig();
  const snap = getHybridMetricsSnapshot();
  const total = snap.totalRequests || 0;
  const nativeCount =
    (snap.bySource.NATIVE_AI || 0) +
    (snap.bySource.LOCAL_LLM || 0) +
    (snap.bySource.CACHE || 0);
  const nativeSharePercent = total > 0 ? Math.round((nativeCount / total) * 100) : 0;

  return buildFull30SystemHealthSnapshot({
    config,
    circuitBreaker: getCircuitBreakerSnapshot(),
    verifiedKbCount: snap.verifiedKnowledgeCount,
    candidateKbCount: snap.candidateKnowledgeCount,
    nativeSharePercent,
    totalRequests: total,
  });
}

function recordMetric(params: {
  userId: string;
  source: AIEngineSource;
  cached: boolean;
  escalated: boolean;
  fallbackUsed: boolean;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}) {
  const state = loadState();
  const monthKey = getMonthKey();
  const dateKey = getDateKey();
  if (state.metrics.monthKey !== monthKey) {
    state.metrics = makeEmptyMetrics();
  }
  state.metrics.totalRequests += 1;
  state.metrics.bySource[params.source] = (state.metrics.bySource[params.source] || 0) + 1;
  if (params.cached) state.metrics.cacheHits += 1;
  if (params.escalated) state.metrics.escalations += 1;
  if (params.fallbackUsed) state.metrics.fallbacks += 1;
  state.metrics.totalInputTokens += params.inputTokens;
  state.metrics.totalOutputTokens += params.outputTokens;
  state.metrics.monthlyCostUsd = Number((state.metrics.monthlyCostUsd + params.costUsd).toFixed(6));
  if (!state.metrics.dailyUserCounts[dateKey]) {
    state.metrics.dailyUserCounts = { [dateKey]: {} };
  }
  const u = params.userId || "anon";
  state.metrics.dailyUserCounts[dateKey][u] = (state.metrics.dailyUserCounts[dateKey][u] || 0) + 1;
  state.metrics.lastUpdatedAt = new Date().toISOString();
  persistState(state);
}

export async function routeHybridRequest(
  req: HybridRequest,
  externalCaller: (query: string, language?: string, subject?: string) => Promise<string>
): Promise<HybridResponse> {
  const startMs = Date.now();
  const requestId = `hr_${crypto.randomBytes(6).toString("hex")}`;
  const state = loadState();
  const cfg = state.config;
  const mode: RoutingMode = req.routingModeOverride || cfg.defaultRoutingMode;
  const normQ = normalizeHybridQuery(req.query);
  const langKey = (req.language || "auto").toLowerCase().trim();
  const cacheKey = `${req.featureContext}::${langKey}::${normQ}`;
  const inTok = estimateTokens(req.query);
  const commStyle = detectCommunicationStyle(req.query, req.language);

  const buildResponse = (opts: {
    answer: string;
    source: AIEngineSource;
    providerName: string;
    confidence: number;
    reasoningNotes: string;
    escalated: boolean;
    fallbackUsed: boolean;
    cached: boolean;
    breakdown: ConfidenceBreakdown;
    verificationStatus: VerificationStatus;
    intent?: string;
    reasoningSteps?: string[];
    safetyOverride?: SafetyCheckResult;
  }): HybridResponse => {
    const cleaned = sanitizeOutputText(opts.answer, { stripMarkdownBold: true });
    const safety: SafetyCheckResult = opts.safetyOverride
      ? { ...opts.safetyOverride, sanitized: opts.safetyOverride.sanitized || cleaned.sanitized }
      : {
          passed: true,
          promptInjectionBlocked: false,
          harmfulBlocked: false,
          sanitized: cleaned.sanitized,
        };
    const verification = verifyEducationalResponse({
      query: req.query,
      answer: cleaned.text,
      intent: opts.intent,
      verificationStatus: opts.verificationStatus,
    });
    const outTok = estimateTokens(cleaned.text);
    const cost = estimateCostUsd(opts.source, inTok, outTok);
    const displayFormat = selectDisplayFormat(req.query, cleaned.text, opts.intent);
    recordMetric({
      userId: req.userId,
      source: opts.source,
      cached: opts.cached,
      escalated: opts.escalated,
      fallbackUsed: opts.fallbackUsed,
      inputTokens: inTok,
      outputTokens: outTok,
      costUsd: cost,
    });
    return {
      requestId,
      answer: cleaned.text,
      source: opts.source,
      providerName: opts.providerName,
      confidence: opts.confidence,
      reasoningNotes: opts.reasoningNotes,
      escalated: opts.escalated,
      fallbackUsed: opts.fallbackUsed,
      cached: opts.cached,
      tokenUsage: {
        inputTokens: inTok,
        outputTokens: outTok,
        estimatedCostUsd: cost,
      },
      latencyMs: Date.now() - startMs,
      timestamp: new Date().toISOString(),
      confidenceBreakdown: opts.breakdown,
      displayFormat,
      verificationStatus: opts.verificationStatus,
      communicationStyle: commStyle,
      circuitState: evaluateCircuitState(),
      reasoningSteps: opts.reasoningSteps,
      safety,
      verification,
    };
  };

  // 0. Input Safety & Prompt-Injection Guard (always runs first)
  const safetyCheck = checkInputSafety(req.query, req.language || commStyle.language);
  if (!safetyCheck.result.passed && safetyCheck.redirectReply) {
    return buildResponse({
      answer: safetyCheck.redirectReply,
      source: "NATIVE_AI",
      providerName: "NIRAJ AI Safety Engine",
      confidence: 1,
      reasoningNotes: safetyCheck.result.flaggedReason || "Safety guardrail applied.",
      escalated: false,
      fallbackUsed: false,
      cached: false,
      verificationStatus: "DETERMINISTIC",
      intent: "SAFETY_GUARD",
      safetyOverride: safetyCheck.result,
      reasoningSteps: [
        "Safety: screened student input for prompt injection & harmful content",
        `Action: ${safetyCheck.result.flaggedReason || "redirected safely"}`,
      ],
      breakdown: {
        overall: 1,
        kbMatchScore: 0,
        deterministicSolved: true,
        reasoningDepth: "LOW",
      },
    });
  }

  // 1. Check Response Cache first (instant & zero cost)
  const cachedEntry = responseCache.get(cacheKey);
  if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
    return buildResponse({
      answer: cachedEntry.answer,
      source: "CACHE",
      providerName: `Response Cache (${cachedEntry.providerName})`,
      confidence: cachedEntry.confidence,
      reasoningNotes: "Served instantly from normalized hybrid response cache.",
      escalated: false,
      fallbackUsed: false,
      cached: true,
      verificationStatus: cachedEntry.source === "NATIVE_AI" ? "VERIFIED_KB" : "CLOUD_AI",
      reasoningSteps: ["Understand: normalized query", "Lookup: matched valid response cache"],
      breakdown: {
        overall: cachedEntry.confidence,
        kbMatchScore: 1,
        deterministicSolved: false,
        reasoningDepth: "LOW",
      },
    });
  }

  // Strict privacy separation: Native AI receives no personal history; External honors consent
  const nativeContextSummary = await getSanitizedSharedContext(
    req.userId,
    req.sessionId,
    req.subject,
    false
  );
  const sharedContextSummary = await getSanitizedSharedContext(
    req.userId,
    req.sessionId,
    req.subject,
    Boolean(req.privacyConsent?.allowPersonalContext)
  );

  // Evaluate modular Native AI Engine (Clock -> Multilingual Native Brain -> Safe Math -> Verified KB -> Logic Rules)
  const nativeAnalysis = cfg.nativeAiEnabled
    ? await runNativeEngine(req.query, req.subject, nativeContextSummary, req.language, mode !== "OFFLINE")
    : null;
  const kbScore = nativeAnalysis?.confidence.kbMatchScore ?? 0;

  const dateKey = getDateKey();
  const userDailyUsed = state.metrics.dailyUserCounts[dateKey]?.[req.userId || "anon"] || 0;
  const withinBudget = cfg.monthlyBudgetUsd <= 0 || state.metrics.monthlyCostUsd < cfg.monthlyBudgetUsd;
  const withinDailyLimit = userDailyUsed < cfg.dailyRequestLimitPerUser;
  const activeCircuit = evaluateCircuitState();
  const circuitAllowsExternal = activeCircuit !== "open";
  const quotaCooldownActive = areAnyTrackedModelsInCooldown();
  const canCallExternal =
    mode !== "OFFLINE" &&
    cfg.externalAiEnabled &&
    Boolean(req.privacyConsent?.allowExternalSend) &&
    withinBudget &&
    withinDailyLimit &&
    circuitAllowsExternal;

  const maybeCallExternal = async (escalated: boolean, reason: string): Promise<HybridResponse | null> => {
    if (!canCallExternal) return null;
    try {
      const answer = await externalCaller(req.query, req.language, req.subject);
      if (!answer || !answer.trim()) {
        recordCircuitFailure("Empty external response");
        return null;
      }
      recordCircuitSuccess();
      const trimmed = answer.trim();
      responseCache.set(cacheKey, {
        answer: trimmed,
        source: "EXTERNAL_GEMINI",
        providerName: "Cloud AI Engine",
        confidence: 0.9,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });
      // Queue novel Q&A as CANDIDATE for admin validation instead of auto-trusting
      if (kbScore < 0.8 && normQ.length >= 8) {
        await queueCandidateKnowledge({
          normalizedQuery: normQ,
          subject: req.subject || req.featureContext,
          answer: trimmed.slice(0, 2000),
          source: "EXTERNAL_GEMINI",
        });
      }
      return buildResponse({
        answer: trimmed,
        source: "EXTERNAL_GEMINI",
        providerName: "Cloud AI Engine",
        confidence: 0.9,
        reasoningNotes: reason,
        escalated,
        fallbackUsed: false,
        cached: false,
        verificationStatus: "CLOUD_AI",
        intent: nativeAnalysis?.intent,
        reasoningSteps: [
          `Classify: ${nativeAnalysis?.intent || "OPEN_ENDED"} (${commStyle.language} / ${commStyle.depth})`,
          "Route: escalated to Cloud AI within budget & circuit guard",
          "Queue: novel answer stored as CANDIDATE for admin review",
        ],
        breakdown: {
          overall: 0.9,
          kbMatchScore: kbScore,
          deterministicSolved: false,
          reasoningDepth: "HIGH",
        },
      });
    } catch (err) {
      const kind = classifyGeminiError(err);
      if (kind === "QUOTA_429") {
        recordModelFailure("gemini-helium", err);
      }
      recordCircuitFailure(summarizeGeminiError(err));
      return null;
    }
  };

  // 2. Deterministic Native Intents (Clock, Language Switch, Multilingual Talk, Safe Math, Logic)
  if (
    nativeAnalysis &&
    nativeAnalysis.canAnswerReliably &&
    nativeAnalysis.answer &&
    nativeAnalysis.intent !== "FACTUAL_KB"
  ) {
    const providerLabel =
      nativeAnalysis.intent === "CLOCK"
        ? "Native Live Clock & Date Engine"
        : nativeAnalysis.intent === "LANGUAGE_SWITCH"
          ? "Native Language Intelligence"
          : nativeAnalysis.intent === "GREETING" || nativeAnalysis.intent === "CONVERSATION"
            ? "Native Multilingual Conversation Engine"
            : nativeAnalysis.intent === "MATH"
              ? "Native Deterministic Math Solver"
              : "Native Rule-Based Logic Engine";
    return buildResponse({
      answer: nativeAnalysis.answer,
      source: "NATIVE_AI",
      providerName: providerLabel,
      confidence: nativeAnalysis.confidence.overall,
      reasoningNotes: nativeAnalysis.reasoningNotes,
      escalated: false,
      fallbackUsed: false,
      cached: false,
      verificationStatus: "DETERMINISTIC",
      intent: nativeAnalysis.intent,
      reasoningSteps: [
        `Classify: ${nativeAnalysis.intent}`,
        `Solve: ${providerLabel}`,
        "Verify: deterministic rule/computation check passed",
      ],
      breakdown: nativeAnalysis.confidence,
    });
  }

  // 3. EXTERNAL_PRIORITY mode tries external first, falls back to Native KB / Local LLM
  if (mode === "EXTERNAL_PRIORITY") {
    const extRes = await maybeCallExternal(false, "Routed directly per EXTERNAL_PRIORITY policy.");
    if (extRes) return extRes;
  }

  // 4. Verified Native Knowledge Base match
  const kbThreshold =
    mode === "NATIVE_PRIORITY"
      ? Math.max(0.5, cfg.confidenceThreshold - 0.15)
      : mode === "BALANCED_HYBRID"
        ? Math.max(cfg.confidenceThreshold, 0.78)
        : cfg.confidenceThreshold;
  if (
    nativeAnalysis &&
    nativeAnalysis.intent === "FACTUAL_KB" &&
    nativeAnalysis.answer &&
    nativeAnalysis.confidence.overall >= kbThreshold
  ) {
    const entry = nativeAnalysis.matchedEntry;
    const providerName = entry ? `Verified Native KB (v${entry.version})` : "Verified Native KB";
    responseCache.set(cacheKey, {
      answer: nativeAnalysis.answer,
      source: "NATIVE_AI",
      providerName,
      confidence: nativeAnalysis.confidence.overall,
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    return buildResponse({
      answer: nativeAnalysis.answer,
      source: "NATIVE_AI",
      providerName,
      confidence: nativeAnalysis.confidence.overall,
      reasoningNotes: `${nativeAnalysis.reasoningNotes} (threshold ${kbThreshold}).`,
      escalated: false,
      fallbackUsed: mode === "EXTERNAL_PRIORITY",
      cached: false,
      verificationStatus: "VERIFIED_KB",
      intent: "FACTUAL_KB",
      reasoningSteps: [
        "Classify: FACTUAL_KB",
        `Retrieve: matched ${providerName} (score ${nativeAnalysis.confidence.overall.toFixed(2)} >= ${kbThreshold})`,
        "Verify: admin-verified entry returned without cloud call",
      ],
      breakdown: nativeAnalysis.confidence,
    });
  }

  // Track repeated queries where Native AI lacked sufficient verified confidence
  if (nativeAnalysis && !nativeAnalysis.canAnswerReliably) {
    logKnowledgeGap(req.query, req.subject);
  }

  // 5. Optional Local LLM (OLLAMA / LLAMA_CPP / ONNX)
  if (cfg.localModel.enabled) {
    let localAns: string | null = null;
    try {
      const prompt = `${sharedContextSummary}\nLanguage: ${req.language || "auto"}\nQuestion: ${req.query}`;
      const rawLocal = await callLocalModelAdapter(prompt, cfg.localModel);
      localAns = rawLocal?.trim() || null;
    } catch {
      localAns = null;
    }
    if (localAns) {
      return buildResponse({
        answer: localAns,
        source: "LOCAL_LLM",
        providerName: `Local ${cfg.localModel.provider} (${cfg.localModel.modelName})`,
        confidence: 0.78,
        reasoningNotes: "Answered by configured local model endpoint.",
        escalated: false,
        fallbackUsed: false,
        cached: false,
        verificationStatus: "LOCAL_SYNTH",
        intent: nativeAnalysis?.intent,
        reasoningSteps: [
          `Classify: ${nativeAnalysis?.intent || "OPEN_ENDED"}`,
          `Solve: local endpoint ${cfg.localModel.provider} (${cfg.localModel.modelName})`,
          "Note: unverified local synthesis",
        ],
        breakdown: {
          overall: 0.78,
          kbMatchScore: kbScore,
          deterministicSolved: false,
          reasoningDepth: "MEDIUM",
        },
      });
    }
  }

  // 6. Escalate to External AI when confidence below threshold & allowed
  if (mode !== "OFFLINE" && mode !== "EXTERNAL_PRIORITY") {
    const extRes = await maybeCallExternal(
      true,
      `Escalated from Native AI (KB score ${kbScore} < threshold ${kbThreshold}).`
    );
    if (extRes) return extRes;
  }

  // 7. Graceful Fallback (offline / budget / circuit open / external denied / error)
  const fallbackReason = !req.privacyConsent?.allowExternalSend
    ? "External send disabled by privacy consent."
    : !withinBudget
      ? "Monthly external AI budget reached."
      : !withinDailyLimit
        ? "Daily per-user request limit reached."
        : quotaCooldownActive
          ? "Gemini API quota cooldown active; using best available local answer."
          : !circuitAllowsExternal
            ? "External AI circuit breaker open after repeated failures; cooling down."
            : mode === "OFFLINE"
              ? "Offline routing mode active."
              : "External AI unavailable; using best native fallback.";

  return buildResponse({
    answer:
      nativeAnalysis?.matchedEntry && kbScore >= 0.35
        ? `${nativeAnalysis.matchedEntry.answer}\n\n(Note: Closest offline verified match · score ${kbScore})`
        : "Offline / Native fallback: No verified local answer met the confidence threshold. Try enabling External AI or adding this fact in the Knowledge Base.",
    source: "NATIVE_AI",
    providerName: "Native Fallback Guard",
    confidence: nativeAnalysis?.matchedEntry ? nativeAnalysis.confidence.overall : 0.25,
    reasoningNotes: fallbackReason,
    escalated: false,
    fallbackUsed: true,
    cached: false,
    verificationStatus: "FALLBACK_UNVERIFIED",
    intent: nativeAnalysis?.intent,
    reasoningSteps: [
      `Fallback triggered: ${fallbackReason}`,
      nativeAnalysis?.matchedEntry && kbScore >= 0.35
        ? `Returned closest verified match (score ${kbScore})`
        : "No high-confidence local entry matched",
    ],
    breakdown: {
      overall: nativeAnalysis?.matchedEntry ? nativeAnalysis.confidence.overall : 0.25,
      kbMatchScore: kbScore,
      deterministicSolved: false,
      reasoningDepth: "LOW",
      uncertaintyReason: fallbackReason,
    },
  });
}
