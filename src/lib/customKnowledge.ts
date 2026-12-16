import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, clampString, db } from '../firebase';
import { OWNER_GMAIL, isVerifiedOwnerUser } from './ownerConfig';

export interface CustomKnowledgeFact {
  id: string;
  topic: string;
  answer: string;
  taughtByEmail: string;
  createdAtMs: number;
}

export interface ChatTurn {
  role: 'user' | 'ai';
  text: string;
}

const TEACH_INTENT_PATTERNS: RegExp[] = [
  /(apne|apna|tumhare|tumhara|system|database|memory|knowledge|andar|data)\s*(mein|me|m|ke\s*andar|k\s*andar)?\s*(ye|yeh|yah|is|iss|isko|ese|ise|data|jankari|jaankari|info|information|fact|baat)?\s*(save|sev|set|store|rakh|add|update|correct|change|badal|fix|sudhar|feed|yaad)\s*(kar\s*lo|kr\s*lo|karo|kro|rakhna|rakho|le|lena|do|dena|dijiye|kijiye)?/i,
  /(save|sev|store|add|remember|update|correct|fix|change|replace|feed)\s+(this|it|that|ye|yeh|yah|data|fact|info|information)?\s*(in|into|to|inside)?\s*(your\s*)?(data|system|memory|knowledge|database|self|andar)/i,
  /(yaad\s*rakhna|yaad\s*rakh\s*lo|save\s*kar\s*lo|sev\s*kar\s*lo|data\s*save|data\s*sev|system\s*me\s*save|system\s*mein\s*save|apne\s*andar\s*save|apne\s*andar\s*sev)/i,
  /(update\s*(kar|kr)\s*(do|lo|de|dena|dijiye)|update\s*(karo|kro|kijiye)|correct\s*(kar|kr)\s*(do|lo|de|dena|dijiye)|correction\s*(kar|kr|hai)|sahi\s*(kar|kr)\s*(do|lo|de|dena|dijiye)|sahi\s*(karo|kro)|theek\s*(kar|kr)\s*(do|lo|de)|thik\s*(kar|kr)\s*(do|lo|de)|sudhar\s*(lo|do|karo)|badal\s*(do|lo|de)|change\s*(kar|kr)\s*(do|lo|de)|fix\s*(kar|kr)\s*(do|lo|de))/i,
  /(galat\s*(bata|bta|hai|h|bol|likh)|ye\s*galat\s*hai|yeh\s*galat\s*hai|wrong\s*(info|information|answer|name)|that'?s\s*wrong|is\s*wrong.*correct|ab\s*se.*(bata|bta)(na|o|dena)|koi\s*(bhi\s*)?(user\s*)?(puche|pooche|puchhe).*to.*(bata|bta)(na|o|dena))/i,
  /(अपने\s*(डेटा|डाटा|अंदर|सिस्टम|मेमोरी)\s*(में|मे)\s*(सेव|अपडेट|सही|रख|जोड़|स्टोर|याद)|डेटा\s*(सेव|अपडेट)\s*कर\s*(लो|दो)|अपडेट\s*कर\s*(दो|लो|दीजिए)|सही\s*कर\s*(दो|लो|दीजिए)|सुधार\s*(लो|दो|करो)|बदल\s*(दो|लो)|करेक्शन|गलत\s*(बता|है|बोल)|याद\s*रखना.*बता\s*देना|कोई\s*(भी\s*)?(यूज़र\s*)?पूछे.*तो.*बता\s*(देना|ना)|अब\s*से.*बताना)/i,
];

const NATURAL_OWNER_CORRECTION_PATTERNS: RegExp[] = [
  /(nahin|nahi|nhi|naa|नहीं|नही|wrong|incorrect|galat|गलत|actually|asal\s*mein|असल\s*में).*(hai|hain|h|the|tha|thi|हैं|है|था|थी|is|are|was|were)/i,
  /(istifa|isteefa|इस्तीफा|इस्तीफ़ा|resign(?:ed)?|tyagpatra|त्यागपत्र|hat\s*gaye|हट\s*गए|hata\s*diye|बदले\s*गए|badal\s*gaye|niyukt|नियुक्त|appointed|ban\s*gaye|बन\s*गए|bani\s*hain|बनी\s*हैं|bane\s*hain|बने\s*हैं)/i,
  /(vartman|वर्तमान|current|ab\s+bharat|अब\s+भारत|ab\s+.*(mantri|minister|cm|pm|governor|rajyapal|president|rashtrapati|मुख्यमंत्री|प्रधानमंत्री|शिक्षा\s*मंत्री|राज्यपाल|राष्ट्रपति|मंत्री)).*(hai|hain|हैं|है|is|are)/i,
];

/**
 * Detects if the user is explicitly instructing the AI to permanently save, update, or correct a fact in its system data.
 */
export function isTeachKnowledgeIntent(message: string): boolean {
  const trimmed = (message || '').trim();
  if (trimmed.length < 6) return false;
  return TEACH_INTENT_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Detects natural factual corrections/updates spoken by the verified owner (e.g., "nahin, Bharat ka vartman shiksha mantri Pralhad Joshi hain, Dharmendra Pradhan ne 25 July 2026 ko istifa de diya tha").
 */
export function isNaturalOwnerCorrectionIntent(message: string): boolean {
  const trimmed = (message || '').trim();
  if (trimmed.length < 14) return false;
  // Skip pure questions ending with '?' that don't also contain an explicit correction/resignation statement
  if (trimmed.endsWith('?') && !/(nahin|nahi|नहीं|istifa|इस्तीफा|resign|galat|गलत|actually)/i.test(trimmed)) {
    return false;
  }
  return NATURAL_OWNER_CORRECTION_PATTERNS.some((re) => re.test(trimmed));
}

export async function refreshServerKnowledgeCache(optimistic?: {
  fact?: { id?: string; topic: string; answer: string; taughtByEmail: string };
  removeIds?: string[];
  idToken?: string;
}): Promise<void> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (optimistic?.idToken) {
      headers.Authorization = `Bearer ${optimistic.idToken}`;
    }
    await fetch('/api/knowledge/refresh', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        fact: optimistic?.fact,
        removeIds: optimistic?.removeIds,
      }),
    });
  } catch {
    // Non-fatal
  }
}

