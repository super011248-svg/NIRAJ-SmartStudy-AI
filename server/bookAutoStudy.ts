import fs from "fs";
import {
  FALLBACK_TEXT_MODEL,
  TEXT_MODEL,
  getAi,
  getPreferredTextModels,
  getStrictNativeScriptRule,
} from "./gemini.ts";
import {
  getBookPdfById,
  getBookPdfFileInfo,
  listBookPdfEntries,
  saveBookPdfMcqs,
  saveBookPdfStudyAssets,
  setBookPdfAutoGenStatus,
  updateBookPdfEntry,
  type BookPdfDiagram,
  type BookPdfEntry,
  type BookPdfMcq,
  type BookPdfMindMap,
} from "./bookPdfLibrary.ts";
import {
  buildRealPdfGroundedStudyAssets,
  classifyPdfChapterHeuristic,
  extractRealPdfInfo,
  isRawUnreadableTitle,
  type ExtractedPdfInfo,
} from "./bookPdfTextExtractor.ts";
import { upsertKnowledgeEntry } from "./hybridEngine.ts";
import {
  isModelInCooldown,
  isQuotaExhaustedError,
  recordModelFailure,
  recordModelSuccess,
  summarizeGeminiError,
} from "./hybrid/quotaRegistry.ts";

const MAX_AUTO_STUDY_PDF_BYTES = 18 * 1024 * 1024; // 18 MB safe inlineData cap
const inFlightStudyJobs = new Set<string>();

interface GeneratedStudyPayload {
  aiSummary?: unknown;
  keyPoints?: unknown;
  mcqs?: unknown;
  mindMap?: unknown;
  diagrams?: unknown;
  detectedChapterNumber?: unknown;
  detectedTitle?: unknown;
  detectedTitleHi?: unknown;
  detectedPart?: unknown;
  detectedSubBook?: unknown;
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractJsonObject(raw: string): GeneratedStudyPayload | null {
  const cleaned = stripCodeFences(raw);
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as GeneratedStudyPayload;
    }
  } catch {
    // Fallback to outer braces extraction
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as GeneratedStudyPayload;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeMcqs(raw: unknown, entry: BookPdfEntry): BookPdfMcq[] {
  if (!Array.isArray(raw)) return [];
  const mcqs: BookPdfMcq[] = [];
  for (let i = 0; i < raw.length && mcqs.length < 20; i++) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;
    const question = String(item.question || "").trim();
    const rawOpts = Array.isArray(item.options) ? item.options : [];
    const options = rawOpts.map((o) => String(o || "").trim()).filter(Boolean).slice(0, 4);
    const correctIndexRaw = Number(item.correctIndex);
    const correctIndex =
      Number.isFinite(correctIndexRaw) && correctIndexRaw >= 0 && correctIndexRaw < options.length
        ? Math.floor(correctIndexRaw)
        : 0;
    const explanation = String(item.explanation || "").trim();
    if (!question || options.length < 2) continue;
    mcqs.push({
      id: `bkq_${entry.id}_${mcqs.length + 1}`,
      question,
      options,
      correctIndex,
      explanation,
      topic: String(item.topic || entry.topic || "").trim(),
      subject: entry.subjectKey,
      chapter: entry.title,
      classId: entry.classId,
    });
  }
  return mcqs;
}

