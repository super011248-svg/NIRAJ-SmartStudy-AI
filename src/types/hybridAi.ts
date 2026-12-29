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
