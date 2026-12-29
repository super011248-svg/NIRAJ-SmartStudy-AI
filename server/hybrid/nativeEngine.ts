import type { ConfidenceBreakdown, KnowledgeEntry } from '../../src/types/hybridAi';
import { searchVerifiedKnowledge } from './knowledgeBase.ts';
import { solveMathDeterministically } from './mathSolver.ts';
import { evaluateLogicalRules } from './logicEngine.ts';

export interface NativeAnalysisResult {
  canAnswerReliably: boolean;
  answer?: string;
  matchedEntry?: KnowledgeEntry | null;
  confidence: ConfidenceBreakdown;
  intent: 'MATH' | 'FACTUAL_KB' | 'LOGIC' | 'GREETING' | 'COMPLEX_OPEN_ENDED';
  reasoningNotes: string;
}

export function detectIntent(query: string): NativeAnalysisResult['intent'] {
  const q = query.trim().toLowerCase();
  if (/^(hi|hello|hey|namaste|good morning|good evening)\b/.test(q)) return 'GREETING';
  if (/^[\d\s+\-*/×÷^().=?]+$|solve|derivative|integral|matrix|factor|percent of|%\s*of\b|sqrt\b/.test(q)) {
    return 'MATH';
  }
  if (/\bif\b.*\bthen\b|therefore|all .+ are|deduce|true or false|must be/.test(q)) return 'LOGIC';
  if (q.split(/\s+/).length <= 16 && /^(what is|who is|define|state|formula for|unit of)/.test(q)) {
    return 'FACTUAL_KB';
  }
  return 'COMPLEX_OPEN_ENDED';
}

export async function runNativeEngine(
  query: string,
  subject: string | undefined,
  sharedContextSummary: string
): Promise<NativeAnalysisResult> {
  const intent = detectIntent(query);

  // 1. Greeting & simple conversational handling
  if (intent === 'GREETING') {
    return {
      canAnswerReliably: true,
      answer: 'Namaste! I am NIRAJ Native AI. How can I help with your studies today?',
      confidence: {
        overall: 0.98,
        kbMatchScore: 1,
        deterministicSolved: true,
        reasoningDepth: 'LOW',
      },
      intent,
      reasoningNotes: 'Matched greeting pattern deterministically.',
    };
  }

  // 2. Deterministic Math Solver
  if (intent === 'MATH') {
    const mathRes = solveMathDeterministically(query);
    if (mathRes.solved) {
      return {
        canAnswerReliably: true,
        answer: mathRes.explanation,
        confidence: {
          overall: 0.95,
          kbMatchScore: 0,
          deterministicSolved: true,
          reasoningDepth: 'MEDIUM',
        },
        intent,
        reasoningNotes: 'Solved via safe deterministic math parser and rules.',
      };
    }
  }

  // 3. Verified Local Knowledge Database lookup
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

  // 4. Rule-Based Logical Reasoning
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
        intent,
        reasoningNotes: 'Evaluated via rule-based logical inference engine.',
      };
    }
  }

  // 5. Honest uncertainty reporting for escalation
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
