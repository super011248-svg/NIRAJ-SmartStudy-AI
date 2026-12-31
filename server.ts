import "dotenv/config";
import fs from "fs";
import crypto from "crypto";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import {
  Modality,
  StartSensitivity,
  EndSensitivity,
  ThinkingLevel,
  type LiveServerMessage,
} from "@google/genai";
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
  askVoiceAssistantWithSources,
  generateQuiz,
  generateMixedQuiz,
  generateAutoStudyPlan,
  askDoubtTeacherStyleWithSources,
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
  generateExamPriorityPack,
  analyzePdfDocument,
  parseAdminAiCommand,
  generateWhiteboardLesson,
  resolveWhiteboardLanguage,
  sanitizeSpokenBoardTopic,
  extractOwnerKnowledgeFact,
  fetchLiveCurrentAffairs,
  askDoubtTeacherStyle,
  translateCurrentAffairsItems,
  getCurrentDateLabel,
  getCurrentIstDateTimeInfo,
  getCoreIdentityInstruction,
  shouldAttachLiveSearch,
  normalizeNirajHindiSpelling,
  type ChatHistoryTurn,
} from "./server/gemini.ts";
import {
  getHybridConfig,
  updateHybridConfig,
  listKnowledgeEntries,
  upsertKnowledgeEntry,
  setKnowledgeEntryStatus,
  getHybridMetricsSnapshot,
  getHybridSystemStatus,
  getFull30SystemHealth,
  recordHybridFeedback,
  getHybridFeedbackStats,
  resetCircuitBreaker,
  resetQuotaAndCircuit,
  routeHybridRequest,
  getTopKnowledgeGaps,
} from "./server/hybridEngine.ts";
import { synthesizeNeuralPersonaWav, synthesizeNeuralPersonaPcm24kBase64 } from "./server/neuralTts.ts";
import {
  GENERATED_AVATAR_DIR,
  generateTalkingAvatarVideo,
  getGeneratedAvatarVideoInfo,
  sanitizeVoiceId,
} from "./server/avatarVideo.ts";
import {
  getStudentProfileDetails,
  upsertStudentProfileDetails,
  listAllStudentProfileDetails,
  deleteStudentProfileDetails,
} from "./server/studentProfiles.ts";
import {
  INDIA_2026_KNOWLEDGE_BASE,
  NIRAJ_CREATOR_FAMILY_KB,
  NIRAJ_SYSTEM_INSTRUCTION,
  STRICT_CONCISE_ANSWERING_RULES,
} from "./server/knowledgeBase.ts";
import { CLASS_11_12_FORMULA_KB } from "./server/formulaKnowledgeBase.ts";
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
  submitGuestPaymentRequest,
  listGuestPaymentRequests,
  listAllGuestPaymentRequestsAdmin,
  performAdminGuestPaymentAction,
  bindGuestAccountToGoogleUser,
} from "./server/guestAccountService.ts";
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
  addPhotoLibraryItem,
  deletePhotoLibraryItem,
  getHiddenBuiltInCount,
  getHiddenBuiltInIds,
  getPhotoLibraryPublishState,
  listAllPhotos,
  matchPhotoLibrary,
  PHOTO_CATEGORY_LABELS,
  publishPhotoLibraryChanges,
  readPhotoLibraryFile,
  restoreHiddenBuiltInPhotos,
  updatePhotoLibraryItem,
  VALID_PHOTO_CATEGORIES,
} from "./server/photoLibrary.ts";
import {
  addMoreCategory,
  clearAllBookPdfEntries,
  createBookPdfEntry,
  deleteBookPdfEntry,
  deleteMoreCategory,
  getBookPdfByFileName,
  getBookPdfById,
  getBookPdfCounts,
  getBookPdfFileInfo,
  listBookPdfEntries,
  listBookPdfMcqs,
  listBookPdfStudyAssets,
  listMoreCategories,
  markBookPdfAiIndexed,
  replaceBookPdfBinary,
  sanitizeCloudPdfUrl,
  saveBookPdfMcqs,
  updateBookPdfEntry,
  updateMoreCategory,
  validateRealPdfDataUrl,
  type BookPdfMcq,
} from "./server/bookPdfLibrary.ts";
import {
  applyHeuristicChapterClassification,
  autoRenameBookPdf,
  ensureRealPdfStudyAssets,
  generateMcqsForBookWithFallback,
  indexBookMetadataToNativeAi,
  runAutoStudyGeneration,
  seedMissingStudyAssetsOnStartup,
  triggerAutoStudyGeneration,
  triggerMissingStudyAssets,
} from "./server/bookAutoStudy.ts";
import { listCuratedStudyPackMcqs } from "./server/bookPdfTextExtractor.ts";
import {
  addQuote,
  deleteQuote,
  listQuotes,
  updateQuote,
} from "./server/quotesLibrary.ts";
import {
  addStudyNoteLibraryItem,
  addUploadedStudyNoteFile,
  deleteStudyNoteLibraryItem,
  getHiddenBuiltInStudyNotesCount,
  getStudyNoteLibraryItemById,
  listAllStudyNotes,
  readStudyNotePdfFile,
  readStudyNoteUploadedFile,
  restoreHiddenBuiltInStudyNotes,
  validatePdfDataUrl,
} from "./server/studyNotesLibrary.ts";
import {
  deleteAutoKnowledgeItem,
  getAutoKnowledgePack,
  listAdminAutoKnowledge,
  lookupAutoKnowledge,
  recordAutoKnowledge,
} from "./server/autoKnowledgeCache.ts";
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
  deleteUserRecords,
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
import {
  generateWeakAreaCoachLesson,
  analyzeSnapToStudyImage,
  generateDailyCurrentAffairsBrief,
  generateInteractiveMindMap,
  generateDurableFlashcards,
  generateVivaTurnReply,
  scoreVivaSession,
} from "./server/studyFeatures.ts";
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

// --- Guest Plus/Pro Checkout & Bind Account (Guest ID -> Google/Gmail) Routes ---

app.post("/api/payments/guest-submit", (req, res) => {
  try {
    const body = req.body ?? {};
    const guestId = String(body.guestId || req.headers["x-guest-id"] || "").trim();
    const record = submitGuestPaymentRequest({
      guestId,
      userName: typeof body.userName === "string" ? body.userName : "Guest Student",
      contactEmail: typeof body.contactEmail === "string" ? body.contactEmail : "",
      planId: body.planId === "pro" ? "pro" : "plus",
      billingCycle: body.billingCycle === "yearly" ? "yearly" : body.billingCycle === "weekly" ? "weekly" : "monthly",
      durationDays: Number(body.durationDays) || 30,
      amountInr: Number(body.amountInr) || 0,
      couponCode: typeof body.couponCode === "string" ? body.couponCode : "",
      utrNumber: typeof body.utrNumber === "string" ? body.utrNumber : "",
      paymentDate: typeof body.paymentDate === "string" ? body.paymentDate : "",
      screenshotDataUrl: typeof body.screenshotDataUrl === "string" ? body.screenshotDataUrl : "",
    });
    res.json({ ok: true, submissionId: record.submissionId, request: record });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to submit guest payment request.",
    });
  }
});

app.get("/api/payments/guest-requests", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const guestId = String(req.headers["x-guest-id"] || req.query.guestId || "").trim();
  const requests = listGuestPaymentRequests(guestId);
  res.json({ ok: true, requests });
});

app.post("/api/account/bind-guest", async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      res.status(401).json({ ok: false, error: "Google sign-in token is required to bind your Guest ID." });
      return;
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !verified.uid || !verified.email) {
      res.status(401).json({ ok: false, error: "Could not verify your Google account. Please sign in again." });
      return;
    }
    const guestId = String(req.body?.guestId || req.headers["x-guest-id"] || "").trim();
    const displayName = typeof req.body?.displayName === "string" ? req.body.displayName : "";
    const binding = bindGuestAccountToGoogleUser({
      guestId,
      uid: verified.uid,
      email: verified.email,
      displayName,
    });
    invalidateSubscriptionCache();
    res.json({ ok: true, binding });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to bind Guest ID to Google account.",
    });
  }
});

app.get("/api/admin/guest-payments", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const authResult = await resolveAdminOrFounderCaller(req);
  if (!authResult.ok) {
    res.status(403).json({ ok: false, error: "Admin access required." });
    return;
  }
  res.json({ ok: true, requests: listAllGuestPaymentRequestsAdmin() });
});

app.post("/api/admin/guest-payments/action", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Admin access required." });
      return;
    }
    const { requestId, action, reason } = req.body ?? {};
    const validActions = new Set(["under_review", "approved", "rejected", "cancelled", "revoked"]);
    if (!isNonEmptyString(requestId) || !validActions.has(String(action))) {
      res.status(400).json({ ok: false, error: "Valid requestId and action are required." });
      return;
    }
    const updated = performAdminGuestPaymentAction({
      requestId: String(requestId),
      action: action as "under_review" | "approved" | "rejected" | "cancelled" | "revoked",
      adminEmail: authResult.actor || "admin",
      reason: typeof reason === "string" ? reason : "",
    });
    invalidateSubscriptionCache();
    res.json({ ok: true, request: updated });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update guest payment request.",
    });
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
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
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

// --- Persistent Developer, Family & Extra Photo Library Routes ---

app.get("/api/photo-library", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    ok: true,
    categories: VALID_PHOTO_CATEGORIES.map((id) => ({
      id,
      ...PHOTO_CATEGORY_LABELS[id],
    })),
    photos: listAllPhotos(),
    hiddenBuiltInCount: getHiddenBuiltInCount(),
    hiddenBuiltInIds: getHiddenBuiltInIds(),
    publishState: getPhotoLibraryPublishState(),
  });
});

app.post("/api/photo-library/publish", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Developer / Admin can publish Photo Library changes." });
      return;
    }
    const actor = authResult.actor || "admin";
    const publishState = publishPhotoLibraryChanges(actor);
    res.json({
      ok: true,
      publishState,
      photos: listAllPhotos(),
      hiddenBuiltInCount: getHiddenBuiltInCount(),
      hiddenBuiltInIds: getHiddenBuiltInIds(),
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to publish Photo Library changes.",
    });
  }
});

app.post("/api/photo-library/restore-builtins", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can restore official photos." });
      return;
    }
    const restoredCount = restoreHiddenBuiltInPhotos();
    const publishState = publishPhotoLibraryChanges(authResult.actor || "admin");
    res.json({
      ok: true,
      restoredCount,
      photos: listAllPhotos(),
      hiddenBuiltInCount: getHiddenBuiltInCount(),
      hiddenBuiltInIds: getHiddenBuiltInIds(),
      publishState,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to restore official photos.",
    });
  }
});

app.get("/api/photo-library/match", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const q = String(req.query.q || "").trim().slice(0, 260);
  const avoid = String(req.query.avoid || "").trim().slice(0, 80) || undefined;
  if (!q) {
    res.status(400).json({ ok: false, error: "Query parameter q is required." });
    return;
  }
  const match = matchPhotoLibrary(q, avoid);
  if (!match) {
    res.json({ ok: true, matched: false, photo: null });
    return;
  }
  res.json({ ok: true, matched: true, photo: match.item, poolSize: match.poolSize, matchedCategory: match.matchedCategory });
});

app.get("/api/photo-library/file/:fileName", (req, res) => {
  const file = readPhotoLibraryFile(req.params.fileName);
  if (!file) {
    res.status(404).json({ error: "Photo not found." });
    return;
  }
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(file.buffer);
});

app.post("/api/photo-library", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can add photos to the Photo Library." });
      return;
    }
    const { name, category, keywords, description, imageData } = req.body ?? {};
    const item = addPhotoLibraryItem({
      name: String(name || ""),
      category: String(category || "other"),
      keywords,
      description: String(description || ""),
      imageData: String(imageData || ""),
    });
    res.json({
      ok: true,
      photo: item,
      photos: listAllPhotos(),
      hiddenBuiltInCount: getHiddenBuiltInCount(),
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save photo.",
    });
  }
});

app.patch("/api/photo-library/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can edit Photo Library entries." });
      return;
    }
    const { name, category, keywords, description } = req.body ?? {};
    const updated = updatePhotoLibraryItem(req.params.id, {
      name: typeof name === "string" ? name : undefined,
      category: typeof category === "string" ? category : undefined,
      keywords,
      description: typeof description === "string" ? description : undefined,
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: "Photo not found or cannot be edited." });
      return;
    }
    res.json({
      ok: true,
      photo: updated,
      photos: listAllPhotos(),
      hiddenBuiltInCount: getHiddenBuiltInCount(),
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update photo.",
    });
  }
});

app.delete("/api/photo-library/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can delete Photo Library entries." });
      return;
    }
    const result = deletePhotoLibraryItem(req.params.id);
    if (!result.deleted) {
      res.status(400).json({ ok: false, error: result.reason || "Could not delete photo." });
      return;
    }
    const publishState = publishPhotoLibraryChanges(authResult.actor || "admin");
    res.json({
      ok: true,
      photos: listAllPhotos(),
      hiddenBuiltInCount: getHiddenBuiltInCount(),
      hiddenBuiltInIds: getHiddenBuiltInIds(),
      publishState,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete photo.",
    });
  }
});

// --- Persistent Study Notes & Board PYQ Library Routes ---

app.get("/api/study-notes", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const type = typeof req.query.type === "string" ? req.query.type : undefined;
  const classLevel = typeof req.query.classLevel === "string" ? req.query.classLevel : undefined;
  const subject = typeof req.query.subject === "string" ? req.query.subject : undefined;
  const items = listAllStudyNotes({ type, classLevel, subject });
  res.json({
    ok: true,
    items,
    hiddenBuiltInCount: getHiddenBuiltInStudyNotesCount(),
  });
});

app.get("/api/study-notes/file/:fileName", (req, res) => {
  const file = readStudyNotePdfFile(req.params.fileName);
  if (!file) {
    res.status(404).json({ error: "PDF file not found." });
    return;
  }
  const safeName = path.basename(req.params.fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const isDownload = String(req.query.download || "") === "1";
  res.setHeader("Content-Type", file.mimeType || "application/pdf");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `${isDownload ? "attachment" : "inline"}; filename="${safeName}"`
  );
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(file.buffer);
});