function buildAutoStudyPrompt(entry: BookPdfEntry): string {
  const isHindi = entry.medium === "hindi";
  const scriptRule = isHindi
    ? getStrictNativeScriptRule("Hindi")
    : "Write all text strictly in clear, accurate English matching the PDF content.";

  return [
    "You are an expert curriculum designer for Indian school students (NCERT / UP Board).",
    "Carefully read the attached REAL book PDF and generate strictly accurate study assets based ONLY on its actual pages.",
    `Book metadata: Class ${entry.classId}, Subject: ${entry.subjectKey}, Medium: ${entry.medium}, Book#: ${entry.bookNumber}, Title: "${entry.title}", Topic: "${entry.topic || ""}".`,
    scriptRule,
    "Do NOT invent concepts absent from this PDF.",
    "Return ONLY ONE valid JSON object (no markdown fences, no commentary) with this exact schema:",
    `{
  "detectedChapterNumber": 1,
  "detectedTitle": "Exact clean English chapter title read from the opening page of the PDF (no download/NCERT junk)",
  "detectedTitleHi": "Exact clean Hindi chapter title read from the opening page of the PDF",
  "detectedPart": 1,
  "detectedSubBook": "Exact sub-book name if printed on the PDF (e.g. Bhautiki, Aroh, Flamingo, optional)",
  "aiSummary": "Concise 3-5 sentence chapter summary based strictly on the PDF",
  "keyPoints": ["6 to 10 crisp bullet points / formulas / definitions from the PDF"],
  "mcqs": [
    {
      "question": "Clear MCQ question directly from the PDF",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Short clear explanation grounded in the PDF",
      "topic": "Exact chapter/topic name"
    }
  ],
  "mindMap": {
    "centerTitle": "Main chapter or topic title",
    "subtitle": "Short subtitle (optional)",
    "branches": [
      {
        "title": "Subtopic branch title",
        "color": "#2563eb",
        "points": ["3 to 5 concise key points"]
      }
    ]
  },
  "diagrams": [
    {
      "title": "Clear educational diagram title derived from a PDF concept",
      "caption": "1-sentence explanation of what the diagram shows",
      "width": 600,
      "height": 360,
      "shapes": [
        { "type": "rect", "x": 40, "y": 40, "width": 140, "height": 56, "fill": "#dbeafe", "stroke": "#2563eb", "strokeWidth": 2 },
        { "type": "label", "x": 110, "y": 72, "text": "Short label", "fill": "#0f172a", "fontSize": 13 },
        { "type": "arrow", "x1": 180, "y1": 68, "x2": 260, "y2": 68, "stroke": "#334155", "strokeWidth": 2 }
      ]
    }
  ]
}`,
    "Requirements:",
    "- Generate 10 to 12 high-quality MCQs.",
    "- Mind map must have 4 to 6 branches, each with 3 to 5 short points. Use clean hex colors like #2563eb, #059669, #d97706, #7c3aed, #dc2626, #0891b2.",
    "- Generate 1 to 2 clean, well-spaced educational vector diagrams strictly inside coordinates x: 0..600, y: 0..360.",
    "- Allowed shape types ONLY: rect, circle, ellipse, line, arrow, triangle, label, path.",
    "- For path shapes, use simple SVG path commands (M, L, H, V, C, Q, Z) only.",
    "- For label shapes, keep text short (max 40 chars) and ensure x,y positions do not overlap.",
  ].join("\n");
}

