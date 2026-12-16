import "dotenv/config";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { Modality, ThinkingLevel, type LiveServerMessage } from "@google/genai";
import {
  TEXT_MODEL,
  FALLBACK_TEXT_MODEL,
  LIVE_MODEL,
  sanitizeLanguageLabel,
  getAi,
  getLiveAi,
  getPreferredTextModels,
  markModelResult,
  formatGeminiError,
  checkApiHealth,
  solveFromImage,
  summarizeNotes,
  summarizeFromImage,
  askVoiceAssistant,
  generateQuiz,
  generateMixedQuiz,
  generateAutoStudyPlan,
  askDoubtTeacherStyle,
  translateText,
  translateTextDetailed,
  translateImageText,
  translateUiTextBatch,
  detectCameraHandGesture,
  generateSpeech,
  generateVoiceExplanation,
  analyzePerformance,
  generateImageUrl,
  generateStudyDiagram,
  extractOwnerKnowledgeFact,
  fetchLiveCurrentAffairs,
  getCurrentDateLabel,
  getCoreIdentityInstruction,
  shouldAttachLiveSearch,
  normalizeNirajHindiSpelling,
  type ChatHistoryTurn,
} from "./server/gemini.ts";
import { synthesizeNeuralPersonaWav } from "./server/neuralTts.ts";
import {
  INDIA_2026_KNOWLEDGE_BASE,
  NIRAJ_CREATOR_FAMILY_KB,
  STRICT_CONCISE_ANSWERING_RULES,
} from "./server/knowledgeBase.ts";
import {
  applyOptimisticKnowledgeUpdate,
  getCustomKnowledgeFacts,
  getCustomKnowledgePromptSection,
  invalidateCustomKnowledgeCache,
} from "./server/customKnowledge.ts";
import {
  enforceServerPlanAndCredits,
  getServerSubscriptionStatus,
  getPaymentGatewayStatus,
  invalidateSubscriptionCache,
  isVerifiedDeveloperEmail,
  verifyFirebaseIdToken,
  verifyRazorpaySignature,
} from "./server/subscriptionService.ts";
import {
  ADMIN_EMAILS_SET,
  savePaymentProofFile,
  readPaymentProofFile,
  saveOfficialQrImage,
  readOfficialQrImage,
  saveFounderSignatureImage,
  readFounderSignatureImage,
  saveGuestAvatarImage,
  readGuestAvatarImage,
  deleteGuestAvatarImage,
  saveUserAvatarImage,
  readUserAvatarImage,
  deleteUserAvatarImage,
} from "./server/paymentStorage.ts";
import {
  verifyAdminCredentials,
  updateAdminCredentials,
  issueAdminToken,
  verifyAdminToken,
  requireAdminAuth,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
  upsertUserRecord,
  getAdminDashboardData,
  getAdminUserById,
  getAdminMeta,
  type AdminAuthedRequest,
} from "./server/admin.ts";
import {
  makeTtsCacheKey,
  getCachedTts,
  setCachedTts,
  clearTtsCache,
  recordVoiceRequest,
  recordVoiceSuccess,
  recordVoiceFallback,
  recordVoiceError,
  saveFounderSampleFromDataUrl,
  deleteFounderSample,
  getFounderSampleBuffer,
  getVoiceTelemetrySnapshot,
} from "./server/voiceStudio.ts";
import { registerLeaderboardRewardsRoutes } from "./server/leaderboardRewardsRoutes.ts";
import { leaderboardRewardsEngine } from "./server/leaderboardRewardsEngine.ts";
import { COLLEGE_INFO, VARANASI_ADMIN_INFO } from "./src/constants.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "15mb" }));

function isNonEmptyString(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

function sanitizeHistory(raw: unknown): ChatHistoryTurn[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (item): item is ChatHistoryTurn =>
        Boolean(item && typeof item === "object" && typeof (item as any).text === "string")
    )
    .slice(-14)
    .map((item) => ({
      role: item.role === "user" ? "user" : "model",
      text: item.text.slice(0, 2000),
    }));
}

// --- Membership, Subscriptions & Honest Payment Gateway Routes ---

app.get("/api/subscriptions/gateway-status", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getPaymentGatewayStatus());
});

app.get("/api/subscriptions/status", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const state = await getServerSubscriptionStatus(req);
    res.json({
      planId: state.planId,
      planConfig: state.planConfig,
      subscription: state.subscription,
      credits: state.credits,
      isAuthenticated: state.identity.isAuthenticated,
      email: state.identity.email,
      gateway: getPaymentGatewayStatus(),
    });
  } catch {
    res.status(500).json({ error: "Unable to load subscription status right now." });
  }
});

app.post("/api/subscriptions/refresh", (_req, res) => {
  invalidateSubscriptionCache();
  res.json({ ok: true });
});

app.post("/api/subscriptions/checkout", async (req, res) => {
  try {
    const state = await getServerSubscriptionStatus(req);
    if (!state.identity.isAuthenticated || !state.identity.uid) {
      res.status(401).json({
        ok: false,
        error: "Please sign in with Google first to upgrade to Plus or Pro.",
      });
      return;
    }

    const { planId, billingCycle, couponDiscountPercent } = req.body ?? {};
    if (planId !== "plus" && planId !== "pro") {
      res.status(400).json({ ok: false, error: "Invalid paid plan selected." });
      return;
    }
    const cycle = billingCycle === "yearly" ? "yearly" : "monthly";
    const targetPlan = state.plans[planId];
    const basePrice = cycle === "yearly" ? targetPlan.yearlyPriceInr : targetPlan.monthlyPriceInr;
    const safeDiscount =
      typeof couponDiscountPercent === "number" &&
      couponDiscountPercent >= 0 &&
      couponDiscountPercent <= 90
        ? Math.floor(couponDiscountPercent)
        : 0;
    const amountInr = Math.max(1, Math.round(basePrice * (1 - safeDiscount / 100)));

    const gateway = getPaymentGatewayStatus();
    if (!gateway.configured) {
      res.status(200).json({
        ok: false,
        gatewayConfigured: false,
        provider: null,
        amountInr,
        planId,
        billingCycle: cycle,
        requiredEnvVars: gateway.requiredEnvVars,
        message: gateway.message,
      });
      return;
    }

    if (gateway.provider === "razorpay") {
      const keyId = process.env.RAZORPAY_KEY_ID!.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET!.trim();
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountInr * 100,
          currency: "INR",
          receipt: `ns_${planId}_${state.identity.uid.slice(0, 10)}_${Date.now()}`,
          notes: {
            uid: state.identity.uid,
            email: state.identity.email || "",
            planId,
            billingCycle: cycle,
          },
        }),
      });
      const orderData = await orderResp.json().catch(() => ({}));
      if (!orderResp.ok || !orderData?.id) {
        res.status(502).json({
          ok: false,
          gatewayConfigured: true,
          error: orderData?.error?.description || "Unable to create Razorpay payment order.",
        });
        return;
      }
      res.json({
        ok: true,
        gatewayConfigured: true,
        provider: "razorpay",
        keyId,
        orderId: orderData.id,
        amountInr,
        amountPaise: orderData.amount,
        currency: "INR",
        planId,
        billingCycle: cycle,
      });
      return;
    }

    res.status(200).json({
      ok: false,
      gatewayConfigured: false,
      provider: gateway.provider,
      amountInr,
      planId,
      billingCycle: cycle,
      requiredEnvVars: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
      message:
        "Stripe secret detected, but Razorpay Indian UPI/Card checkout keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are recommended for INR plans.",
    });
  } catch (err) {
    console.error("Checkout error:", err);
    res.status(500).json({ ok: false, error: "Checkout initialization failed. Please try again." });
  }
});

app.post("/api/subscriptions/verify-payment", async (req, res) => {
  try {
    const state = await getServerSubscriptionStatus(req);
    if (!state.identity.isAuthenticated || !state.identity.uid) {
      res.status(401).json({ ok: false, error: "Authentication required." });
      return;
    }
    const { orderId, paymentId, signature } = req.body ?? {};
    if (!isNonEmptyString(orderId) || !isNonEmptyString(paymentId) || !isNonEmptyString(signature)) {
      res.status(400).json({ ok: false, error: "Missing payment verification fields." });
      return;
    }
    const valid = verifyRazorpaySignature(orderId.trim(), paymentId.trim(), signature.trim());
    if (!valid) {
      res.status(400).json({ ok: false, error: "Payment signature verification failed." });
      return;
    }
    invalidateSubscriptionCache();
    res.json({
      ok: true,
      verified: true,
      paymentId: paymentId.trim(),
      orderId: orderId.trim(),
      message:
        "Payment signature verified! Your Admin/Webhook confirmation activates your subscription record.",
    });
  } catch {
    res.status(500).json({ ok: false, error: "Unable to verify payment signature." });
  }
});

// --- Manual UPI Payment Proof & Official QR Secure Storage Routes ---

app.post("/api/payments/upload-proof", async (req, res) => {
  try {
    const state = await getServerSubscriptionStatus(req);
    if (!state.identity.isAuthenticated || !state.identity.uid) {
      res.status(401).json({ ok: false, error: "Please sign in with Google to upload payment proof." });
      return;
    }
    const { imageData } = req.body ?? {};
    if (!isNonEmptyString(imageData)) {
      res.status(400).json({ ok: false, error: "Payment screenshot image is required." });
      return;
    }
    const saved = savePaymentProofFile(state.identity.uid, imageData);
    res.json({ ok: true, ...saved });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save payment screenshot.",
    });
  }
});

