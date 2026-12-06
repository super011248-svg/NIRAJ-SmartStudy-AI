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
  ALLOWED_LANGUAGES,
  getAi,
  getLiveAi,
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
  generateSpeech,
  generateVoiceExplanation,
  analyzePerformance,
  generateImageUrl,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "15mb" }));

function isNonEmptyString(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

function normalizeStudyLang(val: unknown): "hindi" | "english" | "hinglish" {
  if (val === "hindi" || val === "english" || val === "hinglish") return val;
  return "hinglish";
}

// --- Gemini REST API Endpoints ---

app.get("/api/gemini/health", async (_req, res) => {
  const result = await checkApiHealth();
  res.json(result);
});

app.post("/api/gemini/solve-image", async (req, res) => {
  try {
    const { image, language } = req.body ?? {};
    if (!isNonEmptyString(image)) {
      res.status(400).json({ error: "Image data is required." });
      return;
    }
    const text = await solveFromImage(image, normalizeStudyLang(language));
    res.json({ text });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/summarize", async (req, res) => {
  try {
    const { text } = req.body ?? {};
    if (!isNonEmptyString(text)) {
      res.status(400).json({ error: "Notes text is required." });
      return;
    }
    const summary = await summarizeNotes(text);
    res.json({ text: summary });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/summarize-image", async (req, res) => {
  try {
    const { image } = req.body ?? {};
    if (!isNonEmptyString(image)) {
      res.status(400).json({ error: "Image data is required." });
      return;
    }
    const summary = await summarizeFromImage(image);
    res.json({ text: summary });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/voice-assistant", async (req, res) => {
  try {
    const { query } = req.body ?? {};
    if (!isNonEmptyString(query)) {
      res.status(400).json({ error: "Query is required." });
      return;
    }
    const text = await askVoiceAssistant(query);
    res.json({ text });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/quiz", async (req, res) => {
  try {
    const { topic, count, studentClass } = req.body ?? {};
    if (!isNonEmptyString(topic)) {
      res.status(400).json({ error: "Topic is required." });
      return;
    }
    const questions = await generateQuiz(
      topic,
      typeof count === "number" ? count : 5,
      typeof studentClass === "string" ? studentClass : undefined
    );
    res.json({ questions });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/mixed-quiz", async (req, res) => {
  try {
    const { type, studentClass } = req.body ?? {};
    if (!isNonEmptyString(type)) {
      res.status(400).json({ error: "Quiz type is required." });
      return;
    }
    const questions = await generateMixedQuiz(
      type,
      typeof studentClass === "string" ? studentClass : undefined
    );
    res.json({ questions });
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
    const { question, image, language } = req.body ?? {};
    if (!isNonEmptyString(question) && !isNonEmptyString(image)) {
      res.status(400).json({ error: "A question or image is required." });
      return;
    }
    const text = await askDoubtTeacherStyle(
      typeof question === "string" ? question : "",
      typeof image === "string" ? image : undefined,
      normalizeStudyLang(language)
    );
    res.json({ text });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/translate", async (req, res) => {
  try {
    const { text, targetLanguage } = req.body ?? {};
    if (!isNonEmptyString(text) || !isNonEmptyString(targetLanguage)) {
      res.status(400).json({ error: "Text and target language are required." });
      return;
    }
    const translated = await translateText(text, targetLanguage);
    res.json({ text: translated });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/gemini/speech", async (req, res) => {
  try {
    const { text, voice } = req.body ?? {};
    if (!isNonEmptyString(text)) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }
    const audio = await generateSpeech(text, typeof voice === "string" ? voice : "Kore");
    res.json({ audio });
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    if (status === 429) {
      res.status(200).json({ audio: null, quotaExceeded: true, message });
      return;
    }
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
    const safeLang =
      language === "english" || language === "hinglish" || language === "hindi"
        ? language
        : "hindi";
    const text = await generateVoiceExplanation(topic, safeLang);
    res.json({ text });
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
    const validRatio =
      aspectRatio === "16:9" || aspectRatio === "9:16" ? aspectRatio : "1:1";
    const url = await generateImageUrl(
      prompt,
      typeof image === "string" ? image : undefined,
      validRatio
    );
    res.json({ url });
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

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const ai = getAi();
    const fallbackConfig = isNonEmptyString(systemInstruction)
      ? { systemInstruction }
      : undefined;
    const primaryConfig = {
      ...(fallbackConfig || {}),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    };

    let stream;
    try {
      stream = await ai.models.generateContentStream({
        model: TEXT_MODEL,
        contents: prompt,
        config: primaryConfig,
      });
    } catch (primaryErr: unknown) {
      const msg = (primaryErr as { message?: string })?.message || "";
      if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.toLowerCase().includes("quota")) {
        stream = await ai.models.generateContentStream({
          model: FALLBACK_TEXT_MODEL,
          contents: prompt,
          config: fallbackConfig,
        });
      } else {
        throw primaryErr;
      }
    }

    for await (const chunk of stream) {
      if (chunk.text) {
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    const { message } = formatGeminiError(error);
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.end();
  }
});

// --- HTTP & WebSocket Server Setup ---

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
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
  let language = "English";
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const requestedLang = url.searchParams.get("language");
    if (requestedLang && ALLOWED_LANGUAGES.has(requestedLang)) {
      language = requestedLang;
    }
  } catch {
    // Keep default language
  }

  let liveSession: Awaited<ReturnType<ReturnType<typeof getLiveAi>["live"]["connect"]>> | null = null;
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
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

  try {
    const liveAi = getLiveAi();
    const session = await liveAi.live.connect({
      model: LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
        },
        systemInstruction: `You are NIRAJ AI, a smart study assistant created by NIRAJ KUMAR KANNAUJIYA. Talk naturally and help the student with their queries. Keep responses concise. Language: ${language}.`,
      },
      callbacks: {
        onopen: () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: "ready" }));
          }
        },
        onmessage: (message: LiveServerMessage) => {
          if (clientWs.readyState !== WebSocket.OPEN) return;
          for (const part of message.serverContent?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(
                JSON.stringify({ type: "audio", data: part.inlineData.data })
              );
            }
          }
          if (message.serverContent?.interrupted) {
            clientWs.send(JSON.stringify({ type: "interrupted" }));
          }
        },
        onerror: (err: unknown) => {
          const msg = (err as { message?: string })?.message || "Live API session error";
          console.error("Gemini Live error:", msg);
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: "error", message: msg }));
            clientWs.close();
          }
          cleanup();
        },
        onclose: () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
          cleanup();
        },
      },
    });
    if (closed || clientWs.readyState !== WebSocket.OPEN) {
      session.close();
      return;
    }
    liveSession = session;
  } catch (error) {
    const { message } = formatGeminiError(error);
    console.error("Failed to start Gemini Live session:", message);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: "error", message }));
      clientWs.close();
    }
    cleanup();
    return;
  }

  clientWs.on("message", (raw) => {
    if (!liveSession || closed) return;
    try {
      const payload = JSON.parse(raw.toString());
      if (typeof payload?.audio === "string" && payload.audio.length > 0) {
        liveSession.sendRealtimeInput({
          audio: {
            data: payload.audio,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } else if (typeof payload?.text === "string" && payload.text.trim().length > 0) {
        liveSession.sendRealtimeInput({ text: payload.text });
      }
    } catch (err) {
      console.error("Invalid Live WebSocket message:", err);
    }
  });
});

// --- Vite Middleware (Dev) or Static Assets (Prod) ---

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