function getCandidateModels(): string[] {
  const raw = [...getPreferredTextModels(), TEXT_MODEL, FALLBACK_TEXT_MODEL];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of raw) {
    const clean = String(m || "").trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

let lastQuotaLogAt = 0;

function summarizeAutoStudyError(raw: string): string {
  return summarizeGeminiError(
    raw,
    "Gemini API quota temporarily reached (429) — using curriculum-grounded study assets."
  );
}

function isModelInQuotaCooldown(model: string): boolean {
  return isModelInCooldown(model);
}

/**
 * Applies fast, deterministic PDF inspection (page count + Krutidev/Unicode chapter classification)
 * without using Gemini quota. Safe to run inline right after upload.
 */
export async function applyHeuristicChapterClassification(
  entry: BookPdfEntry,
  actor = "system"
): Promise<{ entry: BookPdfEntry; extracted: ExtractedPdfInfo; matched: boolean }> {
  const fileInfo = getBookPdfFileInfo(entry.pdfFileName);
  const extracted = fileInfo && fs.existsSync(fileInfo.filePath)
    ? await extractRealPdfInfo(fileInfo.filePath, 6)
    : { pageCount: entry.pageCount || 0, text: "", isKrutidev: false };

  const metaPatch: Parameters<typeof updateBookPdfEntry>[1] = {};
  if (extracted.pageCount > 0 && (!entry.pageCount || entry.pageCount === 0)) {
    metaPatch.pageCount = extracted.pageCount;
  }

  const rawTitle = isRawUnreadableTitle(entry.title);
  const rawTitleHi = isRawUnreadableTitle(entry.titleHi);
  const match = classifyPdfChapterHeuristic(entry, extracted.text, extracted.pageCount);
  let matched = false;

  if (match) {
    matched = true;
    if (match.chapterNumber && !entry.chapterNumber) {
      metaPatch.chapterNumber = match.chapterNumber;
    }
    if ((match.part === 1 || match.part === 2) && !entry.part) {
      metaPatch.part = match.part;
    }
    if (match.subBook && !entry.subBook) {
      metaPatch.subBook = match.subBook;
    }
    if (rawTitle && match.title) {
      metaPatch.title = match.title;
    }
    if ((rawTitleHi || rawTitle) && (match.titleHi || match.title)) {
      metaPatch.titleHi = match.titleHi || match.title;
    }
    if (!entry.topic && match.topic) {
      metaPatch.topic = match.topic;
    }
    if (!entry.topicHi && match.topicHi) {
      metaPatch.topicHi = match.topicHi;
    }
  }

  const updated =
    Object.keys(metaPatch).length > 0
      ? updateBookPdfEntry(entry.id, metaPatch) || entry
      : entry;

  if (Object.keys(metaPatch).length > 0) {
    indexBookMetadataToNativeAi(updated, actor);
  }

  return { entry: updated, extracted, matched };
}

function saveGroundedAssetsAndIndex(
  workingEntry: BookPdfEntry,
  payload: {
    aiSummary?: string;
    keyPoints?: string[];
    mcqs?: BookPdfMcq[];
    mindMap?: BookPdfMindMap;
    diagrams?: BookPdfDiagram[];
  },
  actor: string
): BookPdfEntry {
  const saved = saveBookPdfStudyAssets(workingEntry.id, {
    aiSummary: payload.aiSummary || undefined,
    mcqs: payload.mcqs && payload.mcqs.length > 0 ? payload.mcqs : undefined,
    mindMap: payload.mindMap,
    diagrams: payload.diagrams,
    aiIndexed: true,
  });

  const nowIso = new Date().toISOString();
  setBookPdfAutoGenStatus(workingEntry.id, "ready");
  const finalEntry =
    updateBookPdfEntry(workingEntry.id, {
      aiIndexed: true,
      aiIndexedAt: nowIso,
    }) ||
    saved ||
    workingEntry;

  const answerLines: string[] = [
    `Class ${finalEntry.classId} ${finalEntry.subjectKey} (${finalEntry.medium.toUpperCase()}) — ${finalEntry.title} [${finalEntry.bookNumber}]`,
  ];
  if (finalEntry.chapterNumber) {
    answerLines.push(
      `Chapter ${finalEntry.chapterNumber}${finalEntry.part ? ` (Part ${finalEntry.part})` : ""}${finalEntry.subBook ? ` · ${finalEntry.subBook}` : ""}`
    );
  }
  if (payload.aiSummary) {
    answerLines.push("", payload.aiSummary);
  }
  if (payload.keyPoints && payload.keyPoints.length > 0) {
    answerLines.push("", "Key Points:", ...payload.keyPoints.map((pt) => `- ${pt}`));
  }

  try {
    upsertKnowledgeEntry({
      id: `bookkb_${finalEntry.id}`,
      normalizedQuery: `${finalEntry.classId} ${finalEntry.subjectKey} ${finalEntry.medium} ${finalEntry.title} ${finalEntry.titleHi || ""} ${finalEntry.topic || ""} ${finalEntry.subBook || ""}`
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim(),
      subject: finalEntry.subjectKey,
      answer: answerLines.join("\n").slice(0, 6000),
      status: "VERIFIED",
      verifiedBy: actor || "admin",
    });
  } catch (kbErr) {
    console.warn("[BookAutoStudy] Knowledge index upsert skipped:", kbErr);
  }

  return finalEntry;
}

/**
 * Ensures any book entry immediately has a complete, valid Mind Map, Diagrams, Summary, and MCQs.
 * Uses curated Class 9-12 curriculum packs and real extracted PDF text when Gemini has not populated them.
 */
export async function ensureRealPdfStudyAssets(
  entryId: string,
  actor = "system"
): Promise<BookPdfEntry | null> {
  const existing = getBookPdfById(entryId);
  if (!existing) return null;

  const hasMindMap = Boolean(existing.mindMap && existing.mindMap.branches?.length);
  const hasDiagrams = Array.isArray(existing.diagrams) && existing.diagrams.length > 0;
  const hasSummary = Boolean(existing.aiSummary && existing.aiSummary.trim().length > 10);
  const hasMcqs = Array.isArray(existing.mcqs) && existing.mcqs.length > 0;
  const needsHealTitle = isRawUnreadableTitle(existing.title) || existing.pageCount === 0;

  if (hasMindMap && hasDiagrams && hasSummary && hasMcqs && !needsHealTitle) {
    return existing;
  }

  const { entry: workingEntry, extracted } = await applyHeuristicChapterClassification(existing, actor);
  const grounded = buildRealPdfGroundedStudyAssets(workingEntry, extracted);

  return saveGroundedAssetsAndIndex(
    workingEntry,
    {
      aiSummary: hasSummary ? workingEntry.aiSummary : grounded.aiSummary,
      mindMap: hasMindMap ? workingEntry.mindMap : grounded.mindMap,
      diagrams: hasDiagrams ? workingEntry.diagrams : grounded.diagrams,
      mcqs: hasMcqs ? workingEntry.mcqs : grounded.mcqs,
    },
    actor
  );
}

/**
 * Seeds missing Mind Maps, Diagrams, Summaries & MCQs across existing library entries on startup.
 */
export async function seedMissingStudyAssetsOnStartup(): Promise<void> {
  const entries = listBookPdfEntries({ publishedOnly: false });
  for (const entry of entries) {
    const needsAny =
      !entry.mindMap?.branches?.length ||
      !Array.isArray(entry.diagrams) ||
      entry.diagrams.length === 0 ||
      !Array.isArray(entry.mcqs) ||
      entry.mcqs.length === 0 ||
      isRawUnreadableTitle(entry.title);
    if (needsAny) {
      try {
        await ensureRealPdfStudyAssets(entry.id, "system_seed");
      } catch (err) {
        console.warn(`[BookAutoStudy] Startup seed skipped for ${entry.id}:`, err);
      }
    }
  }
}

export async function runAutoStudyGeneration(
  entryId: string,
  actor: string
): Promise<{ ok: true; entry: BookPdfEntry } | { ok: false; error: string }> {
  const existing = getBookPdfById(entryId);
  if (!existing) {
    return { ok: false, error: "Book PDF not found." };
  }
  if (inFlightStudyJobs.has(entryId)) {
    // Still return ready assets if already cached while background job runs
    if (existing.mindMap?.branches?.length) {
      return { ok: true, entry: existing };
    }
    return { ok: false, error: "Study asset generation is already running for this PDF." };
  }

  inFlightStudyJobs.add(entryId);
  setBookPdfAutoGenStatus(entryId, "pending");

  try {
    const { entry: classifiedEntry, extracted } = await applyHeuristicChapterClassification(
      existing,
      actor
    );
    let workingEntry = classifiedEntry;

    const fileInfo = getBookPdfFileInfo(workingEntry.pdfFileName);
    const canTryGemini =
      Boolean(fileInfo && fs.existsSync(fileInfo.filePath)) &&
      (fileInfo?.sizeBytes || 0) <= MAX_AUTO_STUDY_PDF_BYTES;

    let aiParsed: GeneratedStudyPayload | null = null;
    let lastError = "";

    if (canTryGemini && fileInfo) {
      try {
        const ai = getAi();
        const pdfBase64 = fs.readFileSync(fileInfo.filePath).toString("base64");
        const prompt = buildAutoStudyPrompt(workingEntry);
        const models = getCandidateModels();
        let skippedQuotaCount = 0;

        for (const model of models) {
          if (isModelInQuotaCooldown(model)) {
            skippedQuotaCount += 1;
            continue;
          }
          try {
            const response = await ai.models.generateContent({
              model,
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      inlineData: {
                        mimeType: "application/pdf",
                        data: pdfBase64,
                      },
                    },
                    { text: prompt },
                  ],
                },
              ],
              config: {
                responseMimeType: "application/json",
                temperature: 0.25,
              },
            });
            const text = typeof response.text === "string" ? response.text.trim() : "";
            const parsed = text ? extractJsonObject(text) : null;
            if (parsed) {
              recordModelSuccess(model);
              aiParsed = parsed;
              break;
            }
            lastError = `Empty response from model ${model}`;
          } catch (err) {
            const kind = recordModelFailure(model, err);
            if (kind === "QUOTA_429") {
              lastError = "429 RESOURCE_EXHAUSTED";
            } else {
              lastError = summarizeGeminiError(err);
            }
          }
        }
        if (!aiParsed && !lastError && skippedQuotaCount > 0) {
          lastError = "429 RESOURCE_EXHAUSTED";
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (aiParsed) {
      const looksRawTitle = isRawUnreadableTitle(workingEntry.title);
      if (looksRawTitle || !workingEntry.chapterNumber) {
        const dCh = Number(aiParsed.detectedChapterNumber);
        const dPart = Number(aiParsed.detectedPart);
        const dTitle = String(aiParsed.detectedTitle || "").trim().slice(0, 180);
        const dTitleHi = String(aiParsed.detectedTitleHi || "").trim().slice(0, 180);
        const dSubBook = String(aiParsed.detectedSubBook || "").trim().slice(0, 100);
        const metaPatch: Parameters<typeof updateBookPdfEntry>[1] = {};
        if (Number.isFinite(dCh) && dCh > 0 && dCh < 1000 && !workingEntry.chapterNumber) {
          metaPatch.chapterNumber = Math.round(dCh);
        }
        if ((dPart === 1 || dPart === 2) && !workingEntry.part) {
          metaPatch.part = dPart;
        }
        if (dSubBook && !workingEntry.subBook) {
          metaPatch.subBook = dSubBook;
        }
        if (looksRawTitle && dTitle) {
          metaPatch.title = workingEntry.medium === "hindi" && dTitleHi ? dTitleHi : dTitle;
        }
        if ((looksRawTitle || isRawUnreadableTitle(workingEntry.titleHi)) && dTitleHi) {
          metaPatch.titleHi = dTitleHi;
        }
        if (Object.keys(metaPatch).length > 0) {
          const patched = updateBookPdfEntry(entryId, metaPatch);
          if (patched) workingEntry = patched;
        }
      }

      const aiSummary = String(aiParsed.aiSummary || "").trim().slice(0, 2000);
      const keyPoints = Array.isArray(aiParsed.keyPoints)
        ? aiParsed.keyPoints
            .map((p) => String(p || "").trim().slice(0, 300))
            .filter(Boolean)
            .slice(0, 12)
        : [];
      const mcqs = normalizeMcqs(aiParsed.mcqs, workingEntry);
      const mindMap = aiParsed.mindMap as BookPdfMindMap | undefined;
      const diagrams = Array.isArray(aiParsed.diagrams)
        ? (aiParsed.diagrams as BookPdfDiagram[])
        : undefined;

      const grounded = buildRealPdfGroundedStudyAssets(workingEntry, extracted);
      const finalEntry = saveGroundedAssetsAndIndex(
        workingEntry,
        {
          aiSummary: aiSummary || grounded.aiSummary,
          keyPoints,
          mcqs: mcqs.length > 0 ? mcqs : workingEntry.mcqs?.length ? workingEntry.mcqs : grounded.mcqs,
          mindMap: mindMap && mindMap.branches?.length ? mindMap : grounded.mindMap,
          diagrams: diagrams && diagrams.length ? diagrams : grounded.diagrams,
        },
        actor
      );
      return { ok: true, entry: finalEntry };
    }

    // Seamless curriculum + real-PDF fallback when AI is busy (503/429) or PDF > 18 MB
    if (lastError) {
      const isQuota = isQuotaExhaustedError(lastError);
      const nowMs = Date.now();
      if (!isQuota || nowMs - lastQuotaLogAt > 5 * 60 * 1000) {
        if (isQuota) lastQuotaLogAt = nowMs;
        console.info(
          `[BookAutoStudy] Using curriculum-grounded assets for ${entryId}: ${summarizeAutoStudyError(lastError)}`
        );
      }
    }
    const grounded = buildRealPdfGroundedStudyAssets(workingEntry, extracted);
    const finalEntry = saveGroundedAssetsAndIndex(
      workingEntry,
      {
        aiSummary: workingEntry.aiSummary || grounded.aiSummary,
        mcqs: workingEntry.mcqs?.length ? workingEntry.mcqs : grounded.mcqs,
        mindMap: workingEntry.mindMap?.branches?.length ? workingEntry.mindMap : grounded.mindMap,
        diagrams: workingEntry.diagrams?.length ? workingEntry.diagrams : grounded.diagrams,
      },
      actor
    );
    return { ok: true, entry: finalEntry };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setBookPdfAutoGenStatus(entryId, "error", msg.slice(0, 300));
    return { ok: false, error: msg };
  } finally {
    inFlightStudyJobs.delete(entryId);
  }
}