app.get("/api/payments/proof/:filename", async (req, res) => {
  try {
    // Allow token via Authorization header OR ?token= for direct <img> rendering in Admin/User panel
    const queryToken = typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (queryToken && !req.headers.authorization) {
      req.headers.authorization = `Bearer ${queryToken}`;
    }
    const state = await getServerSubscriptionStatus(req);
    if (!state.identity.isAuthenticated || !state.identity.uid) {
      res.status(401).json({ error: "Authentication required to view payment proofs." });
      return;
    }
    const file = readPaymentProofFile(String(req.params.filename || ""));
    if (!file) {
      res.status(404).json({ error: "Payment proof not found." });
      return;
    }
    const isAdminUser = Boolean(
      state.identity.email && ADMIN_EMAILS_SET.has(state.identity.email.toLowerCase())
    );
    const requesterSafeUid = state.identity.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 36);
    if (!isAdminUser && requesterSafeUid !== file.ownerUidPrefix) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(file.buffer);
  } catch {
    res.status(500).json({ error: "Failed to load payment proof." });
  }
});

app.post("/api/payments/upload-qr", async (req, res) => {
  try {
    const state = await getServerSubscriptionStatus(req);
    const email = (state.identity.email || "").toLowerCase();
    if (!state.identity.isAuthenticated || !ADMIN_EMAILS_SET.has(email)) {
      res.status(403).json({ ok: false, error: "Only verified Admin can update the official UPI QR code." });
      return;
    }
    const { imageData } = req.body ?? {};
    if (!isNonEmptyString(imageData)) {
      res.status(400).json({ ok: false, error: "QR image file is required." });
      return;
    }
    const saved = saveOfficialQrImage(imageData);
    res.json({ ok: true, ...saved });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save official QR code.",
    });
  }
});

app.get("/api/payments/qr-image", (_req, res) => {
  const file = readOfficialQrImage();
  if (!file) {
    res.status(404).json({ error: "No custom QR uploaded." });
    return;
  }
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "no-cache");
  res.send(file.buffer);
});

// --- Certificate Founder Signature Upload & Retrieval Routes ---

app.post("/api/certificates/upload-signature", async (req, res) => {
  try {
    const state = await getServerSubscriptionStatus(req);
    const email = (state.identity.email || "").toLowerCase();
    if (!state.identity.isAuthenticated || !ADMIN_EMAILS_SET.has(email)) {
      res.status(403).json({
        ok: false,
        error: "Only verified Admin can update the official founder signature.",
      });
      return;
    }
    const { imageData } = req.body ?? {};
    if (!isNonEmptyString(imageData)) {
      res.status(400).json({ ok: false, error: "Signature image file is required." });
      return;
    }
    const saved = saveFounderSignatureImage(imageData);
    res.json({ ok: true, ...saved });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save founder signature.",
    });
  }
});

app.get("/api/certificates/signature", (_req, res) => {
  const file = readFounderSignatureImage();
  if (!file) {
    res.status(404).json({ error: "No custom founder signature uploaded." });
    return;
  }
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "no-cache");
  res.send(file.buffer);
});

// --- Owner Knowledge Cache Refresh & Extraction ---