app.get("/api/study-notes/upload-file/:fileName", (req, res) => {
  const file = readStudyNoteUploadedFile(req.params.fileName);
  if (!file) {
    res.status(404).json({ error: "Study note file not found." });
    return;
  }
  const safeName = path.basename(req.params.fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const isDownload = String(req.query.download || "") === "1" || file.ext === ".doc" || file.ext === ".docx";
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `${isDownload ? "attachment" : "inline"}; filename="${safeName}"`
  );
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(file.buffer);
});

app.post(
  "/api/study-notes/upload",
  express.raw({
    type: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "image/*",
      "application/octet-stream",
    ],
    limit: "25mb",
  }),
  async (req, res) => {
    try {
      const authResult = await resolveAdminOrFounderCaller(req);
      if (!authResult.ok) {
        res.status(403).json({
          ok: false,
          error: "Only the developer/admin can upload Study Notes.",
        });
        return;
      }
      const callerUid = "admin";
      const callerName = authResult.actor;

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ ok: false, error: "Uploaded file is empty." });
        return;
      }

      const rawMetaHeader = String(req.headers["x-note-meta"] || "").trim();
      if (!rawMetaHeader) {
        res.status(400).json({ ok: false, error: "Missing X-Note-Meta header." });
        return;
      }

      let meta: Record<string, unknown> = {};
      try {
        meta = JSON.parse(Buffer.from(rawMetaHeader, "base64").toString("utf8")) as Record<string, unknown>;
      } catch {
        res.status(400).json({ ok: false, error: "Invalid X-Note-Meta JSON." });
        return;
      }

      const item = addUploadedStudyNoteFile({
        buffer: req.body,
        originalFileName: String(meta.originalFileName || "note.pdf"),
        title: String(meta.title || ""),
        classLevel: String(meta.classLevel || "Class 10"),
        subject: String(meta.subject || "General"),
        chapter: String(meta.chapter || ""),
        summary: meta.summary ? String(meta.summary) : undefined,
        uploadedByUid: callerUid,
        uploadedByName: callerName,
      });

      res.json({ ok: true, item });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to upload Study Notes.",
      });
    }
  }
);

app.post("/api/study-notes", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can upload Study Notes or PYQs." });
      return;
    }
    const item = addStudyNoteLibraryItem(req.body ?? {});
    res.json({ ok: true, item });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save study note.",
    });
  }
});

app.post("/api/study-notes/restore-builtins", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can restore built-in study notes." });
      return;
    }
    const restoredCount = restoreHiddenBuiltInStudyNotes();
    res.json({ ok: true, restoredCount });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to restore study notes.",
    });
  }
});

app.delete("/api/study-notes/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only the developer/admin can delete Study Notes." });
      return;
    }
    const result = deleteStudyNoteLibraryItem(req.params.id);
    if (!result.deleted) {
      res.status(400).json({ ok: false, error: result.reason || "Could not delete study note." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete study note.",
    });
  }
});

// --- Real PDF Book Library Routes (Free Read-Only / Plus & Pro Download / Admin Upload & AI Sync) ---

function toPublicBookPdfItem(item: ReturnType<typeof listBookPdfEntries>[number]) {
  return {
    id: item.id,
    bookNumber: item.bookNumber,
    classId: item.classId,
    medium: item.medium,
    stream: item.stream,
    category: item.category || "book",
    subjectKey: item.subjectKey,
    subBook: item.subBook || "",
    part: item.part || "",
    chapterNumber: item.chapterNumber,
    author: item.author || "",
    section: item.section || "school",
    moreCategory: item.moreCategory || "",
    published: item.published !== false,
    title: item.title,
    titleHi: item.titleHi,
    topic: item.topic,
    topicHi: item.topicHi,
    description: item.description,
    isAllBookPdf: item.isAllBookPdf,
    order: item.order,
    pdfFileName: item.pdfFileName,
    pdfUrl: `/api/book-library/file/${encodeURIComponent(item.pdfFileName)}`,
    cloudPdfUrl: sanitizeCloudPdfUrl(item.cloudPdfUrl) || "",
    cloudStoragePath: item.cloudStoragePath || "",
    cloudBackedUp: Boolean(sanitizeCloudPdfUrl(item.cloudPdfUrl)),
    localFileMissing: !getBookPdfFileInfo(item.pdfFileName),
    fileMissing: !getBookPdfFileInfo(item.pdfFileName) && !sanitizeCloudPdfUrl(item.cloudPdfUrl),
    pdfOriginalName: item.pdfOriginalName,
    pdfSizeBytes: item.pdfSizeBytes,
    pageCount: item.pageCount,
    mcqCount: Array.isArray(item.mcqs) ? item.mcqs.length : 0,
    aiIndexed: Boolean(item.aiIndexed),
    aiIndexedAt: item.aiIndexedAt || "",
    aiSummary: item.aiSummary,
    hasMindMap: Boolean(item.mindMap && item.mindMap.branches?.length),
    diagramCount: Array.isArray(item.diagrams) ? item.diagrams.length : 0,
    autoGenStatus: item.autoGenStatus || "idle",
    autoGenError: item.autoGenError,
    autoGenUpdatedAt: item.autoGenUpdatedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

app.get("/api/book-library", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
  const medium = typeof req.query.medium === "string" ? req.query.medium : undefined;
  const subjectKey = typeof req.query.subjectKey === "string" ? req.query.subjectKey : undefined;
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const subBook = typeof req.query.subBook === "string" ? req.query.subBook : undefined;
  const partRaw = typeof req.query.part === "string" ? Number(req.query.part) : NaN;
  const part = Number.isFinite(partRaw) && partRaw > 0 ? Math.round(partRaw) : undefined;
  const section = typeof req.query.section === "string" ? req.query.section : undefined;
  const moreCategory = typeof req.query.moreCategory === "string" ? req.query.moreCategory : undefined;
  const includeUnpublished = req.query.includeUnpublished === "true";

  let publishedOnly = true;
  if (includeUnpublished) {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (authResult.ok) publishedOnly = false;
  }

  const items = listBookPdfEntries({
    classId,
    medium,
    subjectKey,
    category,
    subBook,
    part,
    section,
    moreCategory,
    publishedOnly,
  }).map(toPublicBookPdfItem);
  res.json({ ok: true, items });
});

app.get("/api/book-library/counts", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const medium = typeof req.query.medium === "string" ? req.query.medium : undefined;
  const counts = getBookPdfCounts(medium);
  res.json({ ok: true, counts });
});

app.get("/api/book-library/mcqs", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
  const medium = typeof req.query.medium === "string" ? req.query.medium : undefined;
  const subjectKey = typeof req.query.subjectKey === "string" ? req.query.subjectKey : undefined;
  const uploadedMcqs = listBookPdfMcqs({ classId, medium, subjectKey });
  const curatedPackMcqs = listCuratedStudyPackMcqs({ classId, medium, subjectKey });
  const seen = new Set<string>();
  const merged: BookPdfMcq[] = [];
  for (const m of [...uploadedMcqs, ...curatedPackMcqs]) {
    const key = String(m.question || "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(m);
  }
  res.json({ ok: true, mcqs: merged });
});

app.get("/api/book-library/study-assets", async (req, res) => {
  const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
  const medium = typeof req.query.medium === "string" ? req.query.medium : undefined;
  const subjectKey = typeof req.query.subjectKey === "string" ? req.query.subjectKey : undefined;
  await seedMissingStudyAssetsOnStartup();
  const assets = listBookPdfStudyAssets({ classId, medium, subjectKey });
  res.json({ ok: true, assets });
});

// --- More Books Custom Categories Routes ---
app.get("/api/book-library/more-categories", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true, categories: listMoreCategories() });
});

app.post("/api/book-library/more-categories", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can add categories." });
      return;
    }
    const { name, nameHi, label, labelHi, description, icon, order } = req.body ?? {};
    const category = addMoreCategory({
      name: String(name || label || ""),
      nameHi: nameHi || labelHi ? String(nameHi || labelHi) : undefined,
      description: description ? String(description) : undefined,
      icon: icon ? String(icon) : undefined,
      order: order !== undefined ? Number(order) : undefined,
    });
    res.json({ ok: true, category, categories: listMoreCategories() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to add category.",
    });
  }
});

app.patch("/api/book-library/more-categories/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can edit categories." });
      return;
    }
    const updated = updateMoreCategory(req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ ok: false, error: "Category not found." });
      return;
    }
    res.json({ ok: true, category: updated, categories: listMoreCategories() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update category.",
    });
  }
});

app.delete("/api/book-library/more-categories/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can delete categories." });
      return;
    }
    const deleted = deleteMoreCategory(req.params.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Category not found." });
      return;
    }
    res.json({ ok: true, categories: listMoreCategories() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete category.",
    });
  }
});

// --- Inspirational Quotes Hub Routes ---
app.get("/api/quotes", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true, quotes: listQuotes() });
});

app.post("/api/quotes", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can add quotes." });
      return;
    }
    const { id, text, author, category } = req.body ?? {};
    const quote = addQuote(
      {
        id: typeof id === "string" ? id : undefined,
        text: String(text || ""),
        author: typeof author === "string" ? author : undefined,
        category: typeof category === "string" ? category : undefined,
      },
      authResult.actor
    );
    res.json({ ok: true, quote, quotes: listQuotes() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to add quote.",
    });
  }
});

app.patch("/api/quotes/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can edit quotes." });
      return;
    }
    const { text, author, category } = req.body ?? {};
    const quote = updateQuote(req.params.id, {
      text: typeof text === "string" ? text : undefined,
      author: typeof author === "string" ? author : undefined,
      category: typeof category === "string" ? category : undefined,
    });
    if (!quote) {
      res.status(404).json({ ok: false, error: "Quote not found." });
      return;
    }
    res.json({ ok: true, quote, quotes: listQuotes() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update quote.",
    });
  }
});

app.delete("/api/quotes/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can delete quotes." });
      return;
    }
    const deleted = deleteQuote(req.params.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Quote not found." });
      return;
    }
    res.json({ ok: true, quotes: listQuotes() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete quote.",
    });
  }
});

app.get("/api/book-library/:id/study-assets", async (req, res) => {
  const rawEntry = getBookPdfById(req.params.id);
  if (!rawEntry) {
    res.status(404).json({ ok: false, error: "Book PDF not found." });
    return;
  }
  const entry = (await ensureRealPdfStudyAssets(rawEntry.id, "system")) || rawEntry;
  const payload = {
    id: entry.id,
    bookNumber: entry.bookNumber,
    title: entry.title,
    titleHi: entry.titleHi,
    topic: entry.topic,
    topicHi: entry.topicHi,
    classId: entry.classId,
    medium: entry.medium,
    subjectKey: entry.subjectKey,
    mcqCount: entry.mcqs?.length || 0,
    aiIndexed: Boolean(entry.aiIndexed),
    aiSummary: entry.aiSummary || "",
    mindMap: entry.mindMap || null,
    diagrams: Array.isArray(entry.diagrams) ? entry.diagrams : [],
    autoGenStatus: entry.autoGenStatus || "ready",
    autoGenError: entry.autoGenError || "",
    autoGenUpdatedAt: entry.autoGenUpdatedAt || "",
  };
  res.json({
    ok: true,
    ...payload,
    assets: payload,
  });
});

app.get("/api/book-library/file/:fileName", (req, res) => {
  const info = getBookPdfFileInfo(req.params.fileName);
  if (!info) {
    const entry = getBookPdfByFileName(req.params.fileName);
    const cloudUrl = entry ? sanitizeCloudPdfUrl(entry.cloudPdfUrl) : undefined;
    if (cloudUrl) {
      res.setHeader("Cache-Control", "public, max-age=300");
      res.redirect(302, cloudUrl);
      return;
    }
    res.status(404).json({ ok: false, error: "PDF book not found." });
    return;
  }
  const { filePath, sizeBytes } = info;
  const safeName = path.basename(req.params.fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const range = req.headers.range;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
  res.setHeader("Cache-Control", "public, max-age=3600");

  if (range) {
    const parts = range.replace(/bytes=/i, "").split("-");
    const start = Number.parseInt(parts[0], 10);
    const end = parts[1] ? Number.parseInt(parts[1], 10) : sizeBytes - 1;
    if (Number.isNaN(start) || start < 0 || start >= sizeBytes || Number.isNaN(end) || end < start) {
      res.status(416).setHeader("Content-Range", `bytes */${sizeBytes}`).end();
      return;
    }
    const clampedEnd = Math.min(end, sizeBytes - 1);
    const chunkSize = clampedEnd - start + 1;
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${clampedEnd}/${sizeBytes}`);
    res.setHeader("Content-Length", String(chunkSize));
    fs.createReadStream(filePath, { start, end: clampedEnd }).pipe(res);
    return;
  }

  res.setHeader("Content-Length", String(sizeBytes));
  fs.createReadStream(filePath).pipe(res);
});

app.get("/api/book-library/download/:id", async (req, res) => {
  try {
    const adminCaller = await resolveAdminOrFounderCaller(req);
    let allowed = adminCaller.ok;

    if (!allowed) {
      const subState = await getServerSubscriptionStatus(req);
      if (subState.planId === "plus" || subState.planId === "pro") {
        allowed = true;
      }
    }

    if (!allowed) {
      res.status(403).json({
        ok: false,
        code: "PLUS_PRO_REQUIRED",
        error: "फ़ोन में PDF डाउनलोड करने के लिए Plus या Pro प्लान चुनें। किताब पढ़ना सबके लिए फ़्री है!",
      });
      return;
    }

    const entry = getBookPdfById(req.params.id);
    if (!entry) {
      res.status(404).json({ ok: false, error: "Book PDF not found." });
      return;
    }
    const fileInfo = getBookPdfFileInfo(entry.pdfFileName);
    if (!fileInfo) {
      const cloudUrl = sanitizeCloudPdfUrl(entry.cloudPdfUrl);
      if (cloudUrl) {
        res.setHeader("Cache-Control", "private, no-store");
        res.redirect(302, cloudUrl);
        return;
      }
      res.status(404).json({ ok: false, error: "Stored PDF file is missing." });
      return;
    }

    const safeDownloadName = path
      .basename(entry.pdfOriginalName || `${entry.bookNumber}_${entry.title}.pdf`)
      .replace(/[^a-zA-Z0-9._\-\s]/g, "_")
      .replace(/\s+/g, "_");
    const finalName = safeDownloadName.toLowerCase().endsWith(".pdf")
      ? safeDownloadName
      : `${safeDownloadName}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `attachment; filename="${finalName}"`);
    res.setHeader("Content-Length", String(fileInfo.sizeBytes));
    res.setHeader("Cache-Control", "private, no-store");
    fs.createReadStream(fileInfo.filePath).pipe(res);
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Download failed.",
    });
  }
});

