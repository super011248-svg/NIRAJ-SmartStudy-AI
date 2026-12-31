export type RoutingMode =
  | 'NATIVE_PRIORITY'
  | 'BALANCED_HYBRID'
  | 'EXTERNAL_PRIORITY'
  | 'OFFLINE';

export type AIEngineSource =
  | 'NATIVE_AI'
  | 'LOCAL_LLM'
  | 'EXTERNAL_GEMINI'
  | 'EXTERNAL_ALT'
  | 'CACHE';

export type DisplayFormat = 'text' | 'steps' | 'table' | 'code' | 'formula' | 'list';

export type VerificationStatus =
  | 'DETERMINISTIC'
  | 'VERIFIED_KB'
  | 'CLOUD_AI'
  | 'LOCAL_SYNTH'
  | 'FALLBACK_UNVERIFIED';

export type CircuitBreakerState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerSnapshot {
  state: CircuitBreakerState;
  consecutiveFailures: number;
  failureThreshold: number;
  cooldownMs: number;
  openUntil: number | null;
  lastError?: string;
}

export interface CommunicationStyle {
  language: 'hindi' | 'english' | 'hinglish' | 'bhojpuri';
  depth: 'short' | 'detailed' | 'step-by-step' | 'balanced';
}

export interface HybridRequest {
  sessionId: string;
  userId: string;
  query: string;
  subject?: string;
  featureContext: 'STUDY_ASSISTANT' | 'SCAN_SOLVE' | 'VOICE' | 'QUIZ' | 'NOTES' | 'TRANSLATION';
  language?: string;
  routingModeOverride?: RoutingMode;
  privacyConsent: {
    allowPersonalContext: boolean;
    allowExternalSend: boolean;
  };
}

export interface ConfidenceBreakdown {
  overall: number; // 0.0 to 1.0
  kbMatchScore: number;
  deterministicSolved: boolean;
  reasoningDepth: 'LOW' | 'MEDIUM' | 'HIGH';
  uncertaintyReason?: string;
}

export interface SafetyCheckResult {
  passed: boolean;
  promptInjectionBlocked: boolean;
  harmfulBlocked: boolean;
  flaggedReason?: string;
  sanitized: boolean;
}

export interface VerificationCheckResult {
  mathVerified?: boolean;
  unitsChecked: boolean;
  sourceGrounded: boolean;
  uncertaintyNote?: string;
  checksRun: string[];
}

export interface ModelQuotaEntry {
  model: string;
  status: 'available' | 'cooldown' | 'unavailable';
  cooldownUntil: number | null;
  retryAfterSec: number;
  lastStatusCode?: number;
  lastErrorSummary?: string;
  consecutiveFailures: number;
  lastUpdatedAt: string;
}

export interface ServiceHealthSnapshot {
  backend: 'operational' | 'degraded';
  geminiApi: 'operational' | 'cooldown' | 'unconfigured' | 'degraded';
  geminiConfigured: boolean;
  firebaseConfigPresent: boolean;
  dataStorageWritable: boolean;
  localModelEnabled: boolean;
  checkedAt: string;
}

export type SystemCategory =
  | 'core_ai'
  | 'offline_knowledge'
  | 'learning_features'
  | 'storage_sync'
  | 'stability_admin';

export type SystemOperationalStatus =
  | 'operational'
  | 'offline_ready'
  | 'cooldown'
  | 'degraded'
  | 'requires_internet';

export interface SystemHealthEntry {
  number: number;
  id: string;
  name: string;
  category: SystemCategory;
  status: SystemOperationalStatus;
  offlineCapable: boolean;
  liveDetail: string;
  linkedCapability: string;
}

export interface FullSystemHealthSnapshot {
  routerName: string;
  generatedAt: string;
  summary: {
    total: number;
    operational: number;
    offlineReady: number;
    cooldownOrDegraded: number;
    requiresInternet: number;
  };
  services: ServiceHealthSnapshot;
  quota: ModelQuotaEntry[];
  circuitBreaker: CircuitBreakerSnapshot;
  nativeSharePercent: number;
  systems: SystemHealthEntry[];
}

export interface HybridResponse {
  requestId: string;
  answer: string;
  source: AIEngineSource;
  providerName: string;
  confidence: number;
  reasoningNotes: string;
  escalated: boolean;
  fallbackUsed: boolean;
  cached: boolean;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  };
  latencyMs: number;
  timestamp: string;
  confidenceBreakdown?: ConfidenceBreakdown;
  displayFormat?: DisplayFormat;
  verificationStatus?: VerificationStatus;
  communicationStyle?: CommunicationStyle;
  circuitState?: CircuitBreakerState;
  reasoningSteps?: string[];
  safety?: SafetyCheckResult;
  verification?: VerificationCheckResult;
}

export interface KnowledgeEntry {
  id: string;
  version: number;
  normalizedQuery: string;
  subject: string;
  answer: string;
  status: 'CANDIDATE' | 'VERIFIED' | 'REJECTED' | 'ARCHIVED';
  source: AIEngineSource;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
  previousVersionId?: string;
}

export interface HybridSystemConfig {
  nativeAiEnabled: boolean;
  externalAiEnabled: boolean;
  defaultRoutingMode: RoutingMode;
  confidenceThreshold: number; // Default 0.72
  monthlyBudgetUsd: number;
  dailyRequestLimitPerUser: number;
  localModel: {
    enabled: boolean;
    provider: 'OLLAMA' | 'LLAMA_CPP' | 'ONNX';
    endpointUrl: string;
    modelName: string;
  };
}

export interface HybridMetricsSnapshot {
  totalRequests: number;
  cacheHits: number;
  escalations: number;
  fallbacks: number;
  bySource: Record<AIEngineSource, number>;
  monthlyCostUsd: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  monthKey: string;
  verifiedKnowledgeCount: number;
  candidateKnowledgeCount: number;
  lastUpdatedAt: string;
}

export interface HybridFeedbackItem {
  id: string;
  requestId?: string;
  query: string;
  answer: string;
  subject?: string;
  rating: 'approved' | 'rejected';
  correction?: string;
  source?: AIEngineSource;
  queuedCandidateId?: string;
  userId?: string;
  createdAt: string;
}

export interface HybridFeedbackStats {
  total: number;
  approved: number;
  rejected: number;
  withCorrections: number;
  queuedCandidates: number;
  approvalRate: number;
  note: string;
}

export interface HybridSystemStatus {
  routerName: string;
  activeMode: RoutingMode;
  nativeAiEnabled: boolean;
  externalAiEnabled: boolean;
  localModelEnabled: boolean;
  circuitBreaker: CircuitBreakerSnapshot;
  verifiedKnowledgeCount: number;
  candidateKnowledgeCount: number;
  feedback: HybridFeedbackStats;
  independencePhase: {
    current: string;
    nativeSharePercent: number;
    description: string;
  };
  services?: ServiceHealthSnapshot;
  quota?: ModelQuotaEntry[];
}