export async function generateMcqsForBookWithFallback(
  entryId: string,
  targetCount: number,
  actor: string
): Promise<
  | { ok: true; entry: BookPdfEntry; mcqCount: number; source: "ai" | "grounded" }
  | { ok: false; error: string }
> {
  const existing = getBookPdfById(entryId);
  if (!existing) {
    return { ok: false, error: "Book PDF not found." };
  }

  const { entry: workingEntry, extracted } = await applyHeuristicChapterClassification(
    existing,
    actor
  );
  const fileInfo = getBookPdfFileInfo(workingEntry.pdfFileName);
  const count = Math.min(25, Math.max(5, Number(targetCount) || 12));

  if (fileInfo && fs.existsSync(fileInfo.filePath) && fileInfo.sizeBytes <= MAX_AUTO_STUDY_PDF_BYTES) {
    try {
      const pdfBase64 = fs.readFileSync(fileInfo.filePath).toString("base64");
      const lang =
        workingEntry.medium === "english"
          ? "English"
          : "Hindi/English bilingual matching the textbook";
      const ai = getAi();

      for (const model of getCandidateModels()) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [
                  { inlineData: { mimeType: "application/pdf", data: pdfBase64 } },
                  {
                    text: `You are an expert NCERT / UP Board teacher. Read this real Class ${workingEntry.classId} ${workingEntry.subjectKey} textbook PDF ("${workingEntry.title}" — Topic: "${workingEntry.topic}") and generate ${count} strictly accurate, exam-ready multiple choice questions (MCQs) in ${lang}.
Return ONLY valid JSON array (no markdown fences) with this exact shape:
[
  {
    "question": "...",
    "options": ["A...", "B...", "C...", "D..."],
    "correctIndex": 0,
    "explanation": "Short clear explanation referencing the book fact.",
    "topic": "Exact chapter/topic name from the PDF"
  }
]`,
                  },
                ],
              },
            ],
            config: { responseMimeType: "application/json", temperature: 0.25 },
          });

          const rawText = String(response.text || "").trim();
          const jsonMatch = rawText.match(/\[[\s\S]*\]/);
          if (!jsonMatch) continue;
          const parsed = JSON.parse(jsonMatch[0]) as Array<{
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
            topic?: string;
          }>;
          const mcqs = normalizeMcqs(parsed, workingEntry);
          if (mcqs.length >= 2) {
            const updated = saveBookPdfMcqs(workingEntry.id, mcqs) || workingEntry;
            return { ok: true, entry: updated, mcqCount: updated.mcqs.length, source: "ai" };
          }
        } catch {
          // Try next model
        }
      }
    } catch {
      // Fall through to grounded fallback
    }
  }

  const grounded = buildRealPdfGroundedStudyAssets(workingEntry, extracted);
  const mcqsToSave =
    grounded.mcqs.length > 0
      ? grounded.mcqs
      : workingEntry.mcqs;
  const updated =
    mcqsToSave.length > 0
      ? saveBookPdfMcqs(workingEntry.id, mcqsToSave) || workingEntry
      : workingEntry;
  // Also make sure mindMap/diagrams are present while we are here
  if (!updated.mindMap?.branches?.length) {
    saveBookPdfStudyAssets(updated.id, {
      aiSummary: updated.aiSummary || grounded.aiSummary,
      mindMap: grounded.mindMap,
      diagrams: grounded.diagrams,
      aiIndexed: true,
    });
  }
  const refreshed = getBookPdfById(workingEntry.id) || updated;
  return {
    ok: true,
    entry: refreshed,
    mcqCount: refreshed.mcqs.length,
    source: "grounded",
  };
}