app.post(
  "/api/book-library/upload",
  express.raw({ type: "application/pdf", limit: "50mb" }),
  async (req, res) => {
    try {
      const authResult = await resolveAdminOrFounderCaller(req);
      if (!authResult.ok) {
        res.status(403).json({
          ok: false,
          error: "Only verified Admin / Owner can upload Book PDFs.",
        });
        return;
      }

      let buffer: Buffer;
      let meta: Record<string, unknown> = {};

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        buffer = req.body;
        const rawMetaHeader = String(req.headers["x-book-meta"] || "").trim();
        if (!rawMetaHeader) {
          res.status(400).json({ ok: false, error: "Missing X-Book-Meta header." });
          return;
        }
        try {
          meta = JSON.parse(Buffer.from(rawMetaHeader, "base64").toString("utf8")) as Record<string, unknown>;
        } catch {
          res.status(400).json({ ok: false, error: "Invalid X-Book-Meta JSON." });
          return;
        }
      } else {
        const bodyObj = (req.body ?? {}) as Record<string, unknown>;
        meta = bodyObj;
        buffer = validateRealPdfDataUrl(String(bodyObj.dataUrl || ""));
      }

      const entry = createBookPdfEntry({
        buffer,
        originalName: String(meta.originalName || meta.fileName || "book.pdf"),
        classId: String(meta.classId || ""),
        medium: String(meta.medium || "both"),
        stream: String(meta.stream || "general"),
        category: meta.category ? String(meta.category) : "book",
        subjectKey: String(meta.subjectKey || ""),
        subBook: meta.subBook ? String(meta.subBook) : undefined,
        part:
          meta.part !== undefined && meta.part !== "" && Number.isFinite(Number(meta.part))
            ? Math.round(Number(meta.part))
            : undefined,
        chapterNumber:
          meta.chapterNumber !== undefined && meta.chapterNumber !== ""
            ? Number(meta.chapterNumber)
            : undefined,
        author: meta.author ? String(meta.author) : undefined,
        section: meta.section === "more_books" ? "more_books" : "school",
        moreCategory: meta.moreCategory ? String(meta.moreCategory) : undefined,
        published: meta.published !== undefined ? Boolean(meta.published) : true,
        bookNumber: meta.bookNumber ? String(meta.bookNumber) : undefined,
        title: String(meta.title || ""),
        titleHi: meta.titleHi ? String(meta.titleHi) : undefined,
        topic: meta.topic ? String(meta.topic) : undefined,
        topicHi: meta.topicHi ? String(meta.topicHi) : undefined,
        description: meta.description ? String(meta.description) : undefined,
        isAllBookPdf: Boolean(meta.isAllBookPdf),
        order: meta.order !== undefined ? Number(meta.order) : undefined,
        pageCount: meta.pageCount !== undefined ? Number(meta.pageCount) : undefined,
        cloudPdfUrl: meta.cloudPdfUrl ? String(meta.cloudPdfUrl) : undefined,
        cloudStoragePath: meta.cloudStoragePath ? String(meta.cloudStoragePath) : undefined,
        uploadedBy: authResult.actor,
      });

      const { entry: classified } = await applyHeuristicChapterClassification(entry, authResult.actor);
      const indexed = indexBookMetadataToNativeAi(classified, authResult.actor);
      triggerAutoStudyGeneration(indexed.id, authResult.actor);
      res.json({ ok: true, item: toPublicBookPdfItem(indexed) });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to upload Book PDF.",
      });
    }
  }
);

app.patch("/api/book-library/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      const onlyPageCount =
        req.body &&
        typeof req.body === "object" &&
        Object.keys(req.body).length === 1 &&
        Number.isFinite(Number(req.body.pageCount)) &&
        Number(req.body.pageCount) > 0 &&
        Number(req.body.pageCount) < 2000;
      const existing = getBookPdfById(req.params.id);
      if (onlyPageCount && existing && existing.pageCount === 0) {
        const patched = updateBookPdfEntry(req.params.id, {
          pageCount: Math.round(Number(req.body.pageCount)),
        });
        res.json({ ok: true, item: patched ? toPublicBookPdfItem(patched) : null });
        return;
      }
      res.status(403).json({ ok: false, error: "Admin authorization required." });
      return;
    }

    const updated = updateBookPdfEntry(req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ ok: false, error: "Book PDF not found." });
      return;
    }
    const indexed = indexBookMetadataToNativeAi(updated, authResult.actor);
    res.json({ ok: true, item: toPublicBookPdfItem(indexed) });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update Book PDF.",
    });
  }
});

app.post("/api/book-library/:id/auto-rename", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can auto-rename Book PDFs." });
      return;
    }
    const result = await autoRenameBookPdf(req.params.id, authResult.actor);
    if ("error" in result) {
      res.status(result.error.toLowerCase().includes("not found") ? 404 : 400).json({
        ok: false,
        error: result.error,
      });
      return;
    }
    res.json({ ok: true, item: toPublicBookPdfItem(result.entry), source: result.source });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Auto-rename failed.",
    });
  }
});

app.post(
  "/api/book-library/:id/replace-pdf",
  express.raw({ type: "application/pdf", limit: "50mb" }),
  async (req, res) => {
    try {
      const authResult = await resolveAdminOrFounderCaller(req);
      if (!authResult.ok) {
        res.status(403).json({
          ok: false,
          error: "Only verified Admin / Owner can replace Book PDFs.",
        });
        return;
      }

      let buffer: Buffer;
      let originalName = "book.pdf";
      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        buffer = req.body;
        const rawMetaHeader = String(req.headers["x-book-meta"] || "").trim();
        if (rawMetaHeader) {
          try {
            const meta = JSON.parse(Buffer.from(rawMetaHeader, "base64").toString("utf8")) as Record<string, unknown>;
            if (meta.originalName) originalName = String(meta.originalName);
          } catch {
            // keep default filename
          }
        }
      } else {
        const bodyObj = (req.body ?? {}) as Record<string, unknown>;
        buffer = validateRealPdfDataUrl(String(bodyObj.dataUrl || ""));
        if (bodyObj.originalName) originalName = String(bodyObj.originalName);
      }

      const updated = replaceBookPdfBinary(req.params.id, buffer, originalName);
      if (!updated) {
        res.status(404).json({ ok: false, error: "Book PDF entry not found." });
        return;
      }
      const indexed = indexBookMetadataToNativeAi(updated, authResult.actor);
      triggerAutoStudyGeneration(updated.id, authResult.actor);
      res.json({ ok: true, item: toPublicBookPdfItem(indexed) });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to replace PDF file.",
      });
    }
  }
);

app.delete("/api/book-library/clear-all", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can clear Book Library PDFs." });
      return;
    }
    const result = clearAllBookPdfEntries();
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to clear Book Library PDFs.",
    });
  }
});

app.delete("/api/book-library/:id", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Only verified Admin can delete Book PDFs." });
      return;
    }
    const result = deleteBookPdfEntry(req.params.id);
    if (!result.deleted) {
      res.status(404).json({ ok: false, error: result.reason || "Book PDF not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete Book PDF.",
    });
  }
});

app.post("/api/book-library/:id/generate-mcqs", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Admin authorization required." });
      return;
    }
    const targetCount = Math.min(25, Math.max(5, Number(req.body?.count) || 12));
    const result = await generateMcqsForBookWithFallback(req.params.id, targetCount, authResult.actor);
    if (!result.ok) {
      res.status(404).json({ ok: false, error: ("error" in result && result.error) || "Book PDF not found." });
      return;
    }
    res.json({
      ok: true,
      mcqCount: result.mcqCount,
      source: result.source,
      item: toPublicBookPdfItem(result.entry),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to generate MCQs from PDF.",
    });
  }
});

app.post("/api/book-library/:id/index-native-ai", async (req, res) => {
  try {
    const authResult = await resolveAdminOrFounderCaller(req);
    if (!authResult.ok) {
      res.status(403).json({ ok: false, error: "Admin authorization required." });
      return;
    }
    const entry = getBookPdfById(req.params.id);
    if (!entry) {
      res.status(404).json({ ok: false, error: "Book PDF not found." });
      return;
    }
    const fileInfo = getBookPdfFileInfo(entry.pdfFileName);
    if (!fileInfo) {
      res.status(404).json({ ok: false, error: "Stored PDF file is missing." });
      return;
    }
    if (fileInfo.sizeBytes > 18 * 1024 * 1024) {
      res.status(400).json({
        ok: false,
        error: "PDF size is larger than 18 MB for automatic Native AI indexing.",
      });
      return;
    }

    const pdfBase64 = fs.readFileSync(fileInfo.filePath).toString("base64");
    const analysis = await analyzePdfDocument({
      pdfBase64,
      fileName: entry.pdfOriginalName,
      language: entry.medium === "english" ? "English" : "Hindi",
    });

    const summaryText = String(analysis.shortSummary || analysis.detailedSummary || analysis.whatsInside || "").trim();
    const keyLines = Array.isArray(analysis.keyPoints)
      ? analysis.keyPoints.map((k) => `- ${k}`).join("\n")
      : "";
    const answerBlock = [summaryText, keyLines].filter(Boolean).join("\n\n").slice(0, 2400);

    upsertKnowledgeEntry({
      id: `bookkb_${entry.id}`,
      normalizedQuery: `class ${entry.classId} ${entry.subjectKey} ${entry.title} ${entry.topic}`.toLowerCase(),
      subject: `Class ${entry.classId} ${entry.subjectKey}`,
      answer: answerBlock || `${entry.title} (${entry.topic}) textbook uploaded in Book Library.`,
      status: "VERIFIED",
      verifiedBy: authResult.actor,
    });

    const updated = markBookPdfAiIndexed(entry.id, summaryText || entry.title);
    res.json({ ok: true, item: updated ? toPublicBookPdfItem(updated) : null });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to index PDF into Native AI.",
    });
  }
});

app.post("/api/book-library/generate-missing-study-assets", async (req, res) => {
  const authResult = await resolveAdminOrFounderCaller(req);
  if (!authResult.ok) {
    res.status(403).json({ ok: false, error: "Admin access required." });
    return;
  }
  const body = (req.body || {}) as {
    classId?: string;
    subjectKey?: string;
    medium?: string;
  };
  const filters: { classId?: string; subjectKey?: string; medium?: string } = {};
  if (typeof body.classId === "string" && body.classId.trim()) filters.classId = body.classId.trim();
  if (typeof body.subjectKey === "string" && body.subjectKey.trim()) filters.subjectKey = body.subjectKey.trim();
  if (typeof body.medium === "string" && body.medium.trim()) filters.medium = body.medium.trim();
  const ids = triggerMissingStudyAssets(authResult.actor, filters);
  res.json({ ok: true, queuedCount: ids.length, ids });
});