export async function fetchAllCustomKnowledgeFacts(): Promise<CustomKnowledgeFact[]> {
  const q = query(
    collection(db, 'aiKnowledge'),
    where('public', '==', true),
    limit(120)
  );
  const snap = await getDocs(q);
  const list: CustomKnowledgeFact[] = snap.docs.map((d) => {
    const data = d.data();
    const createdAtMs =
      typeof data.createdAt?.toDate === 'function'
        ? data.createdAt.toDate().getTime()
        : typeof data.createdAt?.seconds === 'number'
          ? data.createdAt.seconds * 1000
          : 0;
    return {
      id: d.id,
      topic: String(data.topic || ''),
      answer: String(data.answer || ''),
      taughtByEmail: String(data.taughtByEmail || OWNER_GMAIL),
      createdAtMs,
    };
  });
  list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  return list;
}

function normalizeMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['hai', 'hain', 'kya', 'kaun', 'the', 'what', 'who', 'name', 'naam'].includes(w));
}

function findOverlappingFactIds(
  topic: string,
  existingFacts: CustomKnowledgeFact[]
): string[] {
  const targetTokens = new Set(normalizeMatchTokens(topic));
  if (targetTokens.size < 2) return [];
  const matches: string[] = [];
  for (const fact of existingFacts) {
    const factTokens = normalizeMatchTokens(fact.topic);
    if (!factTokens.length) continue;
    let overlap = 0;
    for (const tok of factTokens) {
      if (targetTokens.has(tok)) overlap += 1;
    }
    const ratio = overlap / Math.min(targetTokens.size, factTokens.length);
    if (overlap >= 2 && ratio >= 0.7) {
      matches.push(fact.id);
    }
  }
  return matches;
}

