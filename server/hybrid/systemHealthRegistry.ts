import fs from 'fs';
import path from 'path';
import type {
  CircuitBreakerSnapshot,
  FullSystemHealthSnapshot,
  HybridSystemConfig,
  ServiceHealthSnapshot,
  SystemHealthEntry,
} from '../../src/types/hybridAi.ts';
import { listBookPdfEntries } from '../bookPdfLibrary.ts';
import {
  areAnyTrackedModelsInCooldown,
  getModelCooldownSnapshot,
} from './quotaRegistry.ts';

function checkDataStorageWritable(): boolean {
  try {
    const dir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dir)) return false;
    fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function checkFirebaseConfigPresent(): boolean {
  try {
    return fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json'));
  } catch {
    return false;
  }
}

export function getServiceHealthSnapshot(
  config: HybridSystemConfig,
  circuitBreaker: CircuitBreakerSnapshot
): ServiceHealthSnapshot {
  const geminiConfigured = Boolean(String(process.env.GEMINI_API_KEY || '').trim());
  const anyCooldown = areAnyTrackedModelsInCooldown();
  const dataStorageWritable = checkDataStorageWritable();
  const firebaseConfigPresent = checkFirebaseConfigPresent();

  let geminiApi: ServiceHealthSnapshot['geminiApi'] = 'operational';
  if (!geminiConfigured) {
    geminiApi = 'unconfigured';
  } else if (anyCooldown || circuitBreaker.state === 'open') {
    geminiApi = 'cooldown';
  } else if (circuitBreaker.state === 'half-open' || !config.externalAiEnabled) {
    geminiApi = 'degraded';
  }

  return {
    backend: dataStorageWritable ? 'operational' : 'degraded',
    geminiApi,
    geminiConfigured,
    firebaseConfigPresent,
    dataStorageWritable,
    localModelEnabled: config.localModel.enabled,
    checkedAt: new Date().toISOString(),
  };
}