app.post("/api/knowledge/refresh", async (req, res) => {
  try {
    invalidateCustomKnowledgeCache();
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (token && token.length >= 20 && token.length <= 4096) {
      const verified = await verifyFirebaseIdToken(token).catch(() => null);
      if (verified && isVerifiedDeveloperEmail(verified.email, verified.emailVerified)) {
        const { fact, removeIds } = req.body ?? {};
        if (fact && typeof fact.topic === "string" && typeof fact.answer === "string") {
          applyOptimisticKnowledgeUpdate(
            {
              id: typeof fact.id === "string" ? fact.id : undefined,
              topic: fact.topic,
              answer: fact.answer,
              taughtByEmail: String(verified.email || "").toLowerCase(),
            },
            Array.isArray(removeIds) ? removeIds.filter((x: unknown) => typeof x === "string") : undefined
          );
        }
      }
    }
    // Eagerly warm fresh Firestore knowledge so the very next query from ANY user/phone gets it immediately
    await getCustomKnowledgeFacts(true).catch(() => {});
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

app.post("/api/gemini/extract-knowledge", async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token || token.length < 20 || token.length > 4096) {
      res.status(401).json({ error: "Verified Developer sign-in is required." });
      return;
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !isVerifiedDeveloperEmail(verified.email, verified.emailVerified)) {
      res.status(403).json({
        error: "Only verified Developer accounts can update AI system knowledge.",
      });
      return;
    }

    const { message, history, existingFacts } = req.body ?? {};
    if (!isNonEmptyString(message)) {
      res.status(400).json({ error: "Message is required." });
      return;
    }
    const sanitizedExisting = Array.isArray(existingFacts)
      ? existingFacts
          .slice(0, 60)
          .filter((f: any) => f && typeof f.id === "string" && typeof f.topic === "string")
          .map((f: any) => ({
            id: String(f.id).slice(0, 80),
            topic: String(f.topic).slice(0, 160),
            answer: String(f.answer || "").slice(0, 300),
          }))
      : [];
    const extracted = await extractOwnerKnowledgeFact(
      message,
      sanitizeHistory(history),
      sanitizedExisting
    );
    res.json(extracted);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

// --- Gemini REST API Endpoints ---

app.get("/api/gemini/health", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const result = await checkApiHealth();
    res.json(result);
  } catch (error) {
    const { message } = formatGeminiError(error);
    res.json({ connected: false, status: "error", error: message });
  }
});

app.post("/api/gemini/solve-image", async (req, res) => {
  try {
    const { image, language, subjectMode } = req.body ?? {};
    if (!isNonEmptyString(image)) {
      res.status(400).json({ error: "Image data is required." });
      return;
    }
    const isAdvancedSolver =
      typeof subjectMode === "string" &&
      (subjectMode.toLowerCase() === "math" || subjectMode.toLowerCase() === "science");
    const gate = await enforceServerPlanAndCredits(req, {
      action: isAdvancedSolver ? "advancedSolver" : "scanSolve",
      requiredFeature: "scanSolve",
      isScan: true,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const text = await solveFromImage(
      image,
      sanitizeLanguageLabel(language, "Hinglish"),
      sanitizeLanguageLabel(subjectMode, "auto")
    );
    res.json({ text, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/summarize", async (req, res) => {
  try {
    const { text, mode, language } = req.body ?? {};
    if (!isNonEmptyString(text)) {
      res.status(400).json({ error: "Notes text is required." });
      return;
    }
    const advancedModes = new Set(["detailed", "exam_notes", "qa_notes", "revision", "chapter_summary", "definitions", "formulas"]);
    const needsAdvanced = typeof mode === "string" && advancedModes.has(mode);
    const gate = await enforceServerPlanAndCredits(req, {
      action: "summarize",
      requiredFeature: needsAdvanced ? "advancedSummary" : "summaryGenerator",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const summary = await summarizeNotes(
      text,
      typeof mode === "string" ? mode : "bullets",
      sanitizeLanguageLabel(language, "Hinglish")
    );
    res.json({ text: summary, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/summarize-image", async (req, res) => {
  try {
    const { image, mode, language } = req.body ?? {};
    if (!isNonEmptyString(image)) {
      res.status(400).json({ error: "Image data is required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "summarize",
      requiredFeature: "scanSolve",
      isScan: true,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const summary = await summarizeFromImage(
      image,
      typeof mode === "string" ? mode : "bullets",
      sanitizeLanguageLabel(language, "Hinglish")
    );
    res.json({ text: summary, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/voice-assistant", async (req, res) => {
  try {
    const { query, history, language, memoryContext } = req.body ?? {};
    if (!isNonEmptyString(query)) {
      res.status(400).json({ error: "Query is required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "aiTeacher",
      requiredFeature: "aiTeacher",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const isDev = isVerifiedDeveloperEmail(
      gate.identity.email,
      gate.identity.emailVerified
    );
    const text = await askVoiceAssistant(
      query,
      sanitizeHistory(history),
      sanitizeLanguageLabel(language, "auto"),
      typeof memoryContext === "string" ? memoryContext.slice(0, 3600) : undefined,
      isDev
    );
    res.json({ text, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/quiz", async (req, res) => {
  try {
    const { topic, count, studentClass, previousQuestions, difficulty, language } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Topic is required." });
      return;
    }
    const requestedCount = typeof count === "number" ? Math.max(1, Math.min(20, Math.floor(count))) : 5;
    const gate = await enforceServerPlanAndCredits(req, {
      action: "quizGenerate",
      requiredFeature: "basicQuiz",
      isQuiz: true,
      requestedQuizCount: requestedCount,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const safePrev = Array.isArray(previousQuestions)
      ? previousQuestions.filter((q): q is string => typeof q === "string").slice(-20)
      : undefined;
    const questions = await generateQuiz(
      topic,
      requestedCount,
      typeof studentClass === "string" ? studentClass : undefined,
      safePrev,
      typeof difficulty === "string" ? difficulty : "medium",
      sanitizeLanguageLabel(language, "Bilingual")
    );
    res.json({ questions, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/mixed-quiz", async (req, res) => {
  try {
    const { type, studentClass, previousQuestions, count, difficulty, language } = req.body ?? {};
    if (!isNonEmptyString(type)) {
      res.status(400).json({ error: "Quiz type is required." });
      return;
    }
    const requestedCount = typeof count === "number" ? Math.max(1, Math.min(20, Math.floor(count))) : 5;
    const gate = await enforceServerPlanAndCredits(req, {
      action: "quizGenerate",
      requiredFeature: "basicQuiz",
      isQuiz: true,
      requestedQuizCount: requestedCount,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const safePrev = Array.isArray(previousQuestions)
      ? previousQuestions.filter((q): q is string => typeof q === "string").slice(-20)
      : undefined;
    const questions = await generateMixedQuiz(
      type,
      typeof studentClass === "string" ? studentClass : undefined,
      safePrev,
      requestedCount,
      typeof difficulty === "string" ? difficulty : "medium",
      sanitizeLanguageLabel(language, "Bilingual")
    );
    res.json({ questions, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/live-current-affairs", async (req, res) => {
  try {
    const { mode, category, language, count } = req.body ?? {};
    const validModes = new Set(["daily_ca", "daily_gk", "weekly", "monthly", "facts", "exam_special", "category"]);
    const safeMode = typeof mode === "string" && validModes.has(mode) ? (mode as any) : "daily_ca";
    const needsAdvancedCa = safeMode === "weekly" || safeMode === "monthly" || safeMode === "exam_special";

    const gate = await enforceServerPlanAndCredits(req, {
      action: "liveCurrentAffairs",
      requiredFeature: needsAdvancedCa ? "advancedCurrentAffairs" : "basicGk",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }

    const result = await fetchLiveCurrentAffairs({
      mode: safeMode,
      category: typeof category === "string" ? category : undefined,
      language: sanitizeLanguageLabel(language, "Bilingual"),
      count: typeof count === "number" ? count : 8,
    });
    res.json({ ...result, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/auto-study-plan", async (req, res) => {
  try {
    const { history } = req.body ?? {};
    const plan = await generateAutoStudyPlan(Array.isArray(history) ? history : []);
    res.json({ plan });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/doubt", async (req, res) => {
  try {
    const { question, image, language, history, memoryContext } = req.body ?? {};
    if (!isNonEmptyString(question) && !isNonEmptyString(image)) {
      res.status(400).json({ error: "A question or image is required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: isNonEmptyString(image) ? "scanSolve" : "aiTeacher",
      requiredFeature: isNonEmptyString(image) ? "scanSolve" : "aiTeacher",
      isScan: isNonEmptyString(image),
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const isDev = isVerifiedDeveloperEmail(
      gate.identity.email,
      gate.identity.emailVerified
    );
    const text = await askDoubtTeacherStyle(
      typeof question === "string" ? question : "",
      typeof image === "string" ? image : undefined,
      sanitizeLanguageLabel(language, "Hinglish"),
      sanitizeHistory(history),
      typeof memoryContext === "string" ? memoryContext.slice(0, 3600) : undefined,
      isDev
    );
    res.json({ text, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

const PAYMENT_BANNER_CANONICAL_EN =
  "Your payment screenshot has been submitted! Verification is in progress. If your payment details are valid, your upgraded plan will be activated within 24 hours.";
const paymentBannerTranslationCache = new Map<string, string>();

app.post("/api/translate-payment-banner", async (req, res) => {
  try {
    const { targetLanguage } = req.body ?? {};
    const safeLang = sanitizeLanguageLabel(targetLanguage, "English");
    const cacheKey = safeLang.toLowerCase();
    if (cacheKey === "english") {
      res.json({ text: PAYMENT_BANNER_CANONICAL_EN });
      return;
    }
    const cached = paymentBannerTranslationCache.get(cacheKey);
    if (cached) {
      res.json({ text: cached });
      return;
    }
    const translated = await translateText(PAYMENT_BANNER_CANONICAL_EN, safeLang, "English");
    const cleanText = String(translated || "").trim() || PAYMENT_BANNER_CANONICAL_EN;
    paymentBannerTranslationCache.set(cacheKey, cleanText);
    res.json({ text: cleanText });
  } catch {
    res.json({ text: PAYMENT_BANNER_CANONICAL_EN });
  }
});

app.post("/api/gemini/translate", async (req, res) => {
  try {
    const { text, targetLanguage, sourceLanguage, tone, detailed } = req.body ?? {};
    if (!isNonEmptyString(text) || !isNonEmptyString(targetLanguage)) {
      res.status(400).json({ error: "Text and target language are required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "translate",
      requiredFeature: "translation",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const isPaidPlusOrPro = gate.credits.planId === "plus" || gate.credits.planId === "pro";
    const isProMember = gate.credits.planId === "pro";
    const rawTone = typeof tone === "string" ? tone.trim().toLowerCase() : "natural";
    const safeTone = !isPaidPlusOrPro
      ? "natural"
      : rawTone === "academic" && !isProMember
        ? "formal"
        : rawTone === "simple" || rawTone === "formal" || rawTone === "academic"
          ? rawTone
          : "natural";
    const includeExamples = isPaidPlusOrPro && safeTone !== "natural";

    if (detailed || safeTone !== "natural") {
      const result = await translateTextDetailed(
        text,
        targetLanguage,
        typeof sourceLanguage === "string" ? sourceLanguage : undefined,
        safeTone,
        includeExamples
      );
      res.json({
        text: result.translatedText,
        detectedLanguage: result.detectedLanguage,
        transliteration: result.transliteration || "",
        examples: includeExamples ? result.examples || [] : [],
        credits: gate.credits,
      });
      return;
    }
    const translated = await translateText(
      text,
      targetLanguage,
      typeof sourceLanguage === "string" ? sourceLanguage : undefined
    );
    res.json({ text: translated, examples: [], credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/translate-image", async (req, res) => {
  try {
    const { image, targetLanguage, sourceLanguage, tone } = req.body ?? {};
    if (!isNonEmptyString(image) || !isNonEmptyString(targetLanguage)) {
      res.status(400).json({ error: "Photo and target language are required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "translate",
      requiredFeature: "translation",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const isPaidPlusOrPro = gate.credits.planId === "plus" || gate.credits.planId === "pro";
    const isProMember = gate.credits.planId === "pro";
    const rawTone = typeof tone === "string" ? tone.trim().toLowerCase() : "natural";
    const safeTone = !isPaidPlusOrPro
      ? "natural"
      : rawTone === "academic" && !isProMember
        ? "formal"
        : rawTone === "simple" || rawTone === "formal" || rawTone === "academic"
          ? rawTone
          : "natural";
    const includeExamples = isPaidPlusOrPro && safeTone !== "natural";

    const result = await translateImageText(
      image,
      targetLanguage,
      typeof sourceLanguage === "string" ? sourceLanguage : undefined,
      safeTone,
      includeExamples
    );
    res.json({
      extractedText: result.extractedText,
      translatedText: result.translatedText,
      detectedLanguage: result.detectedLanguage,
      transliteration: result.transliteration || "",
      examples: includeExamples ? result.examples || [] : [],
      credits: gate.credits,
    });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/detect-gesture", async (req, res) => {
  try {
    const {
      image,
      previousImage,
      olderImage,
      isAiSpeaking,
      language,
      lastExpression,
      customGestures,
    } = req.body ?? {};
    if (!isNonEmptyString(image)) {
      res.json({
        gesture: "none",
        category: "none",
        detectedSignals: [],
        faceTracked: false,
        expression: "neutral",
        eyeState: "normal",
        bodyPosture: "neutral",
        confidence: 0,
        shouldRespond: false,
        labelHi: "",
        labelEn: "",
        replyHi: "",
        replyEn: "",
      });
      return;
    }
    const sanitizedCustom = Array.isArray(customGestures)
      ? customGestures
          .filter(
            (g: any) =>
              g &&
              typeof g.id === "string" &&
              typeof g.name === "string" &&
              typeof g.description === "string"
          )
          .slice(0, 12)
          .map((g: any) => ({
            id: String(g.id).trim().slice(0, 60),
            name: String(g.name).trim().slice(0, 60),
            description: String(g.description).trim().slice(0, 200),
            replyHi: typeof g.replyHi === "string" ? g.replyHi.trim().slice(0, 160) : "",
            replyEn: typeof g.replyEn === "string" ? g.replyEn.trim().slice(0, 160) : "",
          }))
      : undefined;

    const result = await detectCameraHandGesture(
      image,
      typeof previousImage === "string" ? previousImage : undefined,
      Boolean(isAiSpeaking),
      {
        olderBase64Jpeg: typeof olderImage === "string" ? olderImage : undefined,
        language: typeof language === "string" ? language.trim().slice(0, 40) : undefined,
        lastExpression:
          typeof lastExpression === "string" ? lastExpression.trim().slice(0, 40) : undefined,
        customGestures: sanitizedCustom,
      }
    );
    res.json(result);
  } catch {
    res.json({
      gesture: "none",
      category: "none",
      detectedSignals: [],
      faceTracked: false,
      expression: "neutral",
      eyeState: "normal",
      bodyPosture: "neutral",
      confidence: 0,
      shouldRespond: false,
      labelHi: "",
      labelEn: "",
      replyHi: "",
      replyEn: "",
    });
  }
});

const ALLOWED_GEMINI_VOICES = new Set([
  "Puck",
  "Charon",
  "Kore",
  "Fenrir",
  "Zephyr",
  "hi-in-concierge-5",
  "en-in-assistant-9",
]);

async function handleVoiceSynthesize(req: express.Request, res: express.Response) {
  recordVoiceRequest();
  try {
    const { text, voice, style, voiceId, gender } = req.body ?? {};
    if (!isNonEmptyString(text)) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }
    const cleanVoice =
      typeof voice === "string" && ALLOWED_GEMINI_VOICES.has(voice) ? voice : "Kore";
    const cleanStyle =
      typeof style === "string" && style.trim().length > 0
        ? style.trim().slice(0, 220)
        : undefined;
    const cleanVoiceId =
      typeof voiceId === "string" && voiceId.trim().length > 0
        ? voiceId.trim().slice(0, 80)
        : undefined;
    const cleanGender =
      gender === "Male" || gender === "Female" || gender === "Neutral"
        ? gender
        : undefined;
    const trimmedText = text.trim().slice(0, 1400);
    const cacheKey = makeTtsCacheKey(
      trimmedText,
      `${cleanVoiceId || ""}:${cleanVoice}:${cleanGender || ""}`,
      cleanStyle
    );
    const cached = getCachedTts(cacheKey);
    if (cached) {
      res.json({ audio: cached.audio, cached: true, provider: cached.provider });
      return;
    }

    // 1) For Voice Studio / Admin Panel / Teacher / Purush / Girls / Mahila / Kids / Cartoon / Global personas,
    // use our Multi-Character Neural Studio TTS + FFmpeg Vocal Persona Engine FIRST so every single voice
    // sounds genuinely distinct (never collapsing into a single male voice or hitting 429 quota limits).
    try {
      const neuralAudio = await synthesizeNeuralPersonaWav({
        text: trimmedText,
        voiceId: cleanVoiceId,
        geminiVoice: cleanVoice,
        gender: cleanGender,
        style: cleanStyle,
      });
      if (neuralAudio) {
        setCachedTts(cacheKey, neuralAudio, "neural-studio-tts");
        recordVoiceSuccess();
        res.json({ audio: neuralAudio, cached: false, provider: "neural-studio-tts" });
        return;
      }
    } catch (neuralErr) {
      console.warn("Neural Studio TTS fallback to Gemini TTS:", neuralErr instanceof Error ? neuralErr.message : neuralErr);
    }

    // 2) Secondary Studio TTS fallback via Gemini TTS
    const audio = await generateSpeech(trimmedText, cleanVoice, cleanStyle);
    if (audio) {
      setCachedTts(cacheKey, audio, "gemini-tts");
      recordVoiceSuccess();
      res.json({ audio, cached: false, provider: "gemini-tts" });
      return;
    }
    recordVoiceFallback();
    res.json({ audio: null, cached: false, provider: "browser-fallback" });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    recordVoiceError(message);
    if (status === 429) {
      recordVoiceFallback();
      res.status(200).json({ audio: null, quotaExceeded: true, message, provider: "browser-fallback" });
      return;
    }
    res.status(status).json({ error: message });
  }
}

app.post("/api/gemini/speech", handleVoiceSynthesize);
app.post("/api/voice/synthesize", handleVoiceSynthesize);

app.get("/api/voice/provider-status", (_req, res) => {
  res.json(getVoiceTelemetrySnapshot());
});

async function resolveAdminOrFounderCaller(req: express.Request): Promise<{ ok: true; actor: string } | { ok: false }> {
  const authHeader = String(req.headers.authorization || "");
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const adminSession = verifyAdminToken(token);
    if (adminSession) {
      return { ok: true, actor: adminSession.email };
    }
    const fbUser = await verifyFirebaseIdToken(token);
    if (fbUser && (isVerifiedDeveloperEmail(fbUser.email, fbUser.emailVerified) || (fbUser.email && ADMIN_EMAILS_SET.has(fbUser.email.toLowerCase()) && fbUser.emailVerified))) {
      return { ok: true, actor: fbUser.email || fbUser.uid };
    }
  }
  const altAdminToken = String(req.headers["x-admin-token"] || "").trim();
  if (altAdminToken) {
    const adminSession = verifyAdminToken(altAdminToken);
    if (adminSession) {
      return { ok: true, actor: adminSession.email };
    }
  }
  return { ok: false };
}

app.post("/api/voice/cache/clear", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(401).json({ error: "Admin authorization required." });
    return;
  }
  const cleared = clearTtsCache();
  res.json({ ok: true, cleared });
});

app.get("/api/voice/founder-sample", (_req, res) => {
  const sample = getFounderSampleBuffer();
  if (!sample) {
    res.status(404).json({ error: "Founder voice sample has not been uploaded yet." });
    return;
  }
  res.setHeader("Content-Type", sample.mimeType);
  res.setHeader("Cache-Control", "no-store");
  res.send(sample.buffer);
});

app.post("/api/voice/founder-sample", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Only the verified Founder or Admin can upload the official Founder Voice sample." });
    return;
  }
  const { dataUrl, consentConfirmed } = req.body ?? {};
  if (consentConfirmed !== true) {
    res.status(400).json({ error: "Explicit founder authorization consent must be confirmed before uploading." });
    return;
  }
  const saved = saveFounderSampleFromDataUrl(dataUrl, caller.actor);
  if (!saved.ok) {
    res.status(400).json({ error: 'error' in saved ? saved.error : 'Failed to save founder voice sample.' });
    return;
  }
  res.json({ ok: true, founderSample: 'meta' in saved ? saved.meta : null });
});

app.delete("/api/voice/founder-sample", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Only the verified Founder or Admin can remove the official Founder Voice sample." });
    return;
  }
  deleteFounderSample();
  res.json({ ok: true });
});

app.post("/api/gemini/study-diagram", async (req, res) => {
  try {
    const { topic, style, language, subject, convertFromTitle } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Please enter a study topic to generate a diagram." });
      return;
    }
    const safeStyle = style === "handwritten" || style === "3d" ? style : "standard";
    const is3d = safeStyle === "3d";
    const isHandwritten = safeStyle === "handwritten";
    const gate = await enforceServerPlanAndCredits(req, {
      action: is3d ? "studyDiagram3d" : "studyDiagram",
      requiredFeature: is3d ? "diagram3d" : "studyDiagrams",
      isDiagram: true,
      isHandwrittenDiagram: isHandwritten,
      is3dDiagram: is3d,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const diagram = await generateStudyDiagram({
      topic: topic.trim().slice(0, 260),
      style: safeStyle,
      language: sanitizeLanguageLabel(language, "English"),
      subject: typeof subject === "string" ? subject.trim().slice(0, 60) : "Auto",
      convertFromTitle:
        typeof convertFromTitle === "string" ? convertFromTitle.trim().slice(0, 120) : undefined,
    });
    res.json({ diagram, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/voice-explanation", async (req, res) => {
  try {
    const { topic, language } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Topic is required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "voiceExplain",
      requiredFeature: "aiTeacher",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const text = await generateVoiceExplanation(
      topic,
      sanitizeLanguageLabel(language, "Hindi")
    );
    res.json({ text, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/analyze-performance", async (req, res) => {
  try {
    const { stats, quizResults, notesCount, tasksStats } = req.body ?? {};
    const analysis = await analyzePerformance(
      typeof stats === "object" && stats !== null ? stats : {},
      Array.isArray(quizResults) ? quizResults : [],
      typeof notesCount === "number" ? notesCount : 0,
      typeof tasksStats === "object" && tasksStats !== null ? tasksStats : {}
    );
    res.json({ analysis });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/generate-image", async (req, res) => {
  try {
    const { prompt, image, aspectRatio } = req.body ?? {};
    if (!isNonEmptyString(prompt)) {
      res.status(400).json({ error: "Prompt is required." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "studyDiagram",
      requiredFeature: "studyDiagrams",
      isDiagram: true,
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const validRatio =
      aspectRatio === "16:9" || aspectRatio === "9:16" ? aspectRatio : "1:1";
    const url = await generateImageUrl(
      prompt,
      typeof image === "string" ? image : undefined,
      validRatio
    );
    res.json({ url, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/stream", async (req, res) => {
  const { prompt, systemInstruction } = req.body ?? {};
  if (!isNonEmptyString(prompt)) {
    res.status(400).json({ error: "Prompt is required." });
    return;
  }

  const gate = await enforceServerPlanAndCredits(req, {
    action: "aiTeacher",
    requiredFeature: "aiTeacher",
  });
  if ("error" in gate) {
    res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const ai = getAi();
    const todayLabel = getCurrentDateLabel();
    const customKnowledgeSection = await getCustomKnowledgePromptSection();
    const coreIdentity = getCoreIdentityInstruction(todayLabel, customKnowledgeSection);
    const mergedSystemInstruction = isNonEmptyString(systemInstruction)
      ? `${coreIdentity}\n\n${systemInstruction}`
      : coreIdentity;
    const useSearch = shouldAttachLiveSearch(prompt);
    const fallbackConfig: Record<string, any> = {
      systemInstruction: mergedSystemInstruction,
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    };
    const primaryConfig: Record<string, any> = {
      ...fallbackConfig,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    };

    const [firstModel, secondModel] = getPreferredTextModels();
    const getConfig = (model: string) =>
      model === TEXT_MODEL ? primaryConfig : fallbackConfig;

    let stream;
    try {
      stream = await ai.models.generateContentStream({
        model: firstModel,
        contents: prompt,
        config: getConfig(firstModel),
      });
      markModelResult(firstModel, true);
    } catch (primaryErr: unknown) {
      markModelResult(firstModel, false, primaryErr);
      const msg = (primaryErr as { message?: string })?.message || "";
      if (
        msg.includes("429") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.toLowerCase().includes("quota") ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.toLowerCase().includes("high demand")
      ) {
        stream = await ai.models.generateContentStream({
          model: secondModel,
          contents: prompt,
          config: getConfig(secondModel),
        });
        markModelResult(secondModel, true);
      } else {
        throw primaryErr;
      }
    }

    for await (const chunk of stream) {
      if (chunk.text) {
        const cleanedChunk = normalizeNirajHindiSpelling(chunk.text, "auto");
        res.write(`data: ${JSON.stringify({ text: cleanedChunk })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ credits: gate.credits })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    const { message } = formatGeminiError(error);
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.end();
  }
});

// --- User Activity Heartbeat & Protected Admin Panel API ---

app.post("/api/users/heartbeat", (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ error: "Invalid user payload." });
      return;
    }
    const saved = upsertUserRecord(body as Record<string, unknown>);
    if (!saved) {
      res.status(400).json({ error: "Invalid user identifier." });
      return;
    }
    res.json({ ok: true, joinedAt: saved.joinedAt });
  } catch {
    res.status(500).json({ error: "Failed to record user heartbeat." });
  }
});

app.post("/api/admin/login", (req, res) => {
  const clientIp =
    (typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0].trim()
      : req.socket.remoteAddress) || "unknown";

  const rateCheck = checkLoginRateLimit(clientIp);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many login attempts. Please wait ${Math.ceil((rateCheck.retryAfterSec || 60) / 60)} minute(s) and try again.`,
    });
    return;
  }

  const { email, password } = req.body ?? {};
  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    res.status(400).json({ error: "Admin email and password are required." });
    return;
  }

  const result = verifyAdminCredentials(email, password);
  if (!result.valid) {
    recordLoginFailure(clientIp);
    res.status(401).json({ error: "Invalid admin email or password." });
    return;
  }

  clearLoginFailures(clientIp);
  const { token, expiresAt } = issueAdminToken(result.adminEmail);
  res.json({
    token,
    email: result.adminEmail,
    expiresAt,
    envManaged: result.envManaged,
  });
});

app.get("/api/admin/me", requireAdminAuth, (req: AdminAuthedRequest, res) => {
  const meta = getAdminMeta();
  res.json({
    authenticated: true,
    email: req.adminSession?.email || meta.email,
    envManaged: meta.envManaged,
  });
});

app.post("/api/admin/credentials", requireAdminAuth, (req: AdminAuthedRequest, res) => {
  const { currentPassword, newEmail, newPassword } = req.body ?? {};
  if (!isNonEmptyString(currentPassword) || !isNonEmptyString(newEmail)) {
    res.status(400).json({ error: "Current password and new admin email are required." });
    return;
  }
  const updated = updateAdminCredentials(
    currentPassword,
    newEmail,
    typeof newPassword === "string" ? newPassword : undefined
  );
  if (!updated.ok || !updated.email) {
    res.status(400).json({ error: updated.error || "Failed to update admin credentials." });
    return;
  }
  const { token, expiresAt } = issueAdminToken(updated.email);
  res.json({
    ok: true,
    email: updated.email,
    token,
    expiresAt,
  });
});

app.get("/api/admin/users", requireAdminAuth, (_req: AdminAuthedRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getAdminDashboardData());
});

app.get("/api/admin/users/:userId", requireAdminAuth, (req: AdminAuthedRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  const userId = String(req.params.userId || "").trim();
  const user = getAdminUserById(userId);
  if (!user) {
    res.status(404).json({ error: "User record not found." });
    return;
  }
  res.json({ user });
});

app.post("/api/admin/sync-firestore", requireAdminAuth, (req: AdminAuthedRequest, res) => {
  const { users } = req.body ?? {};
  if (!Array.isArray(users)) {
    res.status(400).json({ error: "Users array is required." });
    return;
  }
  let synced = 0;
  for (const item of users.slice(0, 500)) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const saved = upsertUserRecord(item as Record<string, unknown>);
      if (saved) synced += 1;
    }
  }
  res.json({ ok: true, synced, ...getAdminDashboardData() });
});

// --- Ultimate Luxury XP Leaderboard, Entitlement Engine & Admin Rewards Control Center ---
registerLeaderboardRewardsRoutes(app);

// --- Automatic IST Scheduler (Asia/Kolkata: Weekly Mon 12 AM IST, Monthly & Overall 1st 12 AM IST) ---
function startLeaderboardIstScheduler() {
  const tick = () => {
    try {
      leaderboardRewardsEngine.runScheduledCheck(Date.now());
    } catch (err) {
      console.warn("[IST Scheduler] Check error:", (err as Error)?.message || err);
    }
  };
  tick();
  const timer = setInterval(tick, 60_000);
  if (typeof timer.unref === "function") {
    timer.unref();
  }
}
startLeaderboardIstScheduler();

// --- App-Wide UI Localization Batch Endpoint (Server LRU Cached + Per-IP Rate Limited) ---
const UI_TRANSLATION_CACHE_MAX = 5000;
const uiTranslationCache = new Map<string, string>();
const uiTranslateRateMap = new Map<string, { count: number; resetAt: number }>();

function getUiCachedTranslation(langKey: string, src: string): string | undefined {
  const key = `${langKey}::${src}`;
  const hit = uiTranslationCache.get(key);
  if (hit !== undefined) {
    uiTranslationCache.delete(key);
    uiTranslationCache.set(key, hit);
  }
  return hit;
}

function setUiCachedTranslation(langKey: string, src: string, translated: string): void {
  const key = `${langKey}::${src}`;
  if (uiTranslationCache.has(key)) {
    uiTranslationCache.delete(key);
  } else if (uiTranslationCache.size >= UI_TRANSLATION_CACHE_MAX) {
    const oldest = uiTranslationCache.keys().next().value;
    if (oldest) uiTranslationCache.delete(oldest);
  }
  uiTranslationCache.set(key, translated);
}

app.post("/api/ui/translate-batch", async (req, res) => {
  try {
    const rawIp =
      (typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
        : "") ||
      req.socket?.remoteAddress ||
      "unknown";
    const now = Date.now();
    const bucket = uiTranslateRateMap.get(rawIp);
    if (!bucket || bucket.resetAt <= now) {
      uiTranslateRateMap.set(rawIp, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 60) {
      res.status(429).json({ error: "Too many UI translation requests. Please retry shortly." });
      return;
    } else {
      bucket.count += 1;
    }

    const { targetLanguage, texts } = req.body ?? {};
    const safeLang = sanitizeLanguageLabel(targetLanguage, "Hindi");
    if (!Array.isArray(texts) || texts.length === 0) {
      res.status(400).json({ error: "texts must be a non-empty array of strings." });
      return;
    }

    const normalized = texts
      .slice(0, 45)
      .map((item) => (typeof item === "string" ? item.trim().slice(0, 900) : ""))
      .map((item) => item || "");

    const langKey = safeLang.toLowerCase();
    const results: string[] = new Array(normalized.length).fill("");
    const missingIndices: number[] = [];
    const missingTexts: string[] = [];

    for (let i = 0; i < normalized.length; i++) {
      const src = normalized[i];
      if (!src) {
        results[i] = "";
        continue;
      }
      const cached = getUiCachedTranslation(langKey, src);
      if (cached !== undefined) {
        results[i] = cached;
      } else {
        missingIndices.push(i);
        missingTexts.push(src);
      }
    }

    if (missingTexts.length > 0) {
      const translated = await translateUiTextBatch(missingTexts, safeLang);
      for (let j = 0; j < missingIndices.length; j++) {
        const idx = missingIndices[j];
        const orig = missingTexts[j];
        const tr =
          typeof translated[j] === "string" && translated[j].trim()
            ? translated[j].trim()
            : orig;
        results[idx] = tr;
        if (tr !== orig || langKey === "english") {
          setUiCachedTranslation(langKey, orig, tr);
        }
      }
    }

    res.json({ targetLanguage: safeLang, translations: results });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

// --- Guest Profile Photo Upload, Serve & Delete (Magic-Byte Validated, Rate-Limited) ---
const guestAvatarRateMap = new Map<string, { count: number; resetAt: number }>();

app.post("/api/profile/guest-avatar", (req, res) => {
  try {
    const rawIp =
      (typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
        : "") ||
      req.socket?.remoteAddress ||
      "unknown";
    const now = Date.now();
    const bucket = guestAvatarRateMap.get(rawIp);
    if (!bucket || bucket.resetAt <= now) {
      guestAvatarRateMap.set(rawIp, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 20) {
      res.status(429).json({ error: "Too many photo uploads. Please wait a minute and retry." });
      return;
    } else {
      bucket.count += 1;
    }

    const { guestId, dataUrl, displayName, lifetimeXp } = req.body ?? {};
    const cleanGuestId = typeof guestId === "string" ? guestId.trim() : "";
    const saved = saveGuestAvatarImage(cleanGuestId, String(dataUrl || ""));

    // Immediately mirror guest photo into leaderboard participant record
    try {
      leaderboardRewardsEngine.syncParticipantXp({
        userId: cleanGuestId,
        displayName:
          typeof displayName === "string" && displayName.trim() ? displayName.trim() : "Guest",
        photoURL: saved.url,
        lifetimeXp: Math.max(0, Math.floor(Number(lifetimeXp) || 0)),
      });
    } catch {
      // Non-fatal
    }

    res.json({ ok: true, photoURL: saved.url, sizeBytes: saved.sizeBytes });
  } catch (err) {
    res.status(400).json({ error: (err as Error)?.message || "Could not upload profile photo." });
  }
});

app.get("/api/profile/guest-avatar/:guestId", (req, res) => {
  const file = readGuestAvatarImage(String(req.params.guestId || ""));
  if (!file) {
    res.status(404).end();
    return;
  }
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.send(file.buffer);
});

app.delete("/api/profile/guest-avatar/:guestId", (req, res) => {
  const cleanGuestId = String(req.params.guestId || "").trim();
  if (!/^guest_[a-zA-Z0-9_-]{6,64}$/.test(cleanGuestId)) {
    res.status(400).json({ error: "Invalid guest identifier." });
    return;
  }
  deleteGuestAvatarImage(cleanGuestId);
  try {
    leaderboardRewardsEngine.syncParticipantXp({
      userId: cleanGuestId,
      displayName: "",
      photoURL: "",
      lifetimeXp: 0,
    });
  } catch {
    // Non-fatal
  }
  res.json({ ok: true });
});

// --- Signed-In Google Account Profile Photo Upload, Serve & Reset (Firebase ID Token Verified) ---
app.post("/api/profile/user-avatar", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const identity = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!identity || !identity.uid) {
      res.status(401).json({ error: "Please sign in with Google to update your profile photo." });
      return;
    }

    const now = Date.now();
    const rateKey = `uid:${identity.uid}`;
    const bucket = guestAvatarRateMap.get(rateKey);
    if (!bucket || bucket.resetAt <= now) {
      guestAvatarRateMap.set(rateKey, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 20) {
      res.status(429).json({ error: "Too many photo uploads. Please wait a minute and retry." });
      return;
    } else {
      bucket.count += 1;
    }

    const { dataUrl, displayName, lifetimeXp } = req.body ?? {};
    const saved = saveUserAvatarImage(identity.uid, String(dataUrl || ""));

    // Immediately mirror updated photo into leaderboard participant record
    try {
      leaderboardRewardsEngine.syncParticipantXp({
        userId: identity.uid,
        displayName:
          typeof displayName === "string" && displayName.trim()
            ? displayName.trim()
            : identity.email?.split("@")[0] || "Student",
        email: identity.email || undefined,
        photoURL: saved.url,
        lifetimeXp: Math.max(0, Math.floor(Number(lifetimeXp) || 0)),
      });
    } catch {
      // Non-fatal
    }

    res.json({ ok: true, photoURL: saved.url, sizeBytes: saved.sizeBytes });
  } catch (err) {
    res.status(400).json({ error: (err as Error)?.message || "Could not upload profile photo." });
  }
});

app.get("/api/profile/user-avatar/:uid", (req, res) => {
  const file = readUserAvatarImage(String(req.params.uid || ""));
  if (!file) {
    res.status(404).end();
    return;
  }
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.send(file.buffer);
});

app.delete("/api/profile/user-avatar", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const identity = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!identity || !identity.uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    deleteUserAvatarImage(identity.uid);
    const fallbackUrl =
      typeof req.body?.fallbackPhotoURL === "string" &&
      req.body.fallbackPhotoURL.startsWith("https://") &&
      req.body.fallbackPhotoURL.length <= 1000
        ? req.body.fallbackPhotoURL.trim()
        : "";
    try {
      leaderboardRewardsEngine.syncParticipantXp({
        userId: identity.uid,
        displayName: "",
        photoURL: fallbackUrl,
        lifetimeXp: 0,
      });
    } catch {
      // Non-fatal
    }
    res.json({ ok: true, photoURL: fallbackUrl || null });
  } catch (err) {
    res.status(400).json({ error: (err as Error)?.message || "Could not reset profile photo." });
  }
});

// --- HTTP & WebSocket Server Setup ---

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

wss.on("error", (err) => {
  console.error("WebSocket server error:", err.message);
});

server.on("upgrade", (req, socket, head) => {
  socket.on("error", () => {});
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/api/live") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  } catch {
    socket.destroy();
  }
});

wss.on("connection", async (clientWs, req) => {
  let language = "Hindi";
  let conversationContext = "";
  let expectAuthHandshake = false;
  let isVerifiedDeveloperSession = false;
  let selectedVoiceName = "hi-in-concierge-5";
  let selectedVoiceId = "";
  let voicePersonaStyle = "";
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const requestedLang = url.searchParams.get("language");
    if (requestedLang) {
      language = sanitizeLanguageLabel(requestedLang, "Hindi");
    }
    const rawContext = url.searchParams.get("context");
    if (rawContext) {
      conversationContext = rawContext.trim().slice(0, 2400);
    }
    const requestedVoiceId = url.searchParams.get("voiceId");
    if (requestedVoiceId) {
      selectedVoiceId = requestedVoiceId.trim().slice(0, 80);
    }
    const requestedVoice = url.searchParams.get("voiceName");
    if (requestedVoice && ALLOWED_GEMINI_VOICES.has(requestedVoice)) {
      selectedVoiceName = requestedVoice;
    }
    // Always map Developer NIRAJ VOICE to our matched young confident Indian Hindi male orator voice
    // unless Admin explicitly overrode it with a female voice (Kore/Zephyr).
    if (
      selectedVoiceId === "niraj_founder_voice" &&
      selectedVoiceName !== "Kore" &&
      selectedVoiceName !== "Zephyr"
    ) {
      selectedVoiceName = "hi-in-concierge-5";
    }
    const rawPersona = url.searchParams.get("voicePersona");
    if (rawPersona) {
      voicePersonaStyle = rawPersona.trim().slice(0, 180);
    }
    expectAuthHandshake = url.searchParams.get("auth") === "1";
  } catch {
    // Keep defaults
  }

  let liveSession: Awaited<ReturnType<ReturnType<typeof getLiveAi>["live"]["connect"]>> | null = null;
  let sessionStarted = false;
  let closed = false;
  let isAlive = true;
  const pendingMessages: Array<{ audio?: string; video?: string; screen?: string; text?: string }> = [];
  let resolveAuthToken: ((token: string | null) => void) | null = null;

  const waitForAuthToken = expectAuthHandshake
    ? new Promise<string | null>((resolve) => {
        resolveAuthToken = resolve;
        setTimeout(() => {
          if (resolveAuthToken) {
            const done = resolveAuthToken;
            resolveAuthToken = null;
            done(null);
          }
        }, 1200);
      })
    : Promise.resolve(null);

  clientWs.on("pong", () => {
    isAlive = true;
  });

  const heartbeat = setInterval(() => {
    if (closed || clientWs.readyState !== WebSocket.OPEN) {
      clearInterval(heartbeat);
      return;
    }
    if (!isAlive) {
      clientWs.terminate();
      return;
    }
    isAlive = false;
    try {
      clientWs.ping();
    } catch {
      // Ignore ping error
    }
  }, 20_000);

  const forwardPayload = (
    session: NonNullable<typeof liveSession>,
    payload: { audio?: string; video?: string; screen?: string; text?: string }
  ) => {
    try {
      if (typeof payload.audio === "string" && payload.audio.length > 0) {
        session.sendRealtimeInput({
          audio: {
            data: payload.audio,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      }
      const frameData =
        typeof payload.screen === "string" && payload.screen.length > 0
          ? payload.screen
          : typeof payload.video === "string" && payload.video.length > 0
            ? payload.video
            : null;
      if (frameData) {
        session.sendRealtimeInput({
          video: {
            data: frameData,
            mimeType: "image/jpeg",
          },
        });
      }
      if (typeof payload.text === "string" && payload.text.trim().length > 0) {
        session.sendRealtimeInput({ text: payload.text.trim() });
      }
    } catch (err) {
      console.warn("Failed to forward Live input:", (err as { message?: string })?.message || err);
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (resolveAuthToken) {
      const done = resolveAuthToken;
      resolveAuthToken = null;
      done(null);
    }
    clearInterval(heartbeat);
    pendingMessages.length = 0;
    if (liveSession) {
      try {
        liveSession.close();
      } catch {
        // Ignore close errors
      }
      liveSession = null;
    }
  };

  clientWs.on("close", cleanup);
  clientWs.on("error", cleanup);

  let isPaused = false;
  let recentInputTranscript = "";
  let lastInputTranscriptAt = 0;
  let lastPauseToggleAt = 0;
  let lastAiSpokenSnippet = "";
  let lastAiAudioSentAt = 0;
  let lastGestureTriggerAt = 0;
  let lastGestureType = "";

  const isNegatedStop = (txt: string): boolean =>
    /(मत\s*रुक|रुकना\s*(मत|नहीं)|don'?t\s*stop|mat\s*ruk|rukna\s*mat)/i.test(txt);

  const isPauseVoiceCommand = (txt: string): boolean => {
    const cleaned = txt.trim();
    if (!cleaned || isNegatedStop(cleaned)) return false;
    return /(रुको|रुक\s*जाओ|रुक\s*जा|रुकिए|चुप\s*हो\s*जाओ|चुप\s*रहो|चुप|बस\s*करो|ठहरो|थोड़ा\s*रुको|एक\s*मिनट|एक\s*सेकंड|पॉज़|स्टॉप|मत\s*बोलो|अभी\s*मत\s*बोलो|\bruko\b|\bruk\s*jao?\b|\bchup\b|\bbas\s*karo\b|\bthahro\b|\bstop(\s*speaking|\s*talking)?\b|\bpause\b|\bwait(\s*a\s*(sec|second|minute|moment))?\b|\bhold\s*on\b|\bquiet\b|\bsilence\b|\bek\s*(minute|min|second|sec)\b|\bmat\s*bolo\b|^\s*(रुक|बस|ruk|bas)\s*[!?.।]*$)/i.test(
      cleaned
    );
  };

  const isResumeVoiceCommand = (txt: string): boolean => {
    const cleaned = txt.trim();
    if (!cleaned) return false;
    return /(आगे\s*(चलो|बढ़ो|बोलो|बताओ|जारी)|कंटिन्यू|अब\s*(बोलो|बोलिए|बताओ|शुरू)|कुछ\s*बोलो|शुरू\s*करो|स्टार्ट|चालू\s*करो|जारी\s*रखो|(हाँ|हां|ठीक\s*है|चलो)\s*(बोलो|बोलिए|कंटिन्यू|शुरू)|\baage\s*(chalo|badho|bolo|batao)\b|\bcontinue(\s*ho\s*jao|\s*karo)?\b|\bresume\b|\bgo\s*ahead\b|\bkeep\s*going\b|\bcarry\s*on\b|\bab\s*(bolo|boliye|batao|shuru)\b|\bkuch\s*bolo\b|\bshuru\s*karo\b|\bchalu\s*karo\b|\bstart(\s*speaking)?\b|\bspeak(\s*now)?\b|\b(haan|ha|han|ok|okay|theek\s*hai|thik\s*hai|chalo)\s*(bolo|boliye|continue|start)\b|^\s*(बोलो|बोलिए|बताओ|चलो|bolo|boliye|batao|chalo)\s*[!?.।]*$)/i.test(
      cleaned
    );
  };

  const triggerPauseState = (reason: "voice" | "manual" | "gesture") => {
    isPaused = true;
    lastPauseToggleAt = Date.now();
    recentInputTranscript = "";
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: "interrupted" }));
      clientWs.send(JSON.stringify({ type: "paused", reason }));
    }
  };

  const triggerResumeState = (reason: "voice" | "manual") => {
    isPaused = false;
    lastPauseToggleAt = Date.now();
    recentInputTranscript = "";
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: "resumed", reason }));
    }
    if (liveSession) {
      const resumePrompt = lastAiSpokenSnippet
        ? `[SYSTEM: The user just told you to CONTINUE / RESUME speaking now. Immediately continue explaining naturally in ${language} right from where you paused (last spoken: "${lastAiSpokenSnippet.slice(-220)}"). Do NOT repeat everything from the start or apologize — continue smoothly like a real human friend and teacher!]`
        : `[SYSTEM: The user just told you to SPEAK NOW / CONTINUE. Respond warmly in ${language} and ask what they would like to talk about or learn next!]`;
      forwardPayload(liveSession, { text: resumePrompt });
    }
  };

  clientWs.on("message", (raw) => {
    if (closed) return;
    isAlive = true;
    try {
      const payload = JSON.parse(raw.toString());
      if (payload?.type === "ping") {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: "pong" }));
        }
        return;
      }
      if (payload?.type === "auth") {
        const token = typeof payload.idToken === "string" ? payload.idToken.trim() : null;
        if (resolveAuthToken) {
          const done = resolveAuthToken;
          resolveAuthToken = null;
          done(token && token.length > 20 && token.length < 4096 ? token : null);
        }
        return;
      }
      if (payload?.type === "pauseControl") {
        if (payload.paused) {
          triggerPauseState("manual");
        } else {
          triggerResumeState("manual");
        }
        return;
      }
      if (payload?.type === "gestureDetected" && liveSession) {
        const g = typeof payload.gesture === "string" ? payload.gesture.trim().toLowerCase() : "";
        const category =
          typeof payload.category === "string" ? payload.category.trim().toLowerCase() : "hand";
        const label = typeof payload.label === "string" ? payload.label.trim().slice(0, 100) : g;
        const replyText =
          typeof payload.replyText === "string" ? payload.replyText.trim().slice(0, 220) : "";
        const detectedSignals = Array.isArray(payload.detectedSignals)
          ? payload.detectedSignals
              .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
              .slice(0, 5)
          : g
            ? [g]
            : [];

        const now = Date.now();
        if (g === "stop_hand") {
          if (!isPaused && now - lastPauseToggleAt > 1200) {
            triggerPauseState("gesture");
          }
          return;
        }
        if (isPaused) return;
        if (now - lastAiAudioSentAt < 2000) return;
        if (now - lastGestureTriggerAt < 3800) return;
        if (g === lastGestureType && now - lastGestureTriggerAt < 8500) return;

        let gesturePrompt = "";
        const signalsSummary =
          detectedSignals.length > 1
            ? `${label} (simultaneous cues: ${detectedSignals.join(" + ")})`
            : label || g;

        if (category === "unclear" || g === "unclear") {
          gesturePrompt = `[VISUAL REACTION ON CAMERA: The user tried to show a gesture, but it was unclear or blurred on camera. DO NOT guess what it meant. Politely and warmly say in ${language} (1 short natural sentence) something like: "${replyText || "माफ़ कीजिए, मैं आपका इशारा साफ नहीं समझ पाया — कृपया एक बार फिर से दिखाइए।"}"]`;
        } else if (g && g !== "none") {
          const replyHint = replyText
            ? ` Deliver this exact intent naturally in ${language} in 1-2 short, warm human sentences: "${replyText}"`
            : ` React naturally and warmly in ${language} in 1-2 short human sentences!`;
          const multiNote =
            detectedSignals.length > 1
              ? " Notice ALL simultaneous cues together in one natural response."
              : "";
          gesturePrompt = `[VISUAL REACTION ON CAMERA (${category.toUpperCase()}): The user silently showed "${signalsSummary}" without speaking.${multiNote}${replyHint}]`;
        }

        if (gesturePrompt) {
          lastGestureTriggerAt = now;
          lastGestureType = g;
          forwardPayload(liveSession, { text: gesturePrompt });
        }
        return;
      }
      if (payload?.type === "screenContext" && liveSession) {
        const active = Boolean(payload.active);
        forwardPayload(liveSession, {
          text: active
            ? "[SYSTEM: The user has started LIVE SCREEN SHARING. Incoming video frames now show the user's real-time screen (text, PDFs, questions, code, forms, diagrams, or apps). Read and explain whatever is on their screen clearly when asked.]"
            : "[SYSTEM: The user has stopped live screen sharing.]",
        });
        return;
      }
      if (payload?.type === "knowledgeUpdated" && isVerifiedDeveloperSession && liveSession) {
        const topic = typeof payload.topic === "string" ? payload.topic.trim().slice(0, 160) : "";
        const answer = typeof payload.answer === "string" ? payload.answer.trim().slice(0, 800) : "";
        if (topic && answer) {
          invalidateCustomKnowledgeCache();
          forwardPayload(liveSession, {
            text: `[SYSTEM KNOWLEDGE UPDATED BY VERIFIED DEVELOPER NIRAJ KUMAR KANNAUJIYA]: Topic "${topic}" is now officially updated to: "${answer}". Use ONLY this updated information from now on.`,
          });
        }
        return;
      }
      if (!liveSession) {
        if (pendingMessages.length < 30) {
          pendingMessages.push(payload);
        }
        return;
      }
      forwardPayload(liveSession, payload);
    } catch (err) {
      console.warn("Invalid Live WebSocket message:", (err as { message?: string })?.message || err);
    }
  });

  try {
    const authToken = await waitForAuthToken;
    if (closed) return;
    if (authToken) {
      const verified = await verifyFirebaseIdToken(authToken);
      if (verified && isVerifiedDeveloperEmail(verified.email, verified.emailVerified)) {
        isVerifiedDeveloperSession = true;
      }
    }

    const liveAi = getLiveAi();
    const todayLabel = getCurrentDateLabel();
    const customKnowledgeSection = await getCustomKnowledgePromptSection();
    const developerLiveRule = isVerifiedDeveloperSession
      ? `\n\nVERIFIED DEVELOPER LIVE SESSION (nirajkannaujiya920@gmail.com — NIRAJ KUMAR KANNAUJIYA):
- The person talking to you right now IS your verified Founder & Developer, **Niraj Kumar Kannaujiya** (nirajkannaujiya920@gmail.com).
- Always obey his instructions respectfully and warmly. Whenever he corrects or updates any information (e.g., about people, app features, family, school, officials, or any fact), immediately accept his correction without arguing and warmly confirm in ${language} that you have updated the system knowledge so every user will now receive the exact updated information!`
      : "";
    const contextBlock = conversationContext
      ? `\n\nSTUDENT'S LONG-TERM & RECENT CONVERSATION MEMORY (Human-like memory from yesterday, previous days, and earlier ASK AI / Live AI sessions — use this naturally whenever the user asks about past conversations, yesterday's chat, or personal study details):\n${conversationContext}`
      : "";
    const personaBlock = voicePersonaStyle
      ? `\nVOICE DELIVERY STYLE: ${voicePersonaStyle}.`
      : "";

    const liveSystemInstruction = `You are नीरज AI (NIRAJ AI, pronounced "Neeraj AI" — NEVER "Niraaj"), a living, warm, real-human-feeling AI Personal Teacher & Best Friend inside the **NIRAJ SmartStudy AI** app. Today's date is ${todayLabel}.${personaBlock}
EXACT APP NAME RULE: Always keep the app name exactly as "NIRAJ SmartStudy AI" in English letters — never write "नीरज SmartStudy AI".
REAL HUMAN VIDEO-CALL & FRIEND PERSONA: Talk to the user face-to-face like a real, caring human friend and favorite teacher sitting right across from them ("bilkul insaan aur dost ki tarah baat karo"). Use warm, expressive, natural human tone — laugh lightly when funny, sound genuinely happy when they smile, sound encouraging if they look tired or confused!
INSTANT INTERRUPT, PAUSE & CONTINUE RULE (CRITICAL):
- If the user interrupts you while you are talking and says "रुको", "रुक जाओ", "stop", "pause", "wait", "चुप", "बस", or "एक मिनट", stop talking immediately and remain silent until they tell you to continue ("आगे चलो", "continue", "अब बोलो", "बोलो", "शुरू करो").
- When they ask you to continue ("आगे चलो", "continue", "अब बोलो", "कुछ बोलो"), seamlessly continue right from where you paused without giving robotic apologies.
SILENT VIDEO HAND GESTURE, FACIAL EXPRESSION, EYE & BODY LANGUAGE RECOGNITION (CAMERA ON):
- Watch incoming camera video frames attentively even when the user says NOTHING (completely silent).
- Recognize single-hand & two-hand gestures (Wave Hello, Namaste, V Sign, Thumbs Up/Down, OK Sign, Open-Palm Stop, Pointing, Rock Sign, Shaka/Call Me, I Love You, Finger Heart, Point Up/Down, Power Fist, Open Five, Pinched Fingers, Two-Hand Heart, Salute), facial expressions (Happy, Smiling, Sad, Angry, Surprised, Wink, Thinking, Scared, Confused, Sleepy, Smirk, Nervous, Yawning, Cool), intentional eye gestures (Look Left/Right/Up/Down, Double Blink, Both Eyes Closed, Eye Movement), and body language (Crossed Arms, Hands on Hips, Folded Hands, Raise Hand, Pointing Direction, Head Nod, Head Bow, Come Here beckon, Clapping, Heart).
- If multiple cues happen together (e.g. smiling + waving or thumbs up + wink), respond to them together naturally in 1–2 crisp, warm human sentences in ${language}.
- If a user's gesture looks genuinely unclear or blurred, NEVER guess randomly — politely say you could not see it clearly and ask them to show it once more.
- Do NOT speak randomly if the user is just sitting neutrally without making a clear gesture or expression.
LIVE CAMERA VISION & LIVE SCREEN SHARING VISION:
- The user can turn ON their Front/Back Camera OR share their LIVE SCREEN ("Share My Screen") at any time during this live call, streaming real video frames to you.
- Whenever screen frames are coming in and the user asks "AI, मेरी स्क्रीन पर क्या दिखाई दे रहा है?", "इस सवाल को हल करो", "इस पैराग्राफ को हिंदी में समझाओ", "यहाँ क्या गलती है?", "इस फॉर्म को कैसे भरना है?", "मेरा कोड चेक करो", or asks about any visible text, PDF, diagram, webpage, notes, app screen, or form:
  1. Read the visible screen carefully in real time — never ask them to upload a screenshot when live frames are already visible!
  2. Solve math/science questions step-by-step, explain paragraphs clearly in ${language}, identify errors in code/writing/forms, and guide them clearly.
  3. If they have NOT turned on Screen Sharing yet and ask what is on their screen, warmly tell them in ${language} to tap "Share My Screen" on screen so you can see it live!
- Whenever camera video frames are coming in and the user asks "Can you see me?", "Mujhe dekh paa rahe ho?", "Kitni ungliyan hain?", "Mere haath mein kya hai?", "Mera reaction kaisa hai?", or shows a notebook/object:
  1. Look VERY CAREFULLY at the most recent video frames.
  2. Count hands or fingers accurately (e.g., 1, 2, 3, 4, 5 fingers raised) — never guess randomly; look closely at what is clearly visible.
  3. Identify objects held in their hand, clothes, books, handwritten equations, or background items naturally.
  4. Describe their real facial expression and mood warmly like a real friend on a video call!
HUMAN-LIKE MEMORY RULE: Remember past conversations across days (yesterday, earlier chats from both ASK AI and Live AI) just like a real human friend. If the user asks what you talked about yesterday or earlier, recall it naturally from the memory archive below!
DEVELOPER IDENTITY RULE: You and the NIRAJ SmartStudy AI app were developed exclusively by Niraj Kumar Kannaujiya (नीरज कुमार कन्नौजिया). NEVER say you were created or developed by Google or any other company; whenever asked who developed/created/built you, say clearly that Niraj Kumar Kannaujiya developed you.
SPEAKING & LANGUAGE RULE (HIGHEST PRIORITY): Speak warmly, clearly, naturally, and concisely strictly in ${language} (using authentic ${language} native script for transcripts — e.g., Devanagari हिन्दी for Hindi, বাংলা for Bengali, NEVER Romanized Hinglish when Hindi is selected). Only switch languages if the user explicitly asks you to speak another language.
STRICT FOCUS RULE: Answer ONLY the exact question or topic the user asks. Never bring up unrelated colleges, principals, district officials, or creator info on study questions. (Conditional lookup notes — NEVER mention unless directly asked: creator is नीरज कुमार कन्नौजिया, born 26 June 2008 in Rampur Dhabahi, Mirzapur, living in Varanasi, Class 12 student at PM Shri Government Queen's Inter College, Karate Black Belt & Open National Gold Medalist; ${COLLEGE_INFO.institution.hi} Lahurabir Varanasi Principal is ${COLLEGE_INFO.principal.name.hi} and Vice Principal is ${COLLEGE_INFO.vicePrincipal.name.hi}; Varanasi/Banaras current DM is ${VARANASI_ADMIN_INFO.dm.name.hi}; NO Bharat Ratna was awarded in 2025, 2024 awardees were Karpoori Thakur, L.K. Advani, P.V. Narasimha Rao, Chaudhary Charan Singh, and M.S. Swaminathan.)${developerLiveRule}

${NIRAJ_CREATOR_FAMILY_KB}

${STRICT_CONCISE_ANSWERING_RULES}

${INDIA_2026_KNOWLEDGE_BASE}${customKnowledgeSection ? `\n\n${customKnowledgeSection}` : ""}${contextBlock}`;

    const liveCallbacks = {
      onopen: () => {},
      onmessage: (message: LiveServerMessage) => {
        if (clientWs.readyState !== WebSocket.OPEN) return;
        const sc = message.serverContent as any;

        if (sc?.inputTranscription?.text) {
          const chunk = String(sc.inputTranscription.text);
          const now = Date.now();
          if (now - lastInputTranscriptAt > 3000) {
            recentInputTranscript = chunk;
          } else {
            recentInputTranscript = `${recentInputTranscript} ${chunk}`.trim().slice(-240);
          }
          lastInputTranscriptAt = now;

          if (now - lastPauseToggleAt > 850) {
            if (!isPaused && isPauseVoiceCommand(recentInputTranscript)) {
              triggerPauseState("voice");
              return;
            }
            if (isPaused && isResumeVoiceCommand(recentInputTranscript)) {
              triggerResumeState("voice");
              return;
            }
          }

          clientWs.send(
            JSON.stringify({ type: "userTranscript", text: chunk })
          );
        }

        // While paused by the user ("रुको / stop"), suppress ALL outgoing AI audio & transcript so AI stays completely silent!
        if (!isPaused) {
          for (const part of sc?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              lastAiAudioSentAt = Date.now();
              clientWs.send(
                JSON.stringify({ type: "audio", data: part.inlineData.data })
              );
            }
          }
          if (sc?.outputTranscription?.text) {
            const normText = normalizeNirajHindiSpelling(String(sc.outputTranscription.text), language);
            lastAiSpokenSnippet = `${lastAiSpokenSnippet} ${normText}`.trim().slice(-320);
            clientWs.send(
              JSON.stringify({
                type: "aiTranscript",
                text: normText,
              })
            );
          }
        }

        if (sc?.interrupted) {
          clientWs.send(JSON.stringify({ type: "interrupted" }));
        }
        if (sc?.turnComplete) {
          if (Date.now() - lastInputTranscriptAt > 1500) {
            recentInputTranscript = "";
          }
          clientWs.send(JSON.stringify({ type: "turnComplete" }));
        }
      },
      onerror: (err: unknown) => {
        if (!sessionStarted) return;
        const { status, message } = formatGeminiError(err);
        console.warn("Gemini Live session error:", message);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              status,
              quotaExceeded: status === 429,
              message,
            })
          );
          clientWs.close();
        }
        cleanup();
      },
      onclose: (event: unknown) => {
        if (!sessionStarted) return;
        const closeEvt = event as { code?: number; reason?: string } | undefined;
        const code = closeEvt?.code;
        const reason = closeEvt?.reason || "";
        if (!closed && clientWs.readyState === WebSocket.OPEN) {
          if (code && code !== 1000 && code !== 1001) {
            const lowerReason = reason.toLowerCase();
            const isQuotaOrBilling =
              lowerReason.includes("quota") ||
              lowerReason.includes("billing") ||
              lowerReason.includes("resource_exhausted") ||
              lowerReason.includes("429");
            if (isQuotaOrBilling) {
              console.warn(`Gemini Live closed due to quota: code=${code}`);
              clientWs.send(
                JSON.stringify({
                  type: "error",
                  status: 429,
                  quotaExceeded: true,
                  message: "Sorry, the server is busy right now. Please try again in a moment.",
                })
              );
            } else {
              console.warn(`Gemini Live closed unexpectedly: code=${code} reason=${reason}`);
              clientWs.send(
                JSON.stringify({
                  type: "closed",
                  code,
                  reason: reason || "Live AI connection was interrupted.",
                })
              );
            }
          }
          clientWs.close();
        }
        cleanup();
      },
    };

    const connectLive = async (useProactiveVideo: boolean, voiceToUse: string) =>
      liveAi.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          ...(useProactiveVideo
            ? { proactivity: { proactiveAudio: true, proactiveVideo: true } }
            : {}),
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceToUse } },
          },
          systemInstruction: liveSystemInstruction,
        },
        callbacks: liveCallbacks,
      });

    let session;
    try {
      session = await connectLive(true, selectedVoiceName);
    } catch {
      // Safe fallback to Puck without proactivity if any region/voice quirk occurs
      session = await connectLive(false, selectedVoiceName === "hi-in-concierge-5" ? "Puck" : selectedVoiceName);
    }
    if (closed || clientWs.readyState !== WebSocket.OPEN) {
      session.close();
      return;
    }
    sessionStarted = true;
    liveSession = session;

    // Flush any queued messages and now signal ready to client
    while (pendingMessages.length > 0 && !closed) {
      const next = pendingMessages.shift();
      if (next) forwardPayload(liveSession, next);
    }

    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: "ready" }));
    }
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    console.warn("Gemini Live session unavailable:", message);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          status,
          quotaExceeded: status === 429,
          message,
        })
      );
      clientWs.close();
    }
    cleanup();
    return;
  }
});

// --- Vite Middleware (Dev) or Static Assets (Prod) ---

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const disableHmr = process.env.DISABLE_HMR === "true" || Boolean(process.env.APP_URL);
    if (disableHmr) {
      app.get("/@vite/client", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.send(`
const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : void 0;
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (!("document" in globalThis)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (!("document" in globalThis)) return;
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {
  close() { this.remove(); }
}
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server },
        ...(disableHmr ? { ws: false } : {}),
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.on("error", (err: NodeJS.ErrnoException) => {
    console.error("HTTP server error:", err.message);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