export function triggerAutoStudyGeneration(entryId: string, actor: string): void {
  if (!entryId || inFlightStudyJobs.has(entryId)) return;
  setBookPdfAutoGenStatus(entryId, "pending");
  setImmediate(() => {
    void runAutoStudyGeneration(entryId, actor).catch((err) => {
      console.warn(`[BookAutoStudy] Background generation failed for ${entryId}:`, err);
    });
  });
}

export function triggerMissingStudyAssets(
  actor: string,
  filters?: { classId?: string; subjectKey?: string; medium?: string }
): string[] {
  const entries = listBookPdfEntries(filters as Parameters<typeof listBookPdfEntries>[0]);
  const queued: string[] = [];
  for (const entry of entries) {
    const needsMcqs = !Array.isArray(entry.mcqs) || entry.mcqs.length === 0;
    const needsMindMap = !entry.mindMap || !entry.mindMap.branches?.length;
    const needsDiagrams = !Array.isArray(entry.diagrams) || entry.diagrams.length === 0;
    const isBusy = inFlightStudyJobs.has(entry.id);
    if (!isBusy && (needsMcqs || needsMindMap || needsDiagrams)) {
      queued.push(entry.id);
    }
  }

  if (queued.length > 0) {
    for (const id of queued) {
      setBookPdfAutoGenStatus(id, "pending");
    }
    setImmediate(() => {
      void (async () => {
        for (const id of queued) {
          await runAutoStudyGeneration(id, actor);
        }
      })().catch((err) => {
        console.warn("[BookAutoStudy] Batch generation error:", err);
      });
    });
  }

  return queued;
}

