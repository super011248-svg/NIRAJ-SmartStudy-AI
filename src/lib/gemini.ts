async function postGemini<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export async function checkApiKey(): Promise<boolean> {
  try {
    const response = await fetch("/api/gemini/health");
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data?.connected);
  } catch {
    return false;
  }
}

export async function solveFromImage(
  base64Image: string,
  language: "hindi" | "english" | "hinglish" = "hinglish"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/solve-image", {
    image: base64Image,
    language,
  });
  return data.text;
}

export async function summarizeNotes(text: string): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/summarize", { text });
  return data.text;
}

export async function summarizeFromImage(base64Image: string): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/summarize-image", {
    image: base64Image,
  });
  return data.text;
}

export async function askVoiceAssistant(query: string): Promise<string> {
  try {
    const data = await postGemini<{ text: string }>("/api/gemini/voice-assistant", {
      query,
    });
    return data.text;
  } catch (err) {
    console.error(err);
    return "Maaf kijiye, main abhi connect nahi kar paa raha hoon. Kripya phir se try karein. (Sorry, I'm having trouble connecting. Please try again.)";
  }
}

export async function generateQuiz(
  topic: string,
  count: number = 5,
  studentClass?: string
) {
  const data = await postGemini<{ questions: any[] }>("/api/gemini/quiz", {
    topic,
    count,
    studentClass,
  });
  return data.questions || [];
}

export async function generateAutoStudyPlan(history: any[]) {
  const data = await postGemini<{ plan: any }>("/api/gemini/auto-study-plan", {
    history,
  });
  return data.plan || {};
}

export async function generateMixedQuiz(type: string, studentClass?: string) {
  const data = await postGemini<{ questions: any[] }>("/api/gemini/mixed-quiz", {
    type,
    studentClass,
  });
  return data.questions || [];
}

export async function askDoubtTeacherStyle(
  question: string,
  base64Image?: string,
  language: "hindi" | "english" | "hinglish" = "hinglish"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/doubt", {
    question,
    image: base64Image,
    language,
  });
  return data.text;
}

export async function translateText(
  text: string,
  targetLanguage: string
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/translate", {
    text,
    targetLanguage,
  });
  return data.text;
}

let ttsQuotaCooldownUntil = 0;

export interface SpeechResult {
  audio: string | null;
  quotaExceeded?: boolean;
  message?: string;
}

export async function generateSpeechResult(
  text: string,
  voice: "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr" = "Kore"
): Promise<SpeechResult> {
  if (Date.now() < ttsQuotaCooldownUntil) {
    return {
      audio: null,
      quotaExceeded: true,
      message:
        "AI voice quota limit reached. Using device voice — select a billing-enabled API key in Settings > Secrets for higher AI voice quota.",
    };
  }

  try {
    const response = await fetch("/api/gemini/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice }),
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 429 || data?.quotaExceeded) {
      ttsQuotaCooldownUntil = Date.now() + 60_000;
      return {
        audio: null,
        quotaExceeded: true,
        message:
          data?.message ||
          data?.error ||
          "AI voice quota limit reached. Using device voice — select a billing-enabled API key in Settings > Secrets for higher AI voice quota.",
      };
    }

    if (!response.ok) {
      console.warn("Speech generation unavailable, falling back to device voice:", data?.error || response.status);
      return { audio: null };
    }

    return { audio: data?.audio ?? null };
  } catch (err) {
    console.warn("Speech generation unavailable, falling back to device voice:", err);
    return { audio: null };
  }
}

export async function generateSpeech(
  text: string,
  voice: "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr" = "Kore"
): Promise<string | null> {
  const result = await generateSpeechResult(text, voice);
  return result.audio;
}

export async function generateVoiceExplanation(
  topic: string,
  language: "hindi" | "english" | "hinglish" = "hindi"
): Promise<string> {
  const data = await postGemini<{ text: string }>("/api/gemini/voice-explanation", {
    topic,
    language,
  });
  return data.text;
}

export async function analyzePerformance(
  stats: any,
  quizResults: any[],
  notesCount: number,
  tasksStats: any
) {
  const data = await postGemini<{ analysis: any }>("/api/gemini/analyze-performance", {
    stats,
    quizResults,
    notesCount,
    tasksStats,
  });
  return data.analysis || {};
}

export async function generateImage(
  prompt: string,
  base64Image?: string,
  aspectRatio: "1:1" | "16:9" | "9:16" = "1:1"
): Promise<string> {
  const data = await postGemini<{ url: string }>("/api/gemini/generate-image", {
    prompt,
    image: base64Image,
    aspectRatio,
  });
  return data.url;
}

export async function streamGeminiResponse(
  prompt: string,
  onChunk: (text: string) => void,
  systemInstruction?: string
): Promise<void> {
  const response = await fetch("/api/gemini/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, systemInstruction }),
  });

  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6).trim();
      if (payload === "[DONE]") return;
      const parsed = JSON.parse(payload);
      if (parsed.error) throw new Error(parsed.error);
      if (parsed.text) onChunk(parsed.text);
    }
  }
}