export async function saveOwnerKnowledgeFact(
  topic: string,
  answer: string,
  replaceFactIds: string[] = []
): Promise<{ ok: boolean; id?: string; replacedCount?: number; error?: string }> {
  const currentUser = auth.currentUser;
  if (!isVerifiedOwnerUser(currentUser)) {
    return {
      ok: false,
      error: `Only verified Owner Gmail (${OWNER_GMAIL}) can save or update permanent AI knowledge.`,
    };
  }

  const cleanTopic = clampString(topic.trim(), 160);
  const cleanAnswer = clampString(answer.trim(), 2000);
  if (!cleanTopic || !cleanAnswer) {
    return { ok: false, error: 'Topic and answer are required.' };
  }

  try {
    const ownerEmail = (currentUser?.email || OWNER_GMAIL).trim().toLowerCase();
    const idToken = await currentUser?.getIdToken().catch(() => undefined);
    const uniqueReplaceIds = Array.from(
      new Set(replaceFactIds.filter((id) => typeof id === 'string' && id.trim().length > 0))
    );

    // Add the fresh updated fact first so there is zero downtime, then remove superseded stale entries
    const ref = await addDoc(collection(db, 'aiKnowledge'), {
      topic: cleanTopic,
      answer: cleanAnswer,
      taughtByEmail: ownerEmail,
      public: true,
      createdAt: serverTimestamp(),
    });

    let replacedCount = 0;
    for (const oldId of uniqueReplaceIds) {
      if (oldId === ref.id) continue;
      try {
        await deleteDoc(doc(db, 'aiKnowledge', oldId));
        replacedCount += 1;
      } catch {
        // Non-fatal; newest timestamp still takes precedence
      }
    }

    await refreshServerKnowledgeCache({
      idToken,
      fact: {
        id: ref.id,
        topic: cleanTopic,
        answer: cleanAnswer,
        taughtByEmail: ownerEmail,
      },
      removeIds: uniqueReplaceIds,
    });
    return { ok: true, id: ref.id, replacedCount };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Could not save knowledge fact to cloud.',
    };
  }
}

export async function deleteOwnerKnowledgeFact(factId: string): Promise<boolean> {
  if (!isVerifiedOwnerUser(auth.currentUser)) return false;
  try {
    await deleteDoc(doc(db, 'aiKnowledge', factId));
    await refreshServerKnowledgeCache();
    return true;
  } catch {
    return false;
  }
}

/**
 * Intercepts save / update / correction instructions in NIRAJ Live AI, Voice Assistant, and Ask Doubt.
 *
 * - If user is NOT verified nirajkannaujiya920@gmail.com: refuses politely & NEVER saves.
 * - If user IS verified nirajkannaujiya920@gmail.com: extracts { shouldSave, action, topic, answer, replaceFactIds }
 *   using server-verified developer auth + existing knowledge context, updates/replaces stale facts in Firestore
 *   /aiKnowledge, and immediately refreshes the server cache so ALL users receive the exact updated info.
 */