/**
 * Synchronously indexes book metadata/summary into Native AI knowledge base
 * immediately on upload or metadata edit so AI sees every PDF right away.
 */
export function indexBookMetadataToNativeAi(
  entry: BookPdfEntry,
  actor: string
): BookPdfEntry {
  const nowIso = new Date().toISOString();
  const lines: string[] = [
    `Class ${entry.classId} ${entry.subjectKey} (${entry.medium.toUpperCase()}) — ${entry.title}${entry.titleHi && entry.titleHi !== entry.title ? ` (${entry.titleHi})` : ""} [${entry.bookNumber}]`,
  ];
  if (entry.subBook) lines.push(`Book: ${entry.subBook}`);
  if (entry.part) lines.push(`Part: ${entry.part}`);
  if (entry.chapterNumber) lines.push(`Chapter: ${entry.chapterNumber}`);
  if (entry.author) lines.push(`Author: ${entry.author}`);
  if (entry.topic) lines.push(`Topic: ${entry.topic}`);
  if (entry.description) lines.push("", entry.description);
  if (entry.aiSummary) lines.push("", entry.aiSummary);
  if (entry.mindMap?.branches?.length) {
    lines.push("", "Key Topics:");
    for (const b of entry.mindMap.branches.slice(0, 8)) {
      lines.push(`- ${b.title}: ${(b.points || []).slice(0, 4).join("; ")}`);
    }
  }

  try {
    upsertKnowledgeEntry({
      id: `bookkb_${entry.id}`,
      normalizedQuery: [
        entry.classId,
        entry.subjectKey,
        entry.medium,
        entry.title,
        entry.titleHi,
        entry.topic,
        entry.topicHi,
        entry.subBook,
        entry.chapterNumber ? `chapter ${entry.chapterNumber}` : "",
        entry.part ? `part ${entry.part}` : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim(),
      subject: entry.subjectKey,
      answer: lines.join("\n").slice(0, 6000),
      status: "VERIFIED",
      verifiedBy: actor || "admin",
    });
  } catch (err) {
    console.warn("[BookAutoStudy] indexBookMetadataToNativeAi skipped:", err);
  }

  return (
    updateBookPdfEntry(entry.id, {
      aiIndexed: true,
      aiIndexedAt: nowIso,
    }) || {
      ...entry,
      aiIndexed: true,
      aiIndexedAt: nowIso,
    }
  );
}

function parseMetadataFromFilename(entry: BookPdfEntry): {
  title?: string;
  titleHi?: string;
  chapterNumber?: number;
  part?: number;
} {
  const source = `${entry.pdfOriginalName || ""} ${entry.title || ""}`;
  let part: number | undefined;
  const partMatch = source.match(/(?:part|bhag|भाग|खण्ड|खंड)[\s_-]*([12])/i);
  if (partMatch) {
    part = Number(partMatch[1]);
  }
  let chapterNumber: number | undefined;
  const chMatch = source.match(/(?:chapter|ch|अध्याय|पाठ)[\s_.-]*(\d{1,3})/i);
  if (chMatch) {
    chapterNumber = Number(chMatch[1]);
  } else {
    const tailNum = (entry.pdfOriginalName || "").replace(/\.pdf$/i, "").match(/[-_\s](\d{1,2})$/);
    if (tailNum) {
      chapterNumber = Number(tailNum[1]);
    }
  }
  const isAnswer = /ans|answer|uttar|उत्तरमाला/i.test(source);
  if (isAnswer) {
    return {
      part,
      chapterNumber: 999,
      title: part ? `भाग ${part} — उत्तरमाला (Answer Key)` : "उत्तरमाला (Answer Key)",
      titleHi: part ? `भाग ${part} — उत्तरमाला (Answer Key)` : "उत्तरमाला (Answer Key)",
    };
  }
  if (chapterNumber) {
    const baseClean = (entry.title || "")
      .replace(/डाउनलोड|एनसीईआरटी|किताबें|बुक|pdf/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const cleanTitle =
      baseClean.length > 3 &&
      !isRawUnreadableTitle(baseClean) &&
      !/ncert|class\s*\d+/i.test(baseClean)
        ? baseClean
        : part
          ? `भाग ${part} — अध्याय ${chapterNumber}`
          : `अध्याय ${chapterNumber}`;
    return {
      part,
      chapterNumber,
      title: cleanTitle,
      titleHi: part ? `भाग ${part} — अध्याय ${chapterNumber}` : `अध्याय ${chapterNumber}`,
    };
  }
  return { part };
}

export async function autoRenameBookPdf(
  entryId: string,
  actor: string
): Promise<{ ok: true; entry: BookPdfEntry; source: "ai" | "filename" | "heuristic" } | { ok: false; error: string }> {
  const existing = getBookPdfById(entryId);
  if (!existing) {
    return { ok: false, error: "Book PDF not found." };
  }

  // Step 1: Deterministic PDF text + Krutidev + NCERT code classifier (zero quota, super fast)
  const { entry: heuristicEntry, matched } = await applyHeuristicChapterClassification(
    existing,
    actor
  );
  if (matched && !isRawUnreadableTitle(heuristicEntry.title)) {
    return { ok: true, entry: heuristicEntry, source: "heuristic" };
  }

  // Step 2: Gemini PDF inspection fallback when deterministic classifier didn't match a curated pack
  const fileInfo = getBookPdfFileInfo(heuristicEntry.pdfFileName);
  if (fileInfo && fs.existsSync(fileInfo.filePath) && fileInfo.sizeBytes <= MAX_AUTO_STUDY_PDF_BYTES) {
    try {
      const ai = getAi();
      const pdfBase64 = fs.readFileSync(fileInfo.filePath).toString("base64");
      const prompt = [
        "Inspect the opening pages of this NCERT/school textbook PDF and extract its EXACT metadata.",
        `Current filename: "${heuristicEntry.pdfOriginalName}", Class: ${heuristicEntry.classId}, Subject: ${heuristicEntry.subjectKey}, Medium: ${heuristicEntry.medium}.`,
        "Return ONLY one valid JSON object (no markdown fences):",
        `{
  "detectedChapterNumber": 1,
  "detectedTitle": "Clean English title (e.g. Relations and Functions)",
  "detectedTitleHi": "Clean Hindi title (e.g. संबंध एवं फलन)",
  "detectedPart": 1,
  "detectedSubBook": "Sub-book name if shown (optional)"
}`,
      ].join("\n");

      for (const model of getCandidateModels()) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [
                  { inlineData: { mimeType: "application/pdf", data: pdfBase64 } },
                  { text: prompt },
                ],
              },
            ],
            config: { responseMimeType: "application/json", temperature: 0.1 },
          });
          const raw = typeof response.text === "string" ? response.text.trim() : "";
          const parsed = raw ? extractJsonObject(raw) : null;
          if (parsed && (parsed.detectedTitle || parsed.detectedTitleHi || parsed.detectedChapterNumber)) {
            const dCh = Number(parsed.detectedChapterNumber);
            const dPart = Number(parsed.detectedPart);
            const dTitle = String(parsed.detectedTitle || "").trim().slice(0, 180);
            const dTitleHi = String(parsed.detectedTitleHi || "").trim().slice(0, 180);
            const updated = updateBookPdfEntry(entryId, {
              chapterNumber:
                Number.isFinite(dCh) && dCh > 0 ? Math.round(dCh) : heuristicEntry.chapterNumber,
              part: dPart === 1 || dPart === 2 ? dPart : heuristicEntry.part,
              title:
                (heuristicEntry.medium === "hindi" && dTitleHi ? dTitleHi : dTitle) ||
                heuristicEntry.title,
              titleHi: dTitleHi || heuristicEntry.titleHi,
              subBook:
                String(parsed.detectedSubBook || "").trim().slice(0, 100) ||
                heuristicEntry.subBook,
            });
            if (updated) {
              const indexed = indexBookMetadataToNativeAi(updated, actor);
              return { ok: true, entry: indexed, source: "ai" };
            }
          }
        } catch {
          // try next model
        }
      }
    } catch (err) {
      console.warn("[BookAutoStudy] autoRenameBookPdf AI fallback:", err);
    }
  }

  // Step 3: Filename heuristic fallback
  const parsed = parseMetadataFromFilename(heuristicEntry);
  const patch: Parameters<typeof updateBookPdfEntry>[1] = {};
  if (parsed.chapterNumber) patch.chapterNumber = parsed.chapterNumber;
  if (parsed.part) patch.part = parsed.part;
  if (parsed.title && isRawUnreadableTitle(heuristicEntry.title)) patch.title = parsed.title;
  if (parsed.titleHi && isRawUnreadableTitle(heuristicEntry.titleHi)) patch.titleHi = parsed.titleHi;
  const updated =
    Object.keys(patch).length > 0
      ? updateBookPdfEntry(entryId, patch) || heuristicEntry
      : heuristicEntry;
  const indexed = indexBookMetadataToNativeAi(updated, actor);
  return { ok: true, entry: indexed, source: "filename" };
}