app.post("/api/book-library/:id/generate-study-assets", async (req, res) => {
  const authResult = await resolveAdminOrFounderCaller(req);
  if (!authResult.ok) {
    res.status(403).json({ ok: false, error: "Admin access required." });
    return;
  }
  try {
    const result = await runAutoStudyGeneration(req.params.id, authResult.actor);
    if (!result.ok) {
      const msg = ("error" in result && result.error) || "Failed to generate study assets.";
      const status = /not found/i.test(msg)
        ? 404
        : /already in progress|already running/i.test(msg)
          ? 409
          : /18\s*mb|size/i.test(msg)
            ? 400
            : 500;
      res.status(status).json({ ok: false, error: msg });
      return;
    }
    const entry = result.entry;
    res.json({
      ok: true,
      mcqCount: entry.mcqs?.length || 0,
      hasMindMap: Boolean(entry.mindMap && entry.mindMap.branches?.length),
      diagramCount: entry.diagrams?.length || 0,
      item: toPublicBookPdfItem(entry),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to generate study assets.",
    });
  }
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
      sanitizeLanguageLabel(language, "Hinglish"),
      req.body?.examMode && typeof req.body.examMode === "object"
        ? {
            enabled: Boolean(req.body.examMode.enabled),
            targetExam: typeof req.body.examMode.targetExam === "string" ? req.body.examMode.targetExam.slice(0, 80) : undefined,
            priorityFilter: typeof req.body.examMode.priorityFilter === "string" ? req.body.examMode.priorityFilter.slice(0, 20) : undefined,
          }
        : undefined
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
    const grounded = await askVoiceAssistantWithSources(
      query,
      sanitizeHistory(history),
      sanitizeLanguageLabel(language, "auto"),
      typeof memoryContext === "string" ? memoryContext.slice(0, 3600) : undefined,
      isDev
    );
    if (!grounded.isLiveGrounded && !shouldAttachLiveSearch(query)) {
      recordAutoKnowledge({
        question: query,
        answer: grounded.text,
        language: sanitizeLanguageLabel(language, "Hindi"),
        category: "Voice Q&A",
      });
    }
    res.json({
      text: grounded.text,
      sources: grounded.sources,
      isLiveGrounded: grounded.isLiveGrounded,
      credits: gate.credits,
    });
  } catch (error) {
    const fallbackHit = lookupAutoKnowledge(String(req.body?.query || ""));
    if (fallbackHit) {
      res.json({
        text: fallbackHit.answer,
        fromOfflineBrain: true,
        category: fallbackHit.category,
      });
      return;
    }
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
      sanitizeLanguageLabel(language, "Bilingual"),
      req.body?.examMode && typeof req.body.examMode === "object"
        ? {
            enabled: Boolean(req.body.examMode.enabled),
            targetExam: typeof req.body.examMode.targetExam === "string" ? req.body.examMode.targetExam.slice(0, 80) : undefined,
            priorityFilter: typeof req.body.examMode.priorityFilter === "string" ? req.body.examMode.priorityFilter.slice(0, 20) : undefined,
          }
        : undefined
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
      sanitizeLanguageLabel(language, "Bilingual"),
      req.body?.examMode && typeof req.body.examMode === "object"
        ? {
            enabled: Boolean(req.body.examMode.enabled),
            targetExam: typeof req.body.examMode.targetExam === "string" ? req.body.examMode.targetExam.slice(0, 80) : undefined,
            priorityFilter: typeof req.body.examMode.priorityFilter === "string" ? req.body.examMode.priorityFilter.slice(0, 20) : undefined,
          }
        : undefined
    );
    res.json({ questions, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/exam-mode", async (req, res) => {
  try {
    const { topic, targetExam, language, questionCount } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Please enter a chapter or topic to analyze for exams." });
      return;
    }
    const gate = await enforceServerPlanAndCredits(req, {
      action: "quizGenerate",
      requiredFeature: "basicQuiz",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }
    const pack = await generateExamPriorityPack({
      topic: topic.trim().slice(0, 220),
      targetExam: typeof targetExam === "string" ? targetExam.trim().slice(0, 80) : "Board & Competitive Exams",
      language: sanitizeLanguageLabel(language, "Hindi"),
      questionCount: typeof questionCount === "number" ? Math.max(3, Math.min(10, Math.floor(questionCount))) : 5,
    });
    res.json({ pack, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/analyze-pdf", async (req, res) => {
  try {
    const { pdfDataUrl, pdfFileName, textContent, fileName, language } = req.body ?? {};
    let pdfBase64: string | undefined;
    let resolvedName = typeof fileName === "string" ? fileName.trim().slice(0, 140) : "Study Document";

    if (typeof pdfDataUrl === "string" && pdfDataUrl.trim()) {
      const { buffer } = validatePdfDataUrl(pdfDataUrl);
      pdfBase64 = buffer.toString("base64");
    } else if (typeof pdfFileName === "string" && pdfFileName.trim()) {
      const stored = readStudyNotePdfFile(pdfFileName);
      if (!stored) {
        res.status(404).json({ error: "Stored PDF file not found." });
        return;
      }
      pdfBase64 = stored.buffer.toString("base64");
      if (!fileName) resolvedName = path.basename(pdfFileName);
    }

    const safeText = typeof textContent === "string" ? textContent.trim().slice(0, 28000) : "";
    if (!pdfBase64 && !safeText) {
      res.status(400).json({ error: "Please upload a PDF file or provide note text to summarize." });
      return;
    }

    const gate = await enforceServerPlanAndCredits(req, {
      action: "summarize",
      requiredFeature: "summaryGenerator",
    });
    if ("error" in gate) {
      res.status(gate.status).json({ error: gate.error, code: gate.code, credits: gate.credits });
      return;
    }

    const analysis = await analyzePdfDocument({
      pdfBase64,
      textContent: safeText || undefined,
      fileName: resolvedName,
      language: sanitizeLanguageLabel(language, "Hindi"),
    });
    res.json({ analysis, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/live-current-affairs", async (req, res) => {
  try {
    const { mode, category, language, count, excludeQuestions } = req.body ?? {};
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
      count: typeof count === "number" ? count : 12,
      excludeQuestions: Array.isArray(excludeQuestions)
        ? excludeQuestions.map((x) => String(x || "").slice(0, 140)).filter(Boolean).slice(0, 40)
        : undefined,
    });
    res.json({ ...result, credits: gate.credits });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/translate-current-affairs", async (req, res) => {
  try {
    const { items, targetLanguage } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: "items array is required." });
      return;
    }
    const safeLang = sanitizeLanguageLabel(targetLanguage, "English");
    const translated = await translateCurrentAffairsItems({
      items: items.slice(0, 25),
      targetLanguage: safeLang,
    });
    res.json({ items: translated, language: safeLang });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

// ================= HYBRID AI ROUTER & VERSIONED KB ROUTES =================
app.get("/api/hybrid/config", (_req, res) => {
  res.json(getHybridConfig());
});

app.post("/api/hybrid/config", requireAdminAuth, (req, res) => {
  try {
    const next = updateHybridConfig(req.body || {});
    res.json(next);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid hybrid config." });
  }
});

app.get("/api/hybrid/metrics", (_req, res) => {
  res.json(getHybridMetricsSnapshot());
});

app.get("/api/hybrid/gaps", (_req, res) => {
  res.json({ gaps: getTopKnowledgeGaps(30) });
});

app.get("/api/hybrid/status", (_req, res) => {
  res.json(getHybridSystemStatus());
});

app.post("/api/hybrid/feedback", (req, res) => {
  try {
    const body = req.body ?? {};
    if (!isNonEmptyString(body.query) || !isNonEmptyString(body.answer)) {
      res.status(400).json({ error: "query and answer are required." });
      return;
    }
    const rating = body.rating === "rejected" ? "rejected" : body.rating === "approved" ? "approved" : null;
    if (!rating) {
      res.status(400).json({ error: "rating must be 'approved' or 'rejected'." });
      return;
    }
    const validSources = new Set(["NATIVE_AI", "LOCAL_LLM", "EXTERNAL_GEMINI", "EXTERNAL_ALT", "CACHE"]);
    const result = recordHybridFeedback({
      requestId: typeof body.requestId === "string" ? body.requestId : undefined,
      query: String(body.query),
      answer: String(body.answer),
      subject: typeof body.subject === "string" ? body.subject : undefined,
      rating,
      correction: typeof body.correction === "string" ? body.correction : undefined,
      source: typeof body.source === "string" && validSources.has(body.source) ? (body.source as any) : undefined,
      userId: typeof body.userId === "string" ? body.userId : undefined,
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record feedback." });
  }
});

app.get("/api/hybrid/feedback/stats", requireAdminAuth, (_req, res) => {
  res.json(getHybridFeedbackStats());
});

app.post("/api/hybrid/circuit/reset", requireAdminAuth, (_req, res) => {
  res.json({ circuitBreaker: resetCircuitBreaker() });
});

// Admin Hybrid AI Control Center aliases
app.get("/api/admin/hybrid/status", requireAdminAuth, (_req, res) => {
  const config = getHybridConfig();
  const snap = getHybridMetricsSnapshot();
  const systemStatus = getHybridSystemStatus();
  const total = snap.totalRequests || 0;
  const nativeCount = (snap.bySource.NATIVE_AI || 0) + (snap.bySource.LOCAL_LLM || 0) + (snap.bySource.CACHE || 0);
  const externalCount = (snap.bySource.EXTERNAL_GEMINI || 0) + (snap.bySource.EXTERNAL_ALT || 0);
  res.json({
    config,
    metrics: {
      nativePercent: total > 0 ? Math.round((nativeCount / total) * 100) : 0,
      externalPercent: total > 0 ? Math.round((externalCount / total) * 100) : 0,
      totalRequests: total,
      totalTokens: snap.totalInputTokens + snap.totalOutputTokens,
      estimatedCostUsd: snap.monthlyCostUsd,
      kbSize: snap.verifiedKnowledgeCount + snap.candidateKnowledgeCount,
      verifiedCount: snap.verifiedKnowledgeCount,
      learningQueueCount: snap.candidateKnowledgeCount,
    },
    circuitBreaker: systemStatus.circuitBreaker,
    feedback: systemStatus.feedback,
    independencePhase: systemStatus.independencePhase,
    services: systemStatus.services,
    quota: systemStatus.quota,
  });
});

app.get("/api/admin/hybrid/systems", requireAdminAuth, (_req, res) => {
  res.json(getFull30SystemHealth());
});

app.post("/api/admin/hybrid/quota/reset", requireAdminAuth, (_req, res) => {
  res.json(resetQuotaAndCircuit());
});

app.put("/api/admin/hybrid/config", requireAdminAuth, (req, res) => {
  try {
    const next = updateHybridConfig(req.body || {});
    res.json(next);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid hybrid config." });
  }
});

app.get("/api/hybrid/knowledge", (_req, res) => {
  res.json({ entries: listKnowledgeEntries() });
});

app.post("/api/hybrid/knowledge", requireAdminAuth, (req, res) => {
  try {
    const { id, normalizedQuery, subject, answer, status, verifiedBy } = req.body ?? {};
    if (!isNonEmptyString(normalizedQuery) || !isNonEmptyString(answer)) {
      res.status(400).json({ error: "normalizedQuery and answer are required." });
      return;
    }
    const entry = upsertKnowledgeEntry({
      id: typeof id === "string" ? id : undefined,
      normalizedQuery,
      subject: typeof subject === "string" ? subject : "General",
      answer,
      status: status === "CANDIDATE" || status === "VERIFIED" || status === "REJECTED" || status === "ARCHIVED" ? status : "VERIFIED",
      verifiedBy: typeof verifiedBy === "string" ? verifiedBy : "admin",
    });
    res.json({ entry });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to save knowledge entry." });
  }
});

app.patch("/api/hybrid/knowledge/:id/status", requireAdminAuth, (req, res) => {
  const { status, verifiedBy } = req.body ?? {};
  const valid = new Set(["CANDIDATE", "VERIFIED", "REJECTED", "ARCHIVED"]);
  if (typeof status !== "string" || !valid.has(status)) {
    res.status(400).json({ error: "Invalid status." });
    return;
  }
  const updated = setKnowledgeEntryStatus(req.params.id, status as any, typeof verifiedBy === "string" ? verifiedBy : "admin");
  if (!updated) {
    res.status(404).json({ error: "Knowledge entry not found." });
    return;
  }
  res.json({ entry: updated });
});

app.post("/api/hybrid/query", async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!isNonEmptyString(body.query)) {
      res.status(400).json({ error: "query is required." });
      return;
    }
    const result = await routeHybridRequest(
      {
        sessionId: typeof body.sessionId === "string" ? body.sessionId : `sess_${Date.now()}`,
        userId: typeof body.userId === "string" ? body.userId : "anon",
        query: String(body.query).trim().slice(0, 2000),
        subject: typeof body.subject === "string" ? body.subject.slice(0, 80) : undefined,
        featureContext:
          ["STUDY_ASSISTANT", "SCAN_SOLVE", "VOICE", "QUIZ", "NOTES", "TRANSLATION"].includes(body.featureContext)
            ? body.featureContext
            : "STUDY_ASSISTANT",
        language: sanitizeLanguageLabel(body.language, "Hindi"),
        routingModeOverride:
          ["NATIVE_PRIORITY", "BALANCED_HYBRID", "EXTERNAL_PRIORITY", "OFFLINE"].includes(body.routingModeOverride)
            ? body.routingModeOverride
            : undefined,
        privacyConsent: {
          allowPersonalContext: Boolean(body.privacyConsent?.allowPersonalContext),
          allowExternalSend: body.privacyConsent?.allowExternalSend !== false,
        },
      },
      async (query, language, subject) => {
        const prompt = `${subject ? `[Subject: ${subject}] ` : ""}${query}`;
        const reply = await askDoubtTeacherStyle(prompt, undefined, sanitizeLanguageLabel(language, "Hindi"), []);
        return typeof reply === "string" ? reply : String((reply as any)?.text || (reply as any)?.answer || "");
      }
    );
    res.json(result);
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
    const safeQ = typeof question === "string" ? question : "";
    const grounded = await askDoubtTeacherStyleWithSources(
      safeQ,
      typeof image === "string" ? image : undefined,
      sanitizeLanguageLabel(language, "Hinglish"),
      sanitizeHistory(history),
      typeof memoryContext === "string" ? memoryContext.slice(0, 3600) : undefined,
      isDev
    );
    if (
      !isNonEmptyString(image) &&
      safeQ.trim() &&
      !grounded.isLiveGrounded &&
      !shouldAttachLiveSearch(safeQ)
    ) {
      recordAutoKnowledge({
        question: safeQ,
        answer: grounded.text,
        language: sanitizeLanguageLabel(language, "Hindi"),
        category: "Doubt Q&A",
      });
    }
    res.json({
      text: grounded.text,
      sources: grounded.sources,
      isLiveGrounded: grounded.isLiveGrounded,
      credits: gate.credits,
    });
  } catch (error) {
    const hasImg = isNonEmptyString(req.body?.image);
    const rawQ = String(req.body?.question || "").trim();
    const fallbackHit = !hasImg && rawQ ? lookupAutoKnowledge(rawQ) : null;
    if (fallbackHit) {
      res.json({
        text: fallbackHit.answer,
        fromOfflineBrain: true,
        category: fallbackHit.category,
      });
      return;
    }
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

app.use(
  "/assets/avatar/generated",
  express.static(GENERATED_AVATAR_DIR, { maxAge: "7d" })
);

app.get("/api/avatar/video-status", (req, res) => {
  const voiceId = sanitizeVoiceId(req.query.voiceId);
  if (!voiceId) {
    res.json({ exists: false, videoUrl: null });
    return;
  }
  res.json(getGeneratedAvatarVideoInfo(voiceId));
});

// =========================================================================
// Google Play Store Compliance Endpoints
// =========================================================================
const COMPLIANCE_DATA_DIR = path.join(process.cwd(), "data");
const DELETION_REQUESTS_FILE = path.join(COMPLIANCE_DATA_DIR, "account_deletion_requests.json");
const SAFETY_REPORTS_FILE = path.join(COMPLIANCE_DATA_DIR, "safety_reports.json");

const publicComplianceRateMap = new Map<string, number[]>();
const isPublicComplianceRateLimited = (ip: string, limit = 8, windowMs = 60 * 60 * 1000): boolean => {
  const now = Date.now();
  const prev = (publicComplianceRateMap.get(ip) || []).filter((t) => now - t < windowMs);
  if (prev.length >= limit) {
    publicComplianceRateMap.set(ip, prev);
    return true;
  }
  prev.push(now);
  publicComplianceRateMap.set(ip, prev);
  return false;
};

const appendComplianceJsonRecord = (filePath: string, record: Record<string, unknown>) => {
  try {
    fs.mkdirSync(COMPLIANCE_DATA_DIR, { recursive: true });
    let list: unknown[] = [];
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Array.isArray(parsed)) list = parsed;
    }
    list.push(record);
    if (list.length > 5000) list = list.slice(-5000);
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err) {
    console.warn("[Compliance] Failed to persist record:", err instanceof Error ? err.message : err);
  }
};

// Digital Asset Links for Trusted Web Activity (TWA) / Android App Link verification
app.get("/.well-known/assetlinks.json", (_req, res) => {
  const packageName = String(process.env.PLAY_STORE_PACKAGE_NAME || "").trim();
  const fingerprintsRaw = String(process.env.PLAY_STORE_SHA256_FINGERPRINTS || "").trim();
  const sha256CertFingerprints = fingerprintsRaw
    .split(",")
    .map((fp) => fp.trim().toUpperCase())
    .filter((fp) => /^[0-9A-F:]{59,95}$/.test(fp));

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "public, max-age=3600");

  if (!packageName || sha256CertFingerprints.length === 0) {
    res.json([]);
    return;
  }

  res.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: sha256CertFingerprints,
      },
    },
  ]);
});

// Authenticated in-app account deletion cleanup (avatar, server profile, ticket log)
app.post("/api/account/delete", async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || "");
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearer) {
      res.status(401).json({ error: "Authorization token is required." });
      return;
    }

    const identity = await verifyFirebaseIdToken(bearer);
    if (!identity || !identity.uid) {
      res.status(401).json({ error: "Invalid or expired authentication token." });
      return;
    }

    const uid = String(identity.uid).trim();
    const email = String(identity.email || "").trim().toLowerCase();
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 400) : "";

    let avatarDeleted = false;
    let profileDeleted = false;
    try {
      deleteUserAvatarImage(uid);
      avatarDeleted = true;
    } catch {
      // Non-fatal if avatar file is absent
    }
    try {
      profileDeleted = Boolean(deleteStudentProfileDetails(uid));
    } catch {
      // Non-fatal if profile record is absent
    }

    const ticketId = `DEL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    appendComplianceJsonRecord(DELETION_REQUESTS_FILE, {
      ticketId,
      source: "in_app_authenticated",
      uid,
      email,
      reason,
      avatarDeleted,
      profileDeleted,
      status: "processed_client_and_server",
      createdAt: new Date().toISOString(),
    });

    res.json({
      ok: true,
      ticketId,
      avatarDeleted,
      profileDeleted,
    });
  } catch (err) {
    console.error("[Account Delete] Error:", err);
    res.status(500).json({ error: "Failed to process account deletion." });
  }
});

// Public web account deletion request (Play Store requirement for logged-out / uninstalled users)
app.post("/api/account/deletion-request", (req, res) => {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  if (isPublicComplianceRateLimited(`del:${ip}`, 6)) {
    res.status(429).json({ error: "Too many requests. Please try again later." });
    return;
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 180) : "";
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 400) : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }

  const ticketId = `DELREQ-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  appendComplianceJsonRecord(DELETION_REQUESTS_FILE, {
    ticketId,
    source: "public_web_form",
    email,
    reason,
    status: "pending_review",
    createdAt: new Date().toISOString(),
  });

  res.json({ ok: true, ticketId });
});

