import type { ConfidenceBreakdown, KnowledgeEntry } from '../../src/types/hybridAi.ts';
import {
  detectLanguageSwitch,
  getLiveIstClockReply,
  nativeBrain,
  safetyCheck,
  thinkBeforeAnswer,
} from '../../src/nativeBrain.ts';
import { searchVerifiedKnowledge } from './knowledgeBase.ts';
import { solveMathDeterministically } from './mathSolver.ts';
import { evaluateLogicalRules } from './logicEngine.ts';

export interface NativeAnalysisResult {
  canAnswerReliably: boolean;
  answer?: string;
  matchedEntry?: KnowledgeEntry | null;
  confidence: ConfidenceBreakdown;
  intent: 'MATH' | 'FACTUAL_KB' | 'LOGIC' | 'GREETING' | 'CONVERSATION' | 'CLOCK' | 'LANGUAGE_SWITCH' | 'COMPLEX_OPEN_ENDED';
  reasoningNotes: string;
}

export function detectIntent(query: string): NativeAnalysisResult['intent'] {
  const q = query.trim().toLowerCase();
  if (detectLanguageSwitch(query)) return 'LANGUAGE_SWITCH';
  if (/(time\s+bata|kitna\s+baj|kya\s+time|current\s+time|what\s+time|aaj\s+ka\s+date|today'?s?\s+date|samay\s+bata|समय\s+बता|कितना\s+बज|आज\s+क्या\s+तारीख)/i.test(q)) {
    return 'CLOCK';
  }
  if (/^(hi|hello|hey|namaste|namaskar|pranam|good morning|good evening|good afternoon|नमस्ते|प्रणाम|हेलो|हाय)\b/i.test(q)) {
    return 'GREETING';
  }
  if (/^[\d\s+\-*/×÷^().=?]+$|\b(calculate|compute|evaluate|solve|derivative|integral|matrix|factor|sqrt)\b|percent\s+of|%\s*of\b|square\s+root/i.test(q)) {
    return 'MATH';
  }
  if (/\bif\b.*\bthen\b|therefore|all .+ are|deduce|true or false|must be/i.test(q)) return 'LOGIC';
  if (q.split(/\s+/).length <= 16 && /^(what is|who is|define|state|formula for|unit of|kya hai|kaun hai)/i.test(q)) {
    return 'FACTUAL_KB';
  }
  return 'COMPLEX_OPEN_ENDED';
}

export async function runNativeEngine(
  query: string,
  subject: string | undefined,
  sharedContextSummary: string,
  preferredLanguage?: string,
  isOnline = true
): Promise<NativeAnalysisResult> {
  // -1. PART 10 SAFETY BRAIN — ALWAYS runs FIRST, blocks Gemini completely
  const safety = safetyCheck(query);
  if (!safety.safe && safety.reply) {
    return {
      canAnswerReliably: true,
      answer: safety.reply,
      confidence: {
        overall: 1,
        kbMatchScore: 1,
        deterministicSolved: true,
        reasoningDepth: 'LOW',
      },
      intent: 'CONVERSATION',
      reasoningNotes: `PART 10 Safety Brain blocked escalation (${safety.category}).`,
    };
  }

  const intent = detectIntent(query);

  // 0. PART 4 Thinking Brain (runs BEFORE Clock, DAILY_TALK, KB, and Gemini)
  const thought = thinkBeforeAnswer(query, {
    preferredLang: preferredLanguage,
    isOnline,
    channel: 'chat',
  });
  if (thought.seedhaJawab && intent !== 'LANGUAGE_SWITCH') {
    return {
      canAnswerReliably: true,
      answer: thought.seedhaJawab,
      confidence: {
        overall: thought.pakkaJawab ? 0.96 : 0.72,
        kbMatchScore: thought.pakkaJawab ? 1 : 0,
        deterministicSolved: true,
        reasoningDepth: thought.jawabKaSize === 'bada' ? 'MEDIUM' : 'LOW',
      },
      intent: 'CONVERSATION',
      reasoningNotes: `PART 4 Thinking Brain handled (${thought.caseId || thought.bhav} / ${thought.jawabKaSize}).`,
    };
  }

  // 1. Live Clock / Date (exact India time, clean plain text — never "(IST)" or raw "**")
  if (intent === 'CLOCK') {
    const langRaw = String(preferredLanguage || '').toLowerCase();
    const clockLang =
      langRaw.includes('bhoj') || /\b(ba|bataw|baj\s+rahal)\b/i.test(query)
        ? 'bhojpuri'
        : langRaw.includes('eng')
          ? 'english'
          : langRaw.includes('hing')
            ? 'hinglish'
            : 'hindi';
    const asksDate = /(date|tarikh|tareekh|din|तारीख|दिन)/i.test(query);
    const asksTime = /(time|baj|samay|समय|बज)/i.test(query) || !asksDate;
    const clockReply = getLiveIstClockReply(clockLang, asksTime, asksDate);
    if (clockReply) {
      return {
        canAnswerReliably: true,
        answer: clockReply,
        confidence: {
          overall: 0.99,
          kbMatchScore: 1,
          deterministicSolved: true,
          reasoningDepth: 'LOW',
        },
        intent: 'CLOCK',
        reasoningNotes: 'Answered via live deterministic clock/date engine (no cloud call).',
      };
    }
  }

  // 2. Shared Multilingual Native Brain (Language switch, Hindi/Bhojpuri/Hinglish/English greetings, parent/teacher/elder respect)
  const localConversationReply = nativeBrain(query, preferredLanguage, { isOnline });
  if (localConversationReply) {
    return {
      canAnswerReliably: true,
      answer: localConversationReply,
      confidence: {
        overall: 0.96,
        kbMatchScore: 1,
        deterministicSolved: true,
        reasoningDepth: 'LOW',
      },
      intent: intent === 'LANGUAGE_SWITCH' ? 'LANGUAGE_SWITCH' : intent === 'GREETING' ? 'GREETING' : 'CONVERSATION',
      reasoningNotes: 'Handled locally by multilingual NIRAJ Native Brain (Hindi/Bhojpuri/Hinglish/English).',
    };
  }

  // 3. Deterministic Math Solver (safe recursive-descent parser, NO eval)
  if (intent === 'MATH') {
    const mathRes = solveMathDeterministically(query);
    if (mathRes.solved) {
      const binMatch = query.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/×÷]|guna|bhag|plus|minus)\s*(-?\d+(?:\.\d+)?)/i);
      const opWord = binMatch
        ? ({ '*': 'guna', '×': 'guna', '/': 'bhag', '÷': 'bhag', '+': 'plus', '-': 'minus' }[binMatch[2].toLowerCase()] || binMatch[2].toLowerCase())
        : '';
      const echoPrefix = binMatch ? `${binMatch[1]} ${opWord} ${binMatch[3]}, yahi na?\n` : '';
      return {
        canAnswerReliably: true,
        answer: `${echoPrefix}${mathRes.explanation}`,
        confidence: {
          overall: 0.96,
          kbMatchScore: 0,
          deterministicSolved: true,
          reasoningDepth: 'MEDIUM',
        },
        intent: 'MATH',
        reasoningNotes: 'Solved via safe deterministic math parser and rules.',
      };
    }
  }

  // 4. Verified Local Knowledge Database lookup
  const kbMatch: { entry: KnowledgeEntry | null; score: number } = await searchVerifiedKnowledge(
    query,
    subject
  );
  if (kbMatch.entry && kbMatch.score >= 0.78) {
    return {
      canAnswerReliably: true,
      answer: kbMatch.entry.answer,
      matchedEntry: kbMatch.entry,
      confidence: {
        overall: kbMatch.score,
        kbMatchScore: kbMatch.score,
        deterministicSolved: false,
        reasoningDepth: 'LOW',
      },
      intent: 'FACTUAL_KB',
      reasoningNotes: `Matched verified KB entry ${kbMatch.entry.id} (v${kbMatch.entry.version}) with score ${kbMatch.score.toFixed(2)}.`,
    };
  }

  // 5. Rule-Based Logical Reasoning
  if (intent === 'LOGIC') {
    const logicRes = evaluateLogicalRules(query, sharedContextSummary);
    if (logicRes.solved) {
      return {
        canAnswerReliably: true,
        answer: logicRes.answer,
        confidence: {
          overall: logicRes.confidence,
          kbMatchScore: kbMatch.score,
          deterministicSolved: true,
          reasoningDepth: 'MEDIUM',
        },
        intent: 'LOGIC',
        reasoningNotes: 'Evaluated via rule-based logical inference engine.',
      };
    }
  }

  // 6. Honest uncertainty reporting for escalation to Cloud AI
  return {
    canAnswerReliably: false,
    matchedEntry: kbMatch.entry,
    confidence: {
      overall: Number((kbMatch.score * 0.6).toFixed(3)),
      kbMatchScore: kbMatch.score,
      deterministicSolved: false,
      reasoningDepth: 'HIGH',
      uncertaintyReason:
        'Insufficient verified local knowledge or requires open-ended advanced reasoning.',
    },
    intent,
    reasoningNotes: 'Native AI lacks sufficient verified confidence; recommending escalation.',
  };
}