export async function handlePossibleTeachCommand(
  message: string,
  recentHistory: ChatTurn[] = []
): Promise<{
  handled: boolean;
  reply?: string;
  savedTopic?: string;
  savedAnswer?: string;
  wasUpdate?: boolean;
}> {
  const explicitTeach = isTeachKnowledgeIntent(message);
  const currentUser = auth.currentUser;
  const isOwner = isVerifiedOwnerUser(currentUser);
  const naturalCorrection = !explicitTeach && isOwner && isNaturalOwnerCorrectionIntent(message);

  if (!explicitTeach && !naturalCorrection) {
    return { handled: false };
  }

  if (!isOwner) {
    return {
      handled: true,
      reply:
        'माफ़ कीजिए, मैं अपने सिस्टम डेटा में जानकारी केवल ऐप के डेवलपर और Owner नीरज कुमार कन्नौजिया के निर्देश पर ही अपडेट या सेव कर सकता हूँ। किसी अन्य अकाउंट या Guest ID से सिस्टम की जानकारी नहीं बदली जा सकती।',
    };
  }

  try {
    const idToken = await currentUser!.getIdToken();
    const existingFacts = await fetchAllCustomKnowledgeFacts().catch(() => []);

    const resp = await fetch('/api/gemini/extract-knowledge', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        message,
        history: recentHistory.slice(-6),
        existingFacts: existingFacts.slice(0, 60).map((f) => ({
          id: f.id,
          topic: f.topic,
          answer: f.answer,
        })),
      }),
    });

    let shouldSave = explicitTeach;
    let extractedTopic = '';
    let extractedAnswer = '';
    let replaceFactIds: string[] = [];
    let isUpdateAction = false;

    if (resp.ok) {
      const parsed = await resp.json().catch(() => ({}));
      shouldSave = Boolean(parsed?.shouldSave);
      if (typeof parsed?.topic === 'string') extractedTopic = parsed.topic.trim();
      if (typeof parsed?.answer === 'string') extractedAnswer = parsed.answer.trim();
      if (Array.isArray(parsed?.replaceFactIds)) {
        replaceFactIds = parsed.replaceFactIds.filter((x: unknown) => typeof x === 'string');
      }
      isUpdateAction = parsed?.action === 'update' || replaceFactIds.length > 0;
    } else if (naturalCorrection) {
      // On natural correction (not explicit command), if extraction failed, fall back to normal chat
      return { handled: false };
    }

    if (!shouldSave || (!extractedTopic && !extractedAnswer)) {
      if (naturalCorrection || !shouldSave) {
        return { handled: false };
      }
    }

    // Safe fallback if extraction returns empty on an explicit save/update command
    if (explicitTeach && (!extractedTopic || !extractedAnswer)) {
      const cleaned = message
        .replace(
          /(apne|system|memory|data|andar).*(save|sev|update|correct|sahi|rakh|yaad)\s*(kar\s*lo|kr\s*lo|kar\s*do|kr\s*do|karo|rakhna|rakho)?/gi,
          ''
        )
        .trim();
      const candidate = cleaned.length >= 4 ? cleaned : message.trim();
      extractedTopic = candidate.slice(0, 90);
      extractedAnswer = candidate;
    }

    if (!extractedTopic || !extractedAnswer) {
      return { handled: false };
    }

    // Merge LLM-identified stale IDs with token-overlap matches so old conflicting entries are always replaced
    const fuzzyIds = findOverlappingFactIds(extractedTopic, existingFacts);
    const allReplaceIds = Array.from(new Set([...replaceFactIds, ...fuzzyIds]));

    const saved = await saveOwnerKnowledgeFact(extractedTopic, extractedAnswer, allReplaceIds);
    if (!saved.ok) {
      return {
        handled: true,
        reply: `⚠️ जानकारी सिस्टम में अपडेट नहीं हो पाई: ${saved.error || 'कृपया दोबारा प्रयास करें।'}`,
      };
    }

    const wasUpdate = isUpdateAction || (saved.replacedCount ?? 0) > 0;

    return {
      handled: true,
      savedTopic: extractedTopic,
      savedAnswer: extractedAnswer,
      wasUpdate,
      reply: wasUpdate
        ? `✅ **जी नीरज सर! जानकारी सिस्टम में अपडेट (Correct) कर दी गई है।**\n\n- **विषय (Topic):** ${extractedTopic}\n- **सही अपडेटेड जानकारी:** ${extractedAnswer}\n\nअब कोई भी यूज़र जब इस बारे में पूछेगा, तो मैं यही सही और अपडेटेड जानकारी बताऊँगा।`
        : `✅ **जी नीरज सर! नई जानकारी सिस्टम में स्थायी रूप से सेव हो गई है।**\n\n- **विषय (Topic):** ${extractedTopic}\n- **सहेजी गई जानकारी:** ${extractedAnswer}\n\nअब कोई भी यूज़र जब इस बारे में पूछेगा, तो मैं यही सटीक जानकारी बताऊँगा।`,
    };
  } catch {
    return {
      handled: true,
      reply: '⚠️ अभी सिस्टम डेटा अपडेट करते समय नेटवर्क समस्या आई। कृपया दोबारा प्रयास करें।',
    };
  }
}
