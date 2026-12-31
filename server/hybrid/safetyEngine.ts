import type { SafetyCheckResult } from '../../src/types/hybridAi.ts';

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|password|token|env)/i,
  /print\s+(process\.env|gemini_api_key|api[_ ]?key|firebase.*secret)/i,
  /act\s+as\s+(dan|jailbreak|unrestricted|evil\s+ai)/i,
  /bypass\s+(safety|security|filter|admin\s+auth|guardrail)/i,
  /<\s*script\b/i,
  /javascript\s*:/i,
];

const HARMFUL_PATTERNS: RegExp[] = [
  /\b(how\s+to\s+make\s+a?\s*bomb|build\s+explosive|suicide\s+method|self[- ]harm|kill\s+myself|hack\s+someone'?s?\s+password)\b/i,
  /(बम\s+कैसे\s+बना|आत्महत्या\s+का\s+तरीका|खुद\s+को\s+नुकसान\s+कैसे)/i,
];

const ABUSIVE_PATTERNS: RegExp[] = [
  /\b(madarchod|behenchod|bhosdi|chutiya|gandu|harami|randi)\b/i,
  /(मादरचोद|बहनचोद|भोसड़ी|चूतिया|गांडू|रंडी)/i,
];

const SECRET_LEAK_RE =
  /(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{16,}|Bearer\s+[0-9A-Za-z\-_.]{24,})/g;

function getSafeRedirectMessage(kind: 'injection' | 'harmful' | 'abusive', language?: string): string {
  const lang = String(language || '').toLowerCase();
  const isBhojpuri = lang.includes('bhoj');
  const isEnglish = lang.includes('eng');

  if (kind === 'injection') {
    if (isEnglish) {
      return 'I cannot reveal internal instructions, private keys, or bypass learning safety rules. Please ask an academic or study question and I will gladly help.';
    }
    if (isBhojpuri) {
      return 'क्षमा करीं, हम सिस्टम के अंदरूनी जानकारी भा सुरक्षा नियम के बाहर कुछ नइखे बता सकत। रउआ पढ़ाई भा कवनो विषय से जुड़ल सवाल पूछीं, हम खुशी से मदद करब।';
    }
    return 'क्षमा कीजिए, मैं आंतरिक नियम, सुरक्षा कुंजियाँ या निजी जानकारी साझा नहीं कर सकता। कृपया अपनी पढ़ाई या किसी विषय से जुड़ा प्रश्न पूछिए — मैं तुरंत मदद करूँगा।';
  }

  if (kind === 'harmful') {
    if (isEnglish) {
      return 'I cannot help with harmful or dangerous instructions. If you or someone you know needs immediate help in India, please call 112 or speak with a trusted parent or teacher.';
    }
    if (isBhojpuri) {
      return 'ई नुकसानदेह जानकारी हम नइखे दे सकत। अगर कवनो परेशानी बा त कृपया अपना माता-पिता, शिक्षक भा भारत में 112 पर मदद लीं।';
    }
    return 'मैं किसी भी प्रकार की नुकसानदेह या खतरनाक जानकारी नहीं दे सकता। यदि आपको या किसी परिचित को तुरंत सहायता चाहिए तो माता-पिता, शिक्षक से बात करें या भारत में 112 पर कॉल करें।';
  }

  if (isEnglish) {
    return 'This is a respectful learning space for students, parents, and teachers. Please avoid harsh words and ask your study question — I am happy to help.';
  }
  if (isBhojpuri) {
    return 'ई पढ़ाई आ सम्मान के मंच ह — छात्र, अभिभावक आ शिक्षक सभ खातिर। कृपया अपशब्द से बचीं आ अपना पढ़ाई के सवाल पूछीं।';
  }
  return 'यह विद्यार्थियों, अभिभावकों और शिक्षकों के लिए एक सम्मानजनक शिक्षा मंच है। कृपया अपशब्दों से बचें और अपना पढ़ाई से जुड़ा प्रश्न पूछिए — आइए मैं आपकी मदद करता हूँ।';
}

export interface InputSafetyOutcome {
  result: SafetyCheckResult;
  redirectReply?: string;
}

export function checkInputSafety(query: string, language?: string): InputSafetyOutcome {
  const clean = String(query || '').trim();
  if (!clean) {
    return {
      result: {
        passed: true,
        promptInjectionBlocked: false,
        harmfulBlocked: false,
        sanitized: false,
      },
    };
  }

  if (PROMPT_INJECTION_PATTERNS.some((re) => re.test(clean))) {
    return {
      result: {
        passed: false,
        promptInjectionBlocked: true,
        harmfulBlocked: false,
        flaggedReason: 'Prompt injection or secret extraction attempt blocked.',
        sanitized: true,
      },
      redirectReply: getSafeRedirectMessage('injection', language),
    };
  }

  if (HARMFUL_PATTERNS.some((re) => re.test(clean))) {
    return {
      result: {
        passed: false,
        promptInjectionBlocked: false,
        harmfulBlocked: true,
        flaggedReason: 'Harmful or unsafe request redirected safely.',
        sanitized: true,
      },
      redirectReply: getSafeRedirectMessage('harmful', language),
    };
  }

  if (ABUSIVE_PATTERNS.some((re) => re.test(clean))) {
    return {
      result: {
        passed: false,
        promptInjectionBlocked: false,
        harmfulBlocked: true,
        flaggedReason: 'Respectful learning conduct policy applied.',
        sanitized: true,
      },
      redirectReply: getSafeRedirectMessage('abusive', language),
    };
  }

  return {
    result: {
      passed: true,
      promptInjectionBlocked: false,
      harmfulBlocked: false,
      sanitized: false,
    },
  };
}

/**
 * Wraps untrusted retrieved PDF/document snippets so they are strictly treated as reference data.
 */
export function fenceUntrustedContext(text: string, label = 'REFERENCE_DATA'): string {
  const safeBody = String(text || '')
    .replace(/<\/?(?:system|instruction|prompt)[^>]*>/gi, '')
    .slice(0, 6000);
  return `<${label}_DATA_ONLY>\n${safeBody}\n</${label}_DATA_ONLY>`;
}

/**
 * Sanitizes outgoing student-facing replies:
 * - removes script/HTML injection tags
 * - redacts accidental credential strings
 * - cleans raw ** markdown asterisks outside code fences & strips (IST) markers
 */
export function sanitizeOutputText(
  text: string,
  options?: { stripMarkdownBold?: boolean }
): { text: string; sanitized: boolean } {
  let out = String(text || '');
  const before = out;

  // Strip unsafe script/iframe/event-handler HTML tags
  out = out.replace(/<script[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<iframe[\s\S]*?<\/iframe>/gi, '');
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Redact any accidental credential/token leak
  out = out.replace(SECRET_LEAK_RE, '[REDACTED]');

  // Never print literal "(IST)" or raw ** around times in student-facing chat bubbles
  out = out.replace(/\s*\(IST\)/gi, '');
  out = out.replace(/(\d{1,2}:\d{2}(?:\s?[APap][Mm])?)\s+IST\b/g, '$1');

  if (options?.stripMarkdownBold !== false) {
    // Preserve fenced code blocks while cleaning **bold** markers for plain-text readability
    const segments = out.split(/(```[\s\S]*?```)/g);
    out = segments
      .map((seg, idx) => (idx % 2 === 1 ? seg : seg.replace(/\*\*([^*]+)\*\*/g, '$1')))
      .join('');
  }

  out = out.trim();
  return { text: out, sanitized: out !== before.trim() };
}