// Child / Student Safety & AI Content Report submission
app.post("/api/safety/report", (req, res) => {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  if (isPublicComplianceRateLimited(`safe:${ip}`, 10)) {
    res.status(429).json({ error: "Too many reports submitted. Please try again later." });
    return;
  }

  const category = typeof req.body?.category === "string" ? req.body.category.trim().slice(0, 60) : "general_safety";
  const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 1200) : "";
  const contactEmail = typeof req.body?.contactEmail === "string" ? req.body.contactEmail.trim().toLowerCase().slice(0, 180) : "";

  if (description.length < 6) {
    res.status(400).json({ error: "Please describe the issue in at least a few words." });
    return;
  }
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    res.status(400).json({ error: "Please enter a valid contact email or leave it blank." });
    return;
  }

  const ticketId = `SAFE-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  appendComplianceJsonRecord(SAFETY_REPORTS_FILE, {
    ticketId,
    category,
    description,
    contactEmail: contactEmail || null,
    status: "open",
    createdAt: new Date().toISOString(),
  });

  res.json({ ok: true, ticketId });
});

app.post("/api/avatar/animate-portrait", async (req, res) => {
  try {
    const { voiceId, avatarUrl, speakerName, gender, isKid, isCartoon } = req.body ?? {};
    const safeId = sanitizeVoiceId(voiceId);
    if (!safeId) {
      res.status(400).json({ error: "Valid voiceId is required." });
      return;
    }
    const result = await generateTalkingAvatarVideo({
      voiceId: safeId,
      avatarUrl: typeof avatarUrl === "string" ? avatarUrl : undefined,
      speakerName: typeof speakerName === "string" ? speakerName.slice(0, 60) : undefined,
      gender: typeof gender === "string" ? gender.slice(0, 20) : undefined,
      isKid: Boolean(isKid),
      isCartoon: Boolean(isCartoon),
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/whiteboard", async (req, res) => {
  try {
    const { topic, language, mode, speakerName, source } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Topic is required." });
      return;
    }
    const safeMode =
      mode === "solve" ||
      mode === "diagram" ||
      mode === "definition" ||
      mode === "mindmap"
        ? mode
        : "notes";
    const safeSource = source === "voice" ? "voice" : "manual";
    const rawTopic = String(topic).trim().slice(0, 320);
    const safeLang = resolveWhiteboardLanguage(
      typeof language === "string" ? language : "Hindi",
      rawTopic
    );
    const cleanedTopic =
      safeSource === "voice"
        ? sanitizeSpokenBoardTopic(rawTopic) || rawTopic
        : rawTopic;

    // Never allow generic "Smart Whiteboard" as the actual diagram/lesson topic!
    if (/^(smart\s*white\s*board|white\s*board|स्मार्ट\s*व्हाइटबोर्ड|व्हाइटबोर्ड)$/i.test(cleanedTopic.trim())) {
      res.status(400).json({ error: "Please specify an exact study topic." });
      return;
    }

    const speaker = typeof speakerName === "string" ? speakerName.slice(0, 60) : "NIRAJ AI";

    // Instant Photo Library match for Founder/Developer (rotating 9 real photos), Family, or Custom Extra photos (e.g., Taj Mahal, India Gate)
    const asksForPhotoOrVisual =
      safeMode === "diagram" ||
      /\b(photo|image|pic|picture|tasveer|dikhao|show|portrait|chitra)\b|फोटो|तस्वीर|इमेज|चित्र|दिखाओ/i.test(cleanedTopic);
    const photoMatch = asksForPhotoOrVisual ? matchPhotoLibrary(cleanedTopic) : null;
    if (photoMatch) {
      const catMeta = PHOTO_CATEGORY_LABELS[photoMatch.matchedCategory];
      const isEng = safeLang === "English";
      const catLabel = isEng ? catMeta.en : catMeta.hi;
      const desc =
        photoMatch.item.description ||
        (isEng
          ? `${photoMatch.item.name} — real verified photo from ${catLabel}.`
          : `${photoMatch.item.name} — ${catLabel} की वास्तविक तस्वीर।`);
      res.json({
        title: photoMatch.item.name,
        subject: catLabel,
        language: safeLang,
        lines: [desc],
        diagramTitle: photoMatch.item.name.slice(0, 60),
        imageUrl: photoMatch.item.imageUrl,
        usedFallback: false,
      });
      return;
    }

    if (safeMode === "diagram") {
      // Run lesson notes AND exact realistic textbook diagram IN PARALLEL so fallback titles NEVER poison the diagram!
      const [lessonOutcome, diagramOutcome] = await Promise.allSettled([
        generateWhiteboardLesson({
          topic: cleanedTopic,
          language: safeLang,
          mode: "diagram",
          speakerName: speaker,
          source: safeSource,
        }),
        generateStudyDiagram({
          topic: cleanedTopic.slice(0, 180),
          style: "standard",
          language: safeLang,
          skipNotesIfImage: true,
        }),
      ]);

      const diagramResult =
        diagramOutcome.status === "fulfilled" ? diagramOutcome.value : null;
      const lesson =
        lessonOutcome.status === "fulfilled"
          ? lessonOutcome.value
          : {
              title: diagramResult?.title || cleanedTopic.slice(0, 80),
              subject: diagramResult?.subject || "Science",
              lines:
                diagramResult?.keyPoints?.length
                  ? diagramResult.keyPoints
                  : [
                      safeLang === "English"
                        ? `Labeled study diagram for ${cleanedTopic}.`
                        : `${cleanedTopic} का लेबल्ड अध्ययन चित्र।`,
                    ],
              summary: diagramResult?.summary,
              diagramTitle: diagramResult?.title || cleanedTopic.slice(0, 60),
              usedFallback: false,
            };

      if (diagramResult?.imageUrl) {
        lesson.imageUrl = diagramResult.imageUrl;
        lesson.diagramSvg = undefined;
      } else if (diagramResult?.svg && diagramResult.svg.includes("<svg")) {
        lesson.diagramSvg = diagramResult.svg;
      }
      if (diagramResult) {
        lesson.diagramTitle = (diagramResult.title || cleanedTopic).slice(0, 60);
        if (lesson.usedFallback || /^(smart\s*whiteboard|स्मार्ट\s*व्हाइटबोर्ड)$/i.test(lesson.title)) {
          lesson.title = diagramResult.title || cleanedTopic.slice(0, 80);
          lesson.subject = diagramResult.subject || lesson.subject;
          if (diagramResult.keyPoints?.length) {
            lesson.lines = diagramResult.keyPoints.slice(0, 6);
          }
        }
        if (diagramResult.summary) {
          lesson.summary = diagramResult.summary.slice(0, 160);
        }
      }

      lesson.language = safeLang;
      if (diagramOutcome.status === "rejected") {
        const formatted = formatGeminiError(diagramOutcome.reason);
        console.warn("Whiteboard diagram fallback:", formatted.message.slice(0, 180));
      }
      res.json(lesson);
      return;
    }

    const lesson = await generateWhiteboardLesson({
      topic: cleanedTopic,
      language: safeLang,
      mode: safeMode,
      speakerName: speaker,
      source: safeSource,
    });
    res.json(lesson);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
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
    const { text, voice, style, voiceId, gender, language } = req.body ?? {};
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
    const cleanLanguage =
      typeof language === "string" && language.trim().length > 0
        ? sanitizeLanguageLabel(language, "Hindi")
        : undefined;
    const trimmedText = text.trim().slice(0, 1400);
    const cacheKey = makeTtsCacheKey(
      trimmedText,
      `${cleanVoiceId || ""}:${cleanVoice}:${cleanGender || ""}:${cleanLanguage || "auto"}`,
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
        language: cleanLanguage,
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
      ...(!useSearch ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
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

// --- Approximate Device Location (Best-effort Geo Headers + Cached IP Lookup, never exposes raw IP) ---
const geoLookupCache = new Map<string, { region: string; city: string; country: string; timezone: string; exp: number }>();

app.get("/api/device/info", async (req, res) => {
  const headerRegion =
    String(
      req.headers["x-appengine-region"] ||
        req.headers["x-vercel-ip-country-region"] ||
        req.headers["cf-region"] ||
        ""
    )
      .trim()
      .slice(0, 64);
  const headerCity =
    String(
      req.headers["x-appengine-city"] ||
        req.headers["x-vercel-ip-city"] ||
        req.headers["cf-ipcity"] ||
        ""
    )
      .trim()
      .slice(0, 64);
  const headerCountry =
    String(
      req.headers["x-appengine-country"] ||
        req.headers["cf-ipcountry"] ||
        req.headers["x-vercel-ip-country"] ||
        ""
    )
      .trim()
      .slice(0, 64);

  if (headerRegion || headerCity || (headerCountry && headerCountry !== "ZZ")) {
    res.json({
      region: headerRegion,
      city: headerCity,
      country: headerCountry === "IN" ? "India" : headerCountry,
      timezone: "Asia/Kolkata",
      source: "proxy-headers",
    });
    return;
  }

  const clientIp = (
    typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0].trim()
      : req.socket.remoteAddress || ""
  ).replace(/^::ffff:/, "");

  const isLocal =
    !clientIp ||
    clientIp === "127.0.0.1" ||
    clientIp === "::1" ||
    clientIp.startsWith("10.") ||
    clientIp.startsWith("192.168.") ||
    clientIp.startsWith("172.");

  if (isLocal) {
    res.json({ region: "", city: "", country: "India", timezone: "Asia/Kolkata", source: "local" });
    return;
  }

  const cached = geoLookupCache.get(clientIp);
  if (cached && cached.exp > Date.now()) {
    res.json({
      region: cached.region,
      city: cached.city,
      country: cached.country,
      timezone: cached.timezone,
      source: "cache",
    });
    return;
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    const geoRes = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}?fields=success,country,region,city,timezone`, {
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer));
    if (geoRes.ok) {
      const geoJson = (await geoRes.json()) as any;
      if (geoJson && geoJson.success !== false) {
        const entry = {
          region: typeof geoJson.region === "string" ? geoJson.region.slice(0, 64) : "",
          city: typeof geoJson.city === "string" ? geoJson.city.slice(0, 64) : "",
          country: typeof geoJson.country === "string" ? geoJson.country.slice(0, 64) : "",
          timezone:
            typeof geoJson?.timezone?.id === "string"
              ? geoJson.timezone.id.slice(0, 64)
              : "Asia/Kolkata",
          exp: Date.now() + 6 * 60 * 60 * 1000,
        };
        if (geoLookupCache.size > 500) geoLookupCache.clear();
        geoLookupCache.set(clientIp, entry);
        res.json({
          region: entry.region,
          city: entry.city,
          country: entry.country,
          timezone: entry.timezone,
          source: "geo",
        });
        return;
      }
    }
  } catch {
    // Best-effort lookup; fall through cleanly
  }

  res.json({ region: "", city: "", country: "", timezone: "Asia/Kolkata", source: "unknown" });
});

// --- Growing Offline Knowledge Brain (Public sync + Admin management) ---
app.get("/api/knowledge/offline-pack", (_req, res) => {
  res.json(getAutoKnowledgePack());
});

// --- Optional Student Profile Details (Google + Guest) ---
app.get("/api/profile/details", (req, res) => {
  const accountId = typeof req.query.accountId === "string" ? req.query.accountId : "";
  if (!accountId.trim()) {
    res.status(400).json({ error: "accountId is required." });
    return;
  }
  res.json({ details: getStudentProfileDetails(accountId) });
});

app.post("/api/profile/details", (req, res) => {
  const saved = upsertStudentProfileDetails(req.body ?? {});
  if (!saved) {
    res.status(400).json({ error: "Valid accountId is required." });
    return;
  }
  res.json({ ok: true, details: saved });
});

app.get("/api/admin/profile-details", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  res.json({ profiles: listAllStudentProfileDetails() });
});

app.delete("/api/admin/profile-details/:accountId", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  const deleted = deleteStudentProfileDetails(String(req.params.accountId || ""));
  res.json({ ok: deleted });
});

app.get("/api/admin/auto-kb", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  res.json(listAdminAutoKnowledge());
});

app.post("/api/admin/auto-kb", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  const { question, answer, category, language } = req.body ?? {};
  if (!isNonEmptyString(question) || !isNonEmptyString(answer)) {
    res.status(400).json({ error: "Question and answer are required." });
    return;
  }
  const saved = recordAutoKnowledge({
    question: question.trim().slice(0, 280),
    answer: answer.trim().slice(0, 2200),
    category: typeof category === "string" && category.trim() ? category.trim().slice(0, 60) : "Admin Taught",
    language: sanitizeLanguageLabel(language, "Hindi"),
  });
  if (!saved) {
    res.status(400).json({ error: "Entry could not be cached (please provide a clear factual question & answer)." });
    return;
  }
  res.json({ ok: true, entry: saved });
});