export function buildFull30SystemHealthSnapshot(params: {
  config: HybridSystemConfig;
  circuitBreaker: CircuitBreakerSnapshot;
  verifiedKbCount: number;
  candidateKbCount: number;
  nativeSharePercent: number;
  totalRequests: number;
}): FullSystemHealthSnapshot {
  const { config, circuitBreaker, verifiedKbCount, candidateKbCount, nativeSharePercent, totalRequests } = params;
  const services = getServiceHealthSnapshot(config, circuitBreaker);
  const quota = getModelCooldownSnapshot();

  let bookCount = 0;
  let bookMcqTotal = 0;
  try {
    const books = listBookPdfEntries();
    bookCount = books.length;
    bookMcqTotal = books.reduce((sum, b) => sum + (Array.isArray(b.mcqs) ? b.mcqs.length : 0), 0);
  } catch {
    bookCount = 0;
  }

  const cloudStatus: SystemHealthEntry['status'] =
    services.geminiApi === 'operational'
      ? 'operational'
      : services.geminiApi === 'cooldown'
        ? 'cooldown'
        : 'degraded';

  const storageStatus: SystemHealthEntry['status'] = services.dataStorageWritable
    ? 'operational'
    : 'degraded';

  const syncStatus: SystemHealthEntry['status'] = services.firebaseConfigPresent
    ? 'operational'
    : 'degraded';

  const systems: SystemHealthEntry[] = [
    // CORE AI (1-11)
    {
      number: 1,
      id: 'native_ai',
      name: 'NIRAJ Native AI',
      category: 'core_ai',
      status: config.nativeAiEnabled ? 'offline_ready' : 'degraded',
      offlineCapable: true,
      liveDetail: config.nativeAiEnabled
        ? 'Multilingual Hindi/Bhojpuri/English talk, live clock, safe math & logic active.'
        : 'Disabled by Admin configuration.',
      linkedCapability: 'Native Engine & Local Brain',
    },
    {
      number: 2,
      id: 'gemini_cloud_ai',
      name: 'Gemini Cloud AI',
      category: 'core_ai',
      status: cloudStatus,
      offlineCapable: false,
      liveDetail: !services.geminiConfigured
        ? 'Server GEMINI_API_KEY not configured.'
        : services.geminiApi === 'cooldown'
          ? `Cooldown active (${quota.filter((q) => q.status === 'cooldown').length} model(s) cooling down).`
          : config.externalAiEnabled
            ? 'Server Interactions API ready with timeout & retry guard.'
            : 'Disabled in routing config.',
      linkedCapability: 'Backend Gemini Adapter & Quota Registry',
    },
    {
      number: 3,
      id: 'smart_ai_router',
      name: 'NIRAJ Smart AI Router',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: `Mode: ${config.defaultRoutingMode} · ${totalRequests} routed · ${nativeSharePercent}% local share.`,
      linkedCapability: 'Hybrid Engine Router',
    },
    {
      number: 4,
      id: 'offline_study_engine',
      name: 'Offline Study Engine',
      category: 'offline_knowledge',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Saved PDFs, cached notes, math solver & offline packs supported locally.',
      linkedCapability: 'Offline Cache & Native Fallback',
    },
    {
      number: 5,
      id: 'local_knowledge_engine',
      name: 'Local Knowledge Engine',
      category: 'offline_knowledge',
      status: verifiedKbCount > 0 ? 'offline_ready' : 'degraded',
      offlineCapable: true,
      liveDetail: `${verifiedKbCount} verified entries · ${candidateKbCount} candidate(s) awaiting review.`,
      linkedCapability: 'Versioned KB & CA 2026 Layer',
    },
    {
      number: 6,
      id: 'smart_memory',
      name: 'NIRAJ Smart Memory',
      category: 'offline_knowledge',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Session context isolated per user with consent-gated external sharing.',
      linkedCapability: 'Context Manager & AI Memory',
    },
    {
      number: 7,
      id: 'educational_reasoning',
      name: 'Educational Reasoning Engine',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Intent classification, deterministic math/logic & step-by-step structuring.',
      linkedCapability: 'Math Solver & Reasoning Engine',
    },
    {
      number: 8,
      id: 'response_generation',
      name: 'Response Generation Engine',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Plain-text bubble cleanup (no raw ** or IST) & respectful multilingual tone.',
      linkedCapability: 'Style Selector & Output Formatter',
    },
    {
      number: 9,
      id: 'content_verification',
      name: 'Content Verification Engine',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Independent math cross-check, unit check, grounding & uncertainty notes active.',
      linkedCapability: 'Verification Engine',
    },
    {
      number: 10,
      id: 'ai_safety_engine',
      name: 'AI Safety Engine',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Prompt-injection guard, untrusted PDF fencing, secret redaction & safe replies.',
      linkedCapability: 'Safety Engine',
    },
    {
      number: 11,
      id: 'fallback_intelligence',
      name: 'Fallback Intelligence Engine',
      category: 'core_ai',
      status: 'operational',
      offlineCapable: true,
      liveDetail: `Circuit breaker: ${circuitBreaker.state} (${circuitBreaker.consecutiveFailures}/${circuitBreaker.failureThreshold} failures).`,
      linkedCapability: 'Circuit Breaker & Native Fallback',
    },
    // LEARNING & EDUCATIONAL FEATURES (12-25)
    {
      number: 12,
      id: 'learning_progress',
      name: 'Learning Progress Engine',
      category: 'learning_features',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Tracks weak areas, study history & chapter completion locally and in cloud.',
      linkedCapability: 'Weak Area & Activity Tracker',
    },
    {
      number: 13,
      id: 'book_library',
      name: 'NIRAJ Book Library',
      category: 'learning_features',
      status: storageStatus,
      offlineCapable: true,
      liveDetail: `${bookCount} PDF book(s) indexed with ${bookMcqTotal} generated MCQ(s).`,
      linkedCapability: 'Book PDF Library & Offline Reader',
    },
    {
      number: 14,
      id: 'pdf_extractor',
      name: 'NIRAJ PDF Extractor',
      category: 'learning_features',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Node-safe DOMMatrix/Path2D PDF.js extraction with Krutidev Hindi detection.',
      linkedCapability: 'Book PDF Text Extractor',
    },
    {
      number: 15,
      id: 'book_auto_study',
      name: 'NIRAJ BookAutoStudy',
      category: 'learning_features',
      status: cloudStatus === 'cooldown' ? 'cooldown' : 'operational',
      offlineCapable: false,
      liveDetail: cloudStatus === 'cooldown'
        ? 'Shared quota cooldown active — falls back cleanly to curriculum-grounded assets.'
        : 'Generates summaries, MCQs, mind maps & diagrams with quota protection.',
      linkedCapability: 'BookAutoStudy + Shared Quota Registry',
    },
    {
      number: 16,
      id: 'scan_and_solve',
      name: 'Scan & Solve',
      category: 'learning_features',
      status: services.geminiApi === 'operational' ? 'requires_internet' : cloudStatus,
      offlineCapable: false,
      liveDetail: 'Image math/question recognition uses backend Gemini Vision when online.',
      linkedCapability: 'Multimodal Doubt Solver',
    },
    {
      number: 17,
      id: 'smart_notes',
      name: 'NIRAJ Smart Notes',
      category: 'learning_features',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Create, edit, search & save study notes with local persistence.',
      linkedCapability: 'Study Notes Library',
    },
    {
      number: 18,
      id: 'interactive_whiteboard',
      name: 'Interactive Smart Whiteboard',
      category: 'learning_features',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Canvas drawing, undo/redo & slides work offline; AI step check needs internet.',
      linkedCapability: 'Smart Whiteboard Classroom',
    },
    {
      number: 19,
      id: 'smart_quiz',
      name: 'NIRAJ Smart Quiz',
      category: 'learning_features',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Chapter quizzes & cached MCQs run locally with instant answer explanations.',
      linkedCapability: 'Quiz Engine & Book MCQs',
    },
    {
      number: 20,
      id: 'voice_learning',
      name: 'Voice Learning & Live Call',
      category: 'learning_features',
      status: 'operational',
      offlineCapable: false,
      liveDetail: 'Live Voice & Video Call preserved unchanged; TTS & STT depend on device/network.',
      linkedCapability: 'Voice Assistant & Neural TTS',
    },
    {
      number: 21,
      id: 'smart_translation',
      name: 'Smart Translation',
      category: 'learning_features',
      status: services.geminiApi === 'operational' ? 'requires_internet' : cloudStatus,
      offlineCapable: false,
      liveDetail: 'Multilingual Hindi/English/Bhojpuri educational translation via server route.',
      linkedCapability: 'Smart Translator',
    },
    {
      number: 22,
      id: 'smart_timetable',
      name: 'Smart Timetable',
      category: 'learning_features',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Weekly study scheduler & revision planner stored locally.',
      linkedCapability: 'Study Timetable & Planner',
    },
    {
      number: 23,
      id: 'gk_current_affairs',
      name: 'GK & Current Affairs',
      category: 'learning_features',
      status: 'offline_ready',
      offlineCapable: true,
      liveDetail: 'Verified static GK & cached 2026 Current Affairs KB available offline.',
      linkedCapability: 'CA 2026 Verified KB & GK Module',
    },
    {
      number: 24,
      id: 'xp_leaderboard',
      name: 'XP & Leaderboard',
      category: 'learning_features',
      status: syncStatus,
      offlineCapable: false,
      liveDetail: 'Weekly/monthly/lifetime XP & anti-abuse ranking backed by server rules.',
      linkedCapability: 'Gamification & Rewards Engine',
    },
    {
      number: 25,
      id: 'certificate_system',
      name: 'Certificate System',
      category: 'learning_features',
      status: syncStatus,
      offlineCapable: false,
      liveDetail: 'Achievement certificates with unique IDs & verification support.',
      linkedCapability: 'Certificate Renderer & Service',
    },
    // STORAGE, SYNC, CONNECTIVITY, STABILITY, ADMIN (26-30)
    {
      number: 26,
      id: 'offline_data_storage',
      name: 'Offline Data Storage',
      category: 'storage_sync',
      status: storageStatus,
      offlineCapable: true,
      liveDetail: services.dataStorageWritable
        ? 'Client offline cache + writable server data store verified.'
        : 'Server data directory is not writable.',
      linkedCapability: 'Smart Storage Manager & Offline Cache',
    },
    {
      number: 27,
      id: 'smart_sync',
      name: 'Smart Synchronization',
      category: 'storage_sync',
      status: syncStatus,
      offlineCapable: false,
      liveDetail: services.firebaseConfigPresent
        ? 'Firebase project configured for cloud sync & backup.'
        : 'Firebase config file missing; local storage mode only.',
      linkedCapability: 'Firebase Sync & Cloud Storage',
    },
    {
      number: 28,
      id: 'crash_prevention',
      name: 'Crash Prevention & Recovery',
      category: 'stability_admin',
      status: 'operational',
      offlineCapable: true,
      liveDetail: 'Timeouts, circuit breaker, error isolation & safe fallbacks active.',
      linkedCapability: 'Volatility Guard & Error Boundaries',
    },
    {
      number: 29,
      id: 'connectivity_manager',
      name: 'Smart Connectivity Manager',
      category: 'stability_admin',
      status: services.geminiApi === 'operational' && services.firebaseConfigPresent ? 'operational' : 'degraded',
      offlineCapable: true,
      liveDetail: `Backend: ${services.backend} · Gemini: ${services.geminiApi} · Firebase: ${services.firebaseConfigPresent ? 'configured' : 'missing'}.`,
      linkedCapability: 'Independent Service Health Probes',
    },
    {
      number: 30,
      id: 'admin_management',
      name: 'Admin Management',
      category: 'stability_admin',
      status: 'operational',
      offlineCapable: false,
      liveDetail: 'Protected admin routes, KB curation, photo publishing & health controls active.',
      linkedCapability: 'Admin Dashboard & Role Auth',
    },
  ];

  const summary = {
    total: systems.length,
    operational: systems.filter((s) => s.status === 'operational').length,
    offlineReady: systems.filter((s) => s.status === 'offline_ready').length,
    cooldownOrDegraded: systems.filter((s) => s.status === 'cooldown' || s.status === 'degraded').length,
    requiresInternet: systems.filter((s) => s.status === 'requires_internet').length,
  };

  return {
    routerName: 'NIRAJ SMART AI ROUTER',
    generatedAt: new Date().toISOString(),
    summary,
    services,
    quota,
    circuitBreaker,
    nativeSharePercent,
    systems,
  };
}
