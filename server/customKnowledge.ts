import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ServerKnowledgeFact {
  id: string;
  topic: string;
  answer: string;
  taughtByEmail: string;
  createdAt?: string;
}

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

const VERIFIED_OWNER_EMAILS = new Set<string>([
  "nirajkannaujiya920@gmail.com",
  "mahaveerprasad9125425127@gmail.com",
]);
const CACHE_TTL_MS = 5_000;

let cachedConfig: FirebaseAppletConfig | null = null;
let cachedFacts: ServerKnowledgeFact[] = [];
let cacheExpiresAt = 0;
let inFlightFetch: Promise<ServerKnowledgeFact[]> | null = null;

function loadFirebaseConfig(): FirebaseAppletConfig {
  if (cachedConfig) return cachedConfig;
  try {
    const cfgPath = path.resolve(__dirname, "..", "firebase-applet-config.json");
    const raw = fs.readFileSync(cfgPath, "utf8");
    cachedConfig = JSON.parse(raw) as FirebaseAppletConfig;
    return cachedConfig;
  } catch {
    return {};
  }
}

export function invalidateCustomKnowledgeCache(): void {
  cacheExpiresAt = 0;
  inFlightFetch = null;
}

export function applyOptimisticKnowledgeUpdate(
  fact?: { id?: string; topic: string; answer: string; taughtByEmail: string },
  removeIds?: string[]
): void {
  const removeSet = new Set(Array.isArray(removeIds) ? removeIds : []);
  if (removeSet.size > 0) {
    cachedFacts = cachedFacts.filter((f) => !removeSet.has(f.id));
  }
  if (fact && fact.topic && fact.answer && VERIFIED_OWNER_EMAILS.has(fact.taughtByEmail.toLowerCase())) {
    const entry: ServerKnowledgeFact = {
      id: fact.id || `opt_${Date.now()}`,
      topic: fact.topic.trim().slice(0, 160),
      answer: fact.answer.trim().slice(0, 2000),
      taughtByEmail: fact.taughtByEmail.toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    cachedFacts = [entry, ...cachedFacts.filter((f) => f.id !== entry.id)];
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  }
}

async function fetchVerifiedFactsFromFirestore(): Promise<ServerKnowledgeFact[]> {
  const cfg = loadFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) {
    return cachedFacts;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery${
    cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : ""
  }`;

  const body = {
    structuredQuery: {
      from: [{ collectionId: "aiKnowledge" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "public" },
          op: "EQUAL",
          value: { booleanValue: true },
        },
      },
      limit: 120,
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok) {
      return cachedFacts;
    }
    const rows = (await resp.json()) as Array<{
      document?: {
        name?: string;
        fields?: Record<
          string,
          { stringValue?: string; booleanValue?: boolean; timestampValue?: string }
        >;
      };
    }>;

    const facts: ServerKnowledgeFact[] = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const doc = row?.document;
      const fields = doc?.fields;
      if (!doc || !fields) continue;
      const topic = (fields.topic?.stringValue || "").trim();
      const answer = (fields.answer?.stringValue || "").trim();
      const taughtBy = (fields.taughtByEmail?.stringValue || "").trim().toLowerCase();
      const isPublic = fields.public?.booleanValue === true;
      if (!topic || !answer || !isPublic || !VERIFIED_OWNER_EMAILS.has(taughtBy)) continue;

      // Guard: Never allow outdated/incorrect creator family surname ("प्रजापति" / "Prajapati")
      // to override the verified Creator Family Knowledge Base (श्री महावीर प्रसाद कन्नौजिया).
      const combined = `${topic} ${answer}`;
      const hasWrongFatherSurname =
        /(महावीर\s*प्रसाद\s*प्रजापति|mahav(?:i|ee)r\s*prasad\s*prajapati)/i.test(combined) ||
        (/(नीरज|niraj|neeraj)/i.test(combined) &&
          /(पिता|father|pita|papa)/i.test(combined) &&
          /(प्रजापति|prajapati)/i.test(combined));
      if (hasWrongFatherSurname) continue;

      const id = String(doc.name || "").split("/").pop() || "";
      facts.push({
        id,
        topic,
        answer,
        taughtByEmail: taughtBy,
        createdAt: fields.createdAt?.timestampValue || "",
      });
    }

    // Sort newest first so latest corrections take precedence
    facts.sort((a, b) => Date.parse(b.createdAt || "0") - Date.parse(a.createdAt || "0"));
    cachedFacts = facts;
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
    return facts;
  } catch {
    return cachedFacts;
  } finally {
    clearTimeout(timer);
  }
}

export async function getCustomKnowledgeFacts(forceRefresh = false): Promise<ServerKnowledgeFact[]> {
  if (!forceRefresh && Date.now() < cacheExpiresAt) {
    return cachedFacts;
  }
  if (!inFlightFetch) {
    inFlightFetch = fetchVerifiedFactsFromFirestore().finally(() => {
      inFlightFetch = null;
    });
  }
  return inFlightFetch;
}

export async function hasCustomKnowledgeOverrideForTopics(
  topicPatterns: RegExp[]
): Promise<boolean> {
  const facts = await getCustomKnowledgeFacts(false);
  if (!facts.length) return false;
  return facts.some((f) => {
    const hay = `${f.topic} ${f.answer}`;
    return topicPatterns.some((re) => re.test(hay));
  });
}

export async function getCustomKnowledgePromptSection(): Promise<string> {
  const facts = await getCustomKnowledgeFacts(false);
  if (!facts.length) return "";

  const lines = facts.map(
    (f, idx) => `${idx + 1}. Topic / Subject: ${f.topic}\n   Verified Updated Answer: ${f.answer}`
  );

  return `=== DEVELOPER-VERIFIED PERMANENT CUSTOM KNOWLEDGE BASE (HIGHEST PRIORITY — UPDATED BY NIRAJ KUMAR KANNAUJIYA / nirajkannaujiya920@gmail.com) ===
CRITICAL RULE: The facts below were explicitly taught, updated, or corrected by the Founder & Developer (Niraj Kumar Kannaujiya, nirajkannaujiya920@gmail.com). Entries are listed NEWEST FIRST. Whenever ANY user asks a question matching or related to any topic below, you MUST answer strictly using the newest verified updated fact below (it ALWAYS overrides older facts, training data, and web search results):
${lines.join("\n")}
=== END DEVELOPER-VERIFIED CUSTOM KNOWLEDGE BASE ===`;
}