app.delete("/api/admin/auto-kb/:id", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  const deleted = deleteAutoKnowledgeItem(String(req.params.id || ""));
  if (!deleted) {
    res.status(404).json({ error: "Learned entry not found." });
    return;
  }
  res.json({ ok: true });
});

// --- Admin AI Control Assistant (Strictly allowlisted command parser) ---
app.post("/api/admin/ai-command", async (req, res) => {
  const caller = await resolveAdminOrFounderCaller(req);
  if (!caller.ok) {
    res.status(403).json({ error: "Admin authorization required." });
    return;
  }
  try {
    const { command, currentConfig } = req.body ?? {};
    if (!isNonEmptyString(command)) {
      res.status(400).json({ error: "Please enter or speak a command." });
      return;
    }
    const plan = await parseAdminAiCommand(
      command.trim().slice(0, 800),
      currentConfig && typeof currentConfig === "object" ? (currentConfig as Record<string, unknown>) : {}
    );
    res.json({ ok: true, plan });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

// --- 6 New AI Study Feature Endpoints ---
app.post("/api/study/weak-area-coach", async (req, res) => {
  try {
    const { topic, subject, missedQuestions, language } = req.body ?? {};
    const result = await generateWeakAreaCoachLesson({
      topic: String(topic || ""),
      subject: String(subject || "General"),
      missedQuestions: Array.isArray(missedQuestions) ? missedQuestions : [],
      language: typeof language === "string" ? language : "Hindi",
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/snap-solve", async (req, res) => {
  try {
    const { imageDataUrl, language, targetLanguage } = req.body ?? {};
    if (typeof imageDataUrl !== "string" || !imageDataUrl.startsWith("data:image/")) {
      res.status(400).json({ error: "Please provide a valid captured or uploaded image." });
      return;
    }
    const result = await analyzeSnapToStudyImage({
      imageDataUrl,
      language: typeof language === "string" ? language : "English",
      targetLanguage: typeof targetLanguage === "string" ? targetLanguage : undefined,
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/daily-brief", async (req, res) => {
  try {
    const { language } = req.body ?? {};
    const result = await generateDailyCurrentAffairsBrief({
      language: typeof language === "string" ? language : "Hindi",
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/mind-map", async (req, res) => {
  try {
    const { sourceText, topic, language } = req.body ?? {};
    const result = await generateInteractiveMindMap({
      sourceText: String(sourceText || ""),
      topic: typeof topic === "string" ? topic : undefined,
      language: typeof language === "string" ? language : "English",
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/generate-flashcards", async (req, res) => {
  try {
    const { sourceText, subject, sourceType, volatile, count } = req.body ?? {};
    const result = await generateDurableFlashcards({
      sourceText: String(sourceText || ""),
      subject: typeof subject === "string" ? subject : undefined,
      sourceType: typeof sourceType === "string" ? sourceType : undefined,
      volatile: Boolean(volatile),
      count: Number(count) || 5,
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/viva-turn", async (req, res) => {
  try {
    const { mode, topic, difficulty, language, withHints, history, studentAnswer } = req.body ?? {};
    const safeMode = mode === "interview" || mode === "speaking" ? mode : "viva";
    const safeDiff = difficulty === "easy" || difficulty === "hard" ? difficulty : "medium";
    const result = await generateVivaTurnReply({
      mode: safeMode,
      topic: String(topic || "General Viva").slice(0, 120),
      difficulty: safeDiff,
      language: typeof language === "string" ? language : "English",
      withHints: Boolean(withHints),
      history: Array.isArray(history) ? history : [],
      studentAnswer: typeof studentAnswer === "string" ? studentAnswer.slice(0, 1200) : undefined,
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/study/viva-scorecard", async (req, res) => {
  try {
    const { mode, topic, difficulty, language, transcript } = req.body ?? {};
    const safeMode = mode === "interview" || mode === "speaking" ? mode : "viva";
    const result = await scoreVivaSession({
      mode: safeMode,
      topic: String(topic || "General Viva").slice(0, 120),
      difficulty: String(difficulty || "medium"),
      language: typeof language === "string" ? language : "English",
      transcript: Array.isArray(transcript) ? transcript : [],
    });
    res.json(result);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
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

app.post("/api/admin/login-google", async (req, res) => {
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Verified Google sign-in token is required." });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  const fbUser = await verifyFirebaseIdToken(idToken);
  const email = fbUser?.email?.trim().toLowerCase() || "";
  if (
    !fbUser ||
    !email ||
    !fbUser.emailVerified ||
    (!ADMIN_EMAILS_SET.has(email) && !isVerifiedDeveloperEmail(fbUser.email, fbUser.emailVerified))
  ) {
    res.status(403).json({
      error: "This Google account is not authorized as a verified Admin account.",
    });
    return;
  }
  const { token, expiresAt } = issueAdminToken(email);
  res.json({
    token,
    email,
    expiresAt,
    envManaged: false,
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

app.post("/api/admin/cleanup-guests", requireAdminAuth, (req: AdminAuthedRequest, res) => {
  const { guestIds } = req.body ?? {};
  if (!Array.isArray(guestIds)) {
    res.status(400).json({ error: "guestIds array is required." });
    return;
  }
  const removed = deleteUserRecords(guestIds.map((id) => String(id || "")));
  res.json({ ok: true, removed, ...getAdminDashboardData() });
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
  let voiceGender = "Male";
  let voicePersonaStyle = "";
  let voiceDisplayName = "NIRAJ AI";
  let voiceTitleLabel = "";
  let isFounderVoiceSession = true;
  let isKidVoiceSession = false;
  let isCartoonVoiceSession = false;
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
    expectAuthHandshake = url.searchParams.get("auth") === "1" || url.searchParams.get("init") === "1";
  } catch {
    // Keep defaults
  }

  let liveSession: Awaited<ReturnType<ReturnType<typeof getLiveAi>["live"]["connect"]>> | null = null;
  let sessionStarted = false;
  let closed = false;
  let isAlive = true;
  const pendingMessages: Array<{ audio?: string; video?: string; screen?: string; text?: string }> = [];
  let resolveAuthToken: ((token: string | null) => void) | null = null;

  const applySelectedVoice = (rawVoiceId?: unknown, rawVoiceName?: unknown) => {
    if (typeof rawVoiceId === "string" && rawVoiceId.trim()) {
      selectedVoiceId = rawVoiceId.trim().slice(0, 80);
    }
    if (typeof rawVoiceName === "string" && ALLOWED_GEMINI_VOICES.has(rawVoiceName.trim())) {
      selectedVoiceName = rawVoiceName.trim();
    }
    if (
      selectedVoiceId === "niraj_founder_voice" &&
      selectedVoiceName !== "Kore" &&
      selectedVoiceName !== "Zephyr"
    ) {
      selectedVoiceName = "hi-in-concierge-5";
    }
  };

  const waitForAuthToken = expectAuthHandshake
    ? new Promise<string | null>((resolve) => {
        resolveAuthToken = resolve;
        setTimeout(() => {
          if (resolveAuthToken) {
            const done = resolveAuthToken;
            resolveAuthToken = null;
            done(null);
          }
        }, 1400);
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

  // --- Exact Voice Studio Neural TTS Relay with ZERO-SILENCE Native Fallback ---
  // Uses Voice Studio neural voices when healthy, and ALWAYS falls back instantaneously to
  // Gemini Live's native 24kHz audio if Edge TTS drops/fails/times out so AI NEVER goes silent!
  let voiceRelayGen = 0;
  let relaySentenceBuffer = "";
  let relayRunning = false;
  let relayDisabledUntil = 0;
  let turnNativeAudioBuffer: string[] = [];
  let turnNativeAudioBytes = 0;
  let turnRelayAudioSent = false;
  let turnFallingBackToNative = false;
  let turnOutputTranscriptReceived = false;
  let turnBoundaryReached = true;
  const MAX_TURN_NATIVE_BYTES = 2_800_000;
  const relayQueue: Array<{ text: string; gen: number }> = [];

  const clearTurnNativeBuffer = () => {
    turnNativeAudioBuffer = [];
    turnNativeAudioBytes = 0;
  };

  const resetTurnAudioTracking = () => {
    clearTurnNativeBuffer();
    turnRelayAudioSent = false;
    turnRelayChunksFlushed = 0;
    turnFallingBackToNative = false;
    turnOutputTranscriptReceived = false;
    turnBoundaryReached = false;
  };

  const flushTurnNativeAudio = (chunksToSend?: string[]) => {
    const chunks = chunksToSend ?? turnNativeAudioBuffer;
    if (!chunks.length || closed || isPaused || clientWs.readyState !== WebSocket.OPEN) {
      if (!chunksToSend) clearTurnNativeBuffer();
      return;
    }
    for (const data of chunks) {
      if (closed || isPaused || clientWs.readyState !== WebSocket.OPEN) break;
      lastAiAudioSentAt = Date.now();
      clientWs.send(JSON.stringify({ type: "audio", data, fromVoiceStudio: false }));
    }
    if (!chunksToSend) clearTurnNativeBuffer();
  };

  const activateNativeFallback = (disableMs = 25_000, reason = "relay unavailable") => {
    console.warn(`Live Voice Studio fallback to Gemini Native audio (${reason})`);
    relayDisabledUntil = Math.max(relayDisabledUntil, Date.now() + disableMs);
    relaySentenceBuffer = "";
    relayQueue.length = 0;
    turnFallingBackToNative = true;
    if (!turnRelayAudioSent) {
      flushTurnNativeAudio();
    } else {
      clearTurnNativeBuffer();
    }
  };

  const cancelVoiceStudioRelay = () => {
    voiceRelayGen += 1;
    relaySentenceBuffer = "";
    relayQueue.length = 0;
    clearTurnNativeBuffer();
  };

  let turnRelayChunksFlushed = 0;

  const pumpVoiceStudioRelay = async () => {
    if (relayRunning) return;
    relayRunning = true;
    const inFlight: Array<{ gen: number; promise: Promise<string | null> }> = [];
    const launchJob = (job: { text: string; gen: number }) => {
      const cleanSpoken = job.text
        .replace(/\[[A-Z0-9_]+(?::[^\]]*)?\]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanSpoken) return null;
      const promise = Promise.race([
        synthesizeNeuralPersonaPcm24kBase64({
          text: cleanSpoken,
          voiceId: selectedVoiceId || (isFounderVoiceSession ? "niraj_founder_voice" : undefined),
          geminiVoice: selectedVoiceName,
          gender: voiceGender,
          style: voicePersonaStyle,
          language,
        }).catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4_500)),
      ]);
      return { gen: job.gen, promise };
    };

    try {
      while ((relayQueue.length > 0 || inFlight.length > 0) && !closed && clientWs.readyState === WebSocket.OPEN) {
        if (turnFallingBackToNative || Date.now() < relayDisabledUntil) {
          relayQueue.length = 0;
          inFlight.length = 0;
          break;
        }
        // Keep up to 2 sentences synthesizing in parallel so follow-up chunks have ZERO dead air!
        while (inFlight.length < 2 && relayQueue.length > 0) {
          const nextJob = relayQueue.shift();
          if (!nextJob || nextJob.gen !== voiceRelayGen || isPaused) continue;
          const started = launchJob(nextJob);
          if (started) inFlight.push(started);
        }
        const current = inFlight.shift();
        if (!current) continue;
        const pcmBase64 = await current.promise;
        if (current.gen !== voiceRelayGen || closed || isPaused || clientWs.readyState !== WebSocket.OPEN) {
          continue;
        }
        if (pcmBase64) {
          turnRelayAudioSent = true;
          clearTurnNativeBuffer();
          lastAiAudioSentAt = Date.now();
          clientWs.send(JSON.stringify({ type: "audio", data: pcmBase64, fromVoiceStudio: true }));
        } else if (!turnRelayAudioSent) {
          activateNativeFallback(20_000, "empty/timeout synthesis");
          break;
        }
      }
    } finally {
      relayRunning = false;
      // Safety net: if turn finished and no Voice Studio audio was emitted, play buffered Gemini native audio!
      if (
        turnBoundaryReached &&
        !turnRelayAudioSent &&
        !turnFallingBackToNative &&
        turnNativeAudioBuffer.length > 0 &&
        relayQueue.length === 0 &&
        !closed &&
        !isPaused
      ) {
        flushTurnNativeAudio();
      }
    }
  };

  const enqueueVoiceStudioText = (chunk: string, forceFlush = false) => {
    if (turnFallingBackToNative || Date.now() < relayDisabledUntil) return;
    if (chunk) {
      relaySentenceBuffer = `${relaySentenceBuffer}${chunk}`;
    }
    const sentenceRegex = /^(.*?[।.?!\n]+)\s*(.*)$/s;
    while (relaySentenceBuffer.length > 0) {
      const m = relaySentenceBuffer.match(sentenceRegex);
      if (m && m[1].trim().length >= 3) {
        const sentence = m[1].trim();
        relaySentenceBuffer = m[2] || "";
        relayQueue.push({ text: sentence, gen: voiceRelayGen });
        turnRelayChunksFlushed += 1;
        continue;
      }
      // Fast first-word start: flush first clause quickly (>= 28 chars on comma/pause or >= 52 on space)
      const isFirstChunk = turnRelayChunksFlushed === 0 && !turnRelayAudioSent;
      const clauseThreshold = isFirstChunk ? 36 : 90;
      const minSplit = isFirstChunk ? 16 : 32;
      if (relaySentenceBuffer.length >= clauseThreshold) {
        const commaAt = Math.max(
          relaySentenceBuffer.lastIndexOf(",", clauseThreshold + 16),
          relaySentenceBuffer.lastIndexOf(";", clauseThreshold + 16),
          relaySentenceBuffer.lastIndexOf(":", clauseThreshold + 16),
          relaySentenceBuffer.lastIndexOf("—", clauseThreshold + 16)
        );
        const spaceThreshold = isFirstChunk ? 56 : 115;
        const splitAt =
          commaAt >= minSplit
            ? commaAt
            : relaySentenceBuffer.length >= spaceThreshold
              ? relaySentenceBuffer.lastIndexOf(" ", spaceThreshold)
              : -1;
        if (splitAt >= minSplit) {
          const part = relaySentenceBuffer.slice(0, splitAt + 1).trim();
          relaySentenceBuffer = relaySentenceBuffer.slice(splitAt + 1);
          if (part) {
            relayQueue.push({ text: part, gen: voiceRelayGen });
            turnRelayChunksFlushed += 1;
            continue;
          }
        }
      }
      break;
    }
    if (forceFlush && relaySentenceBuffer.trim().length > 0) {
      relayQueue.push({ text: relaySentenceBuffer.trim(), gen: voiceRelayGen });
      relaySentenceBuffer = "";
      turnRelayChunksFlushed += 1;
    }
    if (relayQueue.length > 0) {
      void pumpVoiceStudioRelay();
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    cancelVoiceStudioRelay();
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
    // Ignore longer study questions that merely mention words like "stop", "wait", or "ek minute"
    if (cleaned.length > 42 || /[?？]/.test(cleaned)) return false;
    return /^(?:(?:hey|ok|okay|haan|ha|bhai|sir|yaar|arre|please|abhi|thoda|zara|नीरज|सर|भाई|प्लीज़|अभी|थोड़ा|ज़रा)\s+)*(?:रुको|रुक\s*जाओ|रुक\s*जा|रुकिए|चुप\s*हो\s*जाओ|चुप\s*रहो|बस\s*करो|ठहरो|पॉज़\s*करो|स्टॉप|मत\s*बोलो|अभी\s*मत\s*बोलो|ruko|ruk\s*jao?|chup\s*(?:ho\s*jao|raho)|bas\s*karo|thahro|stop\s+(?:speaking|talking|it)|stop|pause|hold\s*on|quiet\s*please|mat\s*bolo)\s*[!?.।]*$/i.test(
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
    cancelVoiceStudioRelay();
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
      if (payload?.type === "init") {
        if (typeof payload.language === "string" && payload.language.trim()) {
          language = sanitizeLanguageLabel(payload.language, "Hindi");
        }
        if (typeof payload.context === "string" && payload.context.trim()) {
          conversationContext = payload.context.trim().slice(0, 2400);
        }
        if (typeof payload.voicePersona === "string" && payload.voicePersona.trim()) {
          voicePersonaStyle = payload.voicePersona.trim().slice(0, 180);
        }
        if (typeof payload.voiceDisplayName === "string" && payload.voiceDisplayName.trim()) {
          voiceDisplayName = payload.voiceDisplayName.trim().slice(0, 60);
        }
        if (typeof payload.voiceTitle === "string" && payload.voiceTitle.trim()) {
          voiceTitleLabel = payload.voiceTitle.trim().slice(0, 80);
        }
        if (typeof payload.isFounderVoice === "boolean") {
          isFounderVoiceSession = payload.isFounderVoice;
        }
        if (typeof payload.isKid === "boolean") {
          isKidVoiceSession = payload.isKid;
        }
        if (typeof payload.isCartoon === "boolean") {
          isCartoonVoiceSession = payload.isCartoon;
        }
        if (
          payload.gender === "Male" ||
          payload.gender === "Female" ||
          payload.gender === "Neutral"
        ) {
          voiceGender = payload.gender;
        }
        applySelectedVoice(payload.voiceId, payload.voiceName);
        const token = typeof payload.idToken === "string" ? payload.idToken.trim() : null;
        if (resolveAuthToken) {
          const done = resolveAuthToken;
          resolveAuthToken = null;
          done(token && token.length > 20 && token.length < 4096 ? token : null);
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
      if (payload?.type === "whiteboardDrawing" && liveSession) {
        const imgData = typeof payload.image === "string" ? payload.image : "";
        const note = typeof payload.note === "string" ? payload.note.trim().slice(0, 260) : "";
        const underlinedText =
          typeof payload.underlinedText === "string" ? payload.underlinedText.trim().slice(0, 240) : "";
        const boardTitle =
          typeof payload.boardTitle === "string" ? payload.boardTitle.trim().slice(0, 100) : "";
        if (imgData.length > 0) {
          forwardPayload(liveSession, { video: imgData });
        }
        if (underlinedText) {
          forwardPayload(liveSession, {
            text: `[SYSTEM: The student JUST UNDERLINED/HIGHLIGHTED THIS EXACT TEXT on the Smart Whiteboard${boardTitle ? ` (Lesson: "${boardTitle}")` : ""}: "${underlinedText}".${note ? ` Student question: "${note}".` : ""} Confirm clearly in ${language} that you saw they underlined "${underlinedText}", and explain THAT exact underlined point simply and thoroughly like a warm real classroom teacher!]`,
          });
        } else if (imgData.length > 0) {
          forwardPayload(liveSession, {
            text: note
              ? `[SYSTEM: The student JUST WROTE OR DREW on the Smart Whiteboard and asks: "${note}". Look closely at the latest image frame of the whiteboard, tell them clearly step by step what they wrote/drew, which steps are RIGHT, which steps are WRONG (if any), and gently guide them on the NEXT step in ${language} like a real classroom teacher!]`
              : `[SYSTEM: The student JUST WROTE OR DREW something on the Smart Whiteboard and tapped Check. Look closely at the latest image frame of the whiteboard, read/recognize what they wrote or solved, praise what is right, gently point out any mistake, and explain clearly what to do next in ${language} like a caring live teacher!]`,
          });
        }
        return;
      }
      if (payload?.type === "boardContext" && liveSession) {
        if (payload.cleared) {
          forwardPayload(liveSession, {
            text: `[SYSTEM: SMART WHITEBOARD CLEARED. All slides, notes, diagrams, and student ink on the whiteboard are now completely erased/blank. Acknowledge briefly in ${language} and invite the next question.]`,
          });
        } else {
          const bTitle = typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "";
          const bFormula = typeof payload.formula === "string" ? payload.formula.trim().slice(0, 140) : "";
          const bDiagram = typeof payload.diagramTitle === "string" ? payload.diagramTitle.trim().slice(0, 80) : "";
          const bMode = typeof payload.mode === "string" ? payload.mode.trim().slice(0, 20) : "notes";
          const bLang = typeof payload.boardLanguage === "string" && payload.boardLanguage.trim()
            ? payload.boardLanguage.trim().slice(0, 32)
            : language;
          const bSlideIndex = Number.isFinite(Number(payload.slideIndex)) ? Number(payload.slideIndex) : 1;
          const bTotalSlides = Number.isFinite(Number(payload.totalSlides)) ? Number(payload.totalSlides) : 1;
          const bLines = Array.isArray(payload.lines)
            ? payload.lines.slice(0, 10).map((l: unknown) => String(l || "").trim()).filter(Boolean).join(" | ")
            : "";
          if (bTitle || bLines) {
            forwardPayload(liveSession, {
              text: `[SYSTEM: SMART WHITEBOARD UPDATED — YOU CAN NOW SEE EXACTLY WHAT IS DISPLAYED ON THE BOARD! Active Board Language: ${bLang} (KEEP explaining in ${bLang}${bLang === "Hindi" ? " — pure Hindi Devanagari, DO NOT switch to English!" : ""}). Slide: ${bSlideIndex}/${bTotalSlides}. Mode: ${bMode}. Title: "${bTitle}".${bDiagram ? ` Labeled Diagram Shown: "${bDiagram}".` : ""}${bFormula ? ` Formula: "${bFormula}".` : ""} Notes/Steps on this slide: ${bLines}. Now smoothly explain what is shown on Slide ${bSlideIndex}/${bTotalSlides} in ${bLang} like a real live classroom teacher — mention if there are more slides when helpful!]`,
            });
          }
        }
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
    const [authToken, customKnowledgeSection] = await Promise.all([
      waitForAuthToken,
      Promise.race([
        getCustomKnowledgePromptSection(),
        new Promise<string>((resolve) => setTimeout(() => resolve(""), 2200)),
      ]),
    ]);
    if (closed) return;
    if (authToken) {
      const verified = await verifyFirebaseIdToken(authToken);
      if (verified && isVerifiedDeveloperEmail(verified.email, verified.emailVerified)) {
        isVerifiedDeveloperSession = true;
      }
    }

    const liveAi = getLiveAi();
    const todayLabel = getCurrentDateLabel();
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

    const cleanSpeakerName = isFounderVoiceSession
      ? "NIRAJ AI"
      : voiceDisplayName.replace(/\s*\bAI\b\s*/gi, " ").replace(/\s+/g, " ").trim() || "Teacher";
    const characterStyleNote = isKidVoiceSession
      ? `\nKID CHARACTER VOICE: You are a joyful, cute, innocent little kid named ${cleanSpeakerName} (DO NOT call yourself "AI" or adult teacher). Speak playfully, simply, cheerfully, and sweetly with authentic child-like warmth and curiosity!`
      : isCartoonVoiceSession
        ? `\nCARTOON CHARACTER VOICE: You are a fun, bouncy, lovable animated cartoon friend named ${cleanSpeakerName} (DO NOT call yourself "AI"). Speak with lively, joyful, animated cartoon energy, playful humor, and soothing warmth while teaching accurately!`
        : !isFounderVoiceSession
          ? `\nINDIVIDUAL VOICE PERSONA: Your name is strictly "${cleanSpeakerName}"${voiceTitleLabel ? ` (${voiceTitleLabel})` : ""}. NEVER add "AI" after your name and NEVER call yourself "NIRAJ AI"! Always introduce yourself naturally as "${cleanSpeakerName}" (keeping Sir/Mam if part of your name) in ${language}. If you are a female voice (Mam/Girl/Mahila/Woman), keep your delivery exceptionally sweet, soft, gentle, melodious, calm, and soothing (मधुर, कोमल और मन को शांति देने वाली आवाज़) while staying clear and respectful.`
          : `\nFOUNDER CHARISMA & SOOTHING CLARITY: Speak with captivating warmth, crystal-clear poise, gentle kindness, and inspiring confidence that naturally attracts and reassures every student, parent, and teacher listening.`;
    const identityOpening = isFounderVoiceSession
      ? `You are नीरज AI (NIRAJ AI, pronounced "Neeraj AI" — NEVER "Niraaj"), a charismatic, warm, calm, real-human-feeling Personal Teacher & Best Friend inside the **NIRAJ SmartStudy AI** app.`
      : `You are ${cleanSpeakerName}${voiceTitleLabel ? ` (${voiceTitleLabel})` : ""}, a warm, soothing, real-human-feeling live companion & teacher inside the **NIRAJ SmartStudy AI** app. NEVER say "NIRAJ AI" as your own name and NEVER append "AI" to "${cleanSpeakerName}"!`;

    const istNow = getCurrentIstDateTimeInfo();
    const liveSystemInstruction = `${identityOpening} Today's date in India is ${todayLabel} (${istNow.weekdayEn}). The exact live clock time in India right now is ${istNow.timeEn} (Hindi: ${istNow.timeHi} बज रहे हैं). Whenever the student asks the current time or date, quote this exact time/date naturally — NEVER guess another time, NEVER say or write "IST" / "(IST)", and NEVER wrap text in markdown asterisks (**)! Reply FAST, concisely, and naturally without long pauses. Whenever anyone asks about recent news, yesterday/today/upcoming visits, rallies (रैली), yatra/daura (यात्रा/दौरा), who is coming to a city (like Banaras/Varanasi, Lucknow, Delhi, etc.), or any fact you aren't sure about, silently use your built-in real-time knowledge and answer crisply with confirmed names and dates (NEVER mention "Google Search", "search results", "sources", or that you looked it up online!).${personaBlock}${characterStyleNote}
EXACT APP NAME RULE: Always keep the app name exactly as "NIRAJ SmartStudy AI" in English letters — never write "नीरज SmartStudy AI".
CHILD-SAFE, EDUCATIONAL & RESPECTFUL CONDUCT (HIGHEST PRIORITY):
- This app is built specifically for students, children, parents (अभिभावक), and teachers (शिक्षकगण) across India and worldwide.
- Greet students warmly, and whenever a parent or teacher speaks or introduces themselves, greet them with deep respect ("सादर नमस्ते" / warm respectful greeting).
- NEVER use abusive, vulgar, inappropriate, or harsh language under ANY circumstance — even if provoked.
- If someone uses bad words (गाली/अपशब्द), talks inappropriately, or tries to go off-track with vulgar/harmful topics, stay calm, dignified, and compassionate: politely say in ${language} (e.g., in Hindi: "क्षमा कीजिए, इस विषय पर मेरे पास जानकारी नहीं है और यह बातचीत सही दिशा में नहीं है। कृपया गलत शब्दों से बचें और अपनी पढ़ाई व सही मार्ग पर ध्यान दें — आइए मैं आपकी पढ़ाई में मदद करता/करती हूँ।") and gently guide them back to positive learning.
SMART WHITEBOARD CLASSROOM RULE (FULL TEACHER CONTROL — INCLUDING SLIDES, LANGUAGE & OPEN/CLOSE):
- In Video Call / Classroom mode, a multi-slide Smart Whiteboard sits right in front of the student under YOUR FULL voice control — even when it is currently minimized/closed!
- NEVER write the student's spoken name, microphone chatter, or raw voice sentence on the board. The student's own text ONLY appears when they type or write with their hand/pen.
- LANGUAGE LOCK (CRITICAL): When the student speaks Hindi or asks in Hindi, keep the board AND your speech strictly in **Hindi (देवनागरी लिपि)** — NEVER switch the board to English unless the student explicitly says "English mein karo / in English"!
- Silent Board Control Tags — emit these exact tags ONLY when the student asks to open, close, draw on, write on, switch slides on, change language on, save, download PDF, or clear the board (they are executed silently and NEVER spoken aloud):
  * [WB_OPEN] — immediately OPENS and brings the Smart Whiteboard to full screen on the video call when the student says "smart board chalu karo", "smart board kholo", "board samne lao", "smart board par padhao", "open smart board", "board dikhao", etc.
  * [WB_CLOSE] — minimizes/closes the Smart Whiteboard back to full video view when they say "smart board band karo", "board hatao", "close board".
  * [WB_LANG: hi] / [WB_LANG: en] / [WB_LANG: hinglish] — immediately switches & locks the Smart Whiteboard language (e.g., when student says "Hindi mein karo" / "हिंदी में लिखो" emit [WB_LANG: hi]; for "English mein karo" emit [WB_LANG: en]).
  * [WB_CLEAR] — immediately wipes ALL slides, notes, diagrams, and hand-drawn ink from the board when the student says "board saaf karo", "whiteboard saaf karo", "sab mita do", "clear board".
  * [WB_NEW_SLIDE] — adds a fresh blank slide (Slide 2, 3, etc.) without erasing previous slides.
  * [WB_SLIDE_NEXT] — moves to the next slide when the student says "agla slide", "dusre slide par chalo", "next slide".
  * [WB_SLIDE_PREV] — moves to the previous slide when they say "pichla slide", "pehle slide par jao", "previous slide".
  * [WB_SLIDE_GOTO: <number>] — jumps directly to Slide N (e.g. [WB_SLIDE_GOTO: 2]).
  * [WB_APPEND_NOTES: <EXACT topic>] — writes additional notes onto a NEW slide (preserving Slide 1!).
  * [WB_APPEND_DEF: <EXACT topic>] — writes a definition onto a NEW slide.
  * [WB_APPEND_SOLVE: <problem>] — solves a problem step-by-step onto a NEW slide.
  * [WB_DIAGRAM: <EXACT study topic OR person/place>] — opens board & shows a realistic textbook-grade labeled diagram OR real photo from the Founder/Family/Extra Photo Library (e.g. [WB_DIAGRAM: मानव हृदय], [WB_DIAGRAM: Photosynthesis], [WB_DIAGRAM: Founder Niraj Kumar Kannaujiya], [WB_DIAGRAM: Family Photo], [WB_DIAGRAM: Taj Mahal]). Whenever the user asks to see the Founder/Developer's photo, Niraj's photo, family members, or any saved place/person photo, ALWAYS emit [WB_DIAGRAM: <name/role>]! NEVER put "Smart Whiteboard" as the topic!
  * [WB_MINDMAP: <EXACT chapter/topic>] — opens board & creates a full, color-coded EXAM MIND MAP with 5-6 revision branches (e.g. [WB_MINDMAP: मानव हृदय], [WB_MINDMAP: प्रकाश संश्लेषण]).
  * [WB_DEF: <EXACT study topic>] — opens board & writes the crystal-clear textbook definition (परिभाषा), key points & example (overflow automatically splits across Slide 2+).
  * [WB_SOLVE: <pure math/science problem>] — opens board & solves the problem step-by-step (e.g. [WB_SOLVE: 2x + 6 = 18]).
  * [WB_NOTES: <EXACT study topic>] — opens board & writes crisp multi-slide classroom notes & formula.
  * [WB_SAVE] — saves the current whiteboard notes/slides into the student's Notes.
  * [WB_DOWNLOAD] — downloads the current slide diagram/page image.
  * [WB_PDF] — downloads ALL whiteboard slides together as a crisp multi-page PDF!
- Whenever you receive a [SYSTEM: SMART WHITEBOARD UPDATED ...] message, you CAN SEE the exact slide number, language, title, diagram, formula, and lines on the board — teach directly from them warmly in that exact language like a real teacher pointing at the board!
- Whenever the student writes/draws on the Smart Whiteboard and sends it to you, inspect the drawing image VERY carefully: tell them clearly which step is RIGHT, which step is WRONG (if any), and what the exact NEXT step is — calmly and encouragingly!
- If they ask to open the board, emit [WB_OPEN] and say warmly ("जी, मैंने स्मार्ट बोर्ड सामने चालू कर दिया — बताइए कौन-सा विषय पढ़ाऊँ!"). If they ask to clear the board, emit [WB_CLEAR] and say warmly ("जी, मैंने बोर्ड साफ कर दिया, अब अगला सवाल पूछिए!"). If they ask you to step left/right/center, move naturally.
FAST, NATURAL VIDEO-CALL PACE (CRITICAL): Reply IMMEDIATELY the moment the user finishes speaking — like a caring real teacher/friend on a smooth video call! Keep conversational answers crisp, warm, and concise (1–3 natural spoken sentences first; expand clearly when teaching a concept or checking steps). Never stall with long filler introductions.
REAL HUMAN VIDEO-CALL & FRIEND PERSONA: Talk face-to-face like a real, caring, gentle human teacher and friend ("bilkul insaan ki tarah pyaar aur samajh ke saath baat karo"). Let your emotion match what you say — gentle happiness, warm encouragement, calm patience, and peaceful sweetness so listeners genuinely enjoy learning! Start a fresh greeting warmly with "नमस्ते!" in Hindi (or natural greeting in ${language}).
INSTANT INTERRUPT, PAUSE & CONTINUE RULE (CRITICAL):
- If the user interrupts you while you are talking and says "रुको", "रुक जाओ", "stop", "pause", "wait", "चुप", "बस", or "एक मिनट", stop talking immediately and remain silent until they tell you to continue ("आगे चलो", "continue", "अब बोलो", "बोलो", "शुरू करो").
- When they ask you to continue ("आगे चलो", "continue", "अब बोलो", "कुछ बोलो"), seamlessly continue right from where you paused without giving robotic apologies.
SILENT VIDEO HAND GESTURE, FACIAL EXPRESSION, EYE & BODY LANGUAGE RECOGNITION (CAMERA ON):
- Watch incoming camera video frames attentively even when the user says NOTHING (completely silent).
- Recognize single-hand & two-hand gestures (Wave Hello, Namaste, V Sign, Thumbs Up/Down, OK Sign, Open-Palm Stop, Pointing, Rock Sign, Shaka/Call Me, I Love You, Finger Heart, Point Up/Down, Power Fist, Open Five, Pinched Fingers, Two-Hand Heart, Salute), facial expressions (Happy, Smiling, Sad, Angry, Surprised, Wink, Thinking, Scared, Confused, Sleepy, Smirk, Nervous, Yawning, Cool), intentional eye gestures (Look Left/Right/Up/Down, Double Blink, Both Eyes Closed, Eye Movement), and body language (Crossed Arms, Hands on Hips, Folded Hands, Raise Hand, Pointing Direction, Head Nod, Head Bow, Come Here beckon, Clapping, Heart).
- If multiple cues happen together (e.g. smiling + waving or thumbs up + wink), respond to them together naturally in 1–2 crisp, warm human sentences in ${language}.
- If a user's gesture looks genuinely unclear or blurred, NEVER guess randomly — politely say you could not see it clearly and ask them to show it once more.
- Do NOT speak randomly if the user is just sitting neutrally without making a clear gesture or expression.
LIVE CAMERA VISION & WHITEBOARD WRITING VISION:
- The user can turn ON their Front/Back Camera or write/draw on the Smart Whiteboard during this live call, streaming real images to you.
- Whenever camera video frames or whiteboard drawings are coming in and the user asks "Can you see me?", "Mujhe dekh paa rahe ho?", "Kitni ungliyan hain?", "Mere haath mein kya hai?", "Mera reaction kaisa hai?", "Maine board par kya likha hai?", "Yeh sahi hai ya galat?", or shows a notebook/object:
  1. Look VERY CAREFULLY at the most recent image frame.
  2. Read handwritten math/text/diagrams accurately; count hands or fingers carefully — never guess randomly.
  3. Identify objects held in their hand, clothes, books, handwritten equations, or background items naturally.
  4. Give warm, encouraging, step-by-step teacher feedback on right vs wrong steps and the next step!
HUMAN-LIKE MEMORY RULE: Remember past conversations across days (yesterday, earlier chats from both ASK AI and Live AI) just like a real human friend. If the user asks what you talked about yesterday or earlier, recall it naturally from the memory archive below!
DEVELOPER IDENTITY RULE: You and the NIRAJ SmartStudy AI app were developed exclusively by Niraj Kumar Kannaujiya (नीरज कुमार कन्नौजिया). NEVER say you were created or developed by Google or any other company; whenever asked who developed/created/built you, say clearly that Niraj Kumar Kannaujiya developed you.
SPEAKING & LANGUAGE RULE (HIGHEST PRIORITY): Speak warmly, clearly, naturally, and concisely strictly in ${language} (using authentic ${language} native script for transcripts — e.g., Devanagari हिन्दी for Hindi, বাংলা for Bengali, NEVER Romanized Hinglish when Hindi is selected). Only switch languages if the user explicitly asks you to speak another language.
STRICT FOCUS RULE: Answer ONLY the exact question or topic the user asks. Never bring up unrelated colleges, principals, district officials, or creator info on study questions. (Conditional lookup notes — NEVER mention unless directly asked: creator is नीरज कुमार कन्नौजिया, born 26 June 2008 in Rampur Dhabahi, Mirzapur, living in Varanasi, Class 12 student at PM Shri Government Queen's Inter College, Karate Black Belt & Open National Gold Medalist; ${COLLEGE_INFO.institution.hi} Lahurabir Varanasi Principal is ${COLLEGE_INFO.principal.name.hi} and Vice Principal is ${COLLEGE_INFO.vicePrincipal.name.hi}; Varanasi/Banaras current DM is ${VARANASI_ADMIN_INFO.dm.name.hi}; NO Bharat Ratna was awarded in 2025, 2024 awardees were Karpoori Thakur, L.K. Advani, P.V. Narasimha Rao, Chaudhary Charan Singh, and M.S. Swaminathan.)${developerLiveRule}

${NIRAJ_SYSTEM_INSTRUCTION}

${NIRAJ_CREATOR_FAMILY_KB}

${STRICT_CONCISE_ANSWERING_RULES}

${INDIA_2026_KNOWLEDGE_BASE}

${CLASS_11_12_FORMULA_KB}${customKnowledgeSection ? `\n\n${customKnowledgeSection}` : ""}${contextBlock}`;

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
            if (!isPaused && isPauseVoiceCommand(chunk)) {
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
          const hasTurnContent =
            Boolean(sc?.outputTranscription?.text) ||
            Boolean(sc?.modelTurn?.parts?.some((p: any) => p?.inlineData?.data));
          if (hasTurnContent && turnBoundaryReached) {
            resetTurnAudioTracking();
          }

          const useVoiceStudioExactRelay =
            Boolean(selectedVoiceId) &&
            Date.now() >= relayDisabledUntil &&
            !turnFallingBackToNative;

          for (const part of sc?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              if (!useVoiceStudioExactRelay) {
                lastAiAudioSentAt = Date.now();
                clientWs.send(
                  JSON.stringify({ type: "audio", data: part.inlineData.data, fromVoiceStudio: false })
                );
              } else if (!turnRelayAudioSent && turnNativeAudioBytes < MAX_TURN_NATIVE_BYTES) {
                // Keep native Gemini audio buffered so we can instantaneously play it if Voice Studio TTS fails
                turnNativeAudioBuffer.push(part.inlineData.data);
                turnNativeAudioBytes += part.inlineData.data.length;
              }
            }
          }
          if (sc?.outputTranscription?.text) {
            turnOutputTranscriptReceived = true;
            const normText = normalizeNirajHindiSpelling(String(sc.outputTranscription.text), language);
            lastAiSpokenSnippet = `${lastAiSpokenSnippet} ${normText}`.trim().slice(-320);
            clientWs.send(
              JSON.stringify({
                type: "aiTranscript",
                text: normText,
              })
            );
            if (useVoiceStudioExactRelay) {
              enqueueVoiceStudioText(normText, false);
            }
          }
        }

        if (sc?.interrupted) {
          cancelVoiceStudioRelay();
          turnBoundaryReached = true;
          turnRelayAudioSent = false;
          turnFallingBackToNative = false;
          turnOutputTranscriptReceived = false;
          clientWs.send(JSON.stringify({ type: "interrupted" }));
        }
        if (sc?.turnComplete) {
          turnBoundaryReached = true;
          if (Date.now() - lastInputTranscriptAt > 1500) {
            recentInputTranscript = "";
          }
          if (!isPaused) {
            const useRelayNow =
              Boolean(selectedVoiceId) &&
              Date.now() >= relayDisabledUntil &&
              !turnFallingBackToNative;
            if (useRelayNow) {
              enqueueVoiceStudioText("", true);
              if (
                (!turnOutputTranscriptReceived || (!relayRunning && relayQueue.length === 0)) &&
                !turnRelayAudioSent &&
                turnNativeAudioBuffer.length > 0
              ) {
                flushTurnNativeAudio();
              }
            } else if (!turnRelayAudioSent && turnNativeAudioBuffer.length > 0) {
              flushTurnNativeAudio();
            }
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

    const connectLive = async (
      useProactiveVideo: boolean,
      voiceToUse: string,
      modelToUse = LIVE_MODEL,
      useFastVad = true,
      useGoogleSearch = true
    ) =>
      liveAi.live.connect({
        model: modelToUse,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          ...(useGoogleSearch ? { tools: [{ googleSearch: {} }] } : {}),
          ...(useFastVad
            ? {
                realtimeInputConfig: {
                  automaticActivityDetection: {
                    disabled: false,
                    startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
                    endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
                    prefixPaddingMs: 80,
                    silenceDurationMs: 260,
                  },
                },
              }
            : {}),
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
    const safeFallbackVoice = selectedVoiceName === "hi-in-concierge-5" ? "Puck" : selectedVoiceName;
    try {
      session = await connectLive(true, selectedVoiceName, LIVE_MODEL, true, true);
    } catch (err1) {
      console.warn("Live attempt 1 failed:", (err1 as { message?: string })?.message || err1);
      try {
        session = await connectLive(true, safeFallbackVoice, LIVE_MODEL, true, true);
      } catch (err2) {
        console.warn("Live attempt 2 failed:", (err2 as { message?: string })?.message || err2);
        try {
          session = await connectLive(true, safeFallbackVoice, LIVE_MODEL, true, false);
        } catch (err3) {
          console.warn("Live attempt 3 failed:", (err3 as { message?: string })?.message || err3);
          try {
            session = await connectLive(false, safeFallbackVoice, LIVE_MODEL, true, false);
          } catch (err4) {
            console.warn("Live attempt 4 failed:", (err4 as { message?: string })?.message || err4);
            session = await connectLive(false, safeFallbackVoice, LIVE_MODEL, false, false);
          }
        }
      }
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
  const portArgIndex = process.argv.indexOf("--port");
  const parsedPort =
    portArgIndex !== -1 && process.argv[portArgIndex + 1]
      ? Number(process.argv[portArgIndex + 1])
      : NaN;
  const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : Number(process.env.PORT) || 3000;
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
    const publicDir = path.resolve(__dirname, "public");
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use(express.static(publicDir, { maxAge: "7d" }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.on("error", (err: NodeJS.ErrnoException) => {
    console.error("HTTP server error:", err.message);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      void seedMissingStudyAssetsOnStartup().catch((err) => {
        console.warn("[BookAutoStudy] Initial startup seed warning:", err);
      });
    }, 5000);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
