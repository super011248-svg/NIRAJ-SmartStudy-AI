import { askVoiceAssistant } from "./gemini";

export type AIProvider = "gemini" | "pollinations";

export async function callAI(provider: AIProvider, prompt: string): Promise<string> {
  if (provider === "gemini") {
    return askVoiceAssistant(prompt);
  }

  if (provider === "pollinations") {
    const response = await fetch("https://text.pollinations.ai/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: prompt }],
        model: "openai",
        private: true,
      }),
    });
    if (!response.ok) throw new Error("Pollinations API Error");
    return response.text();
  }

  throw new Error(`Provider ${provider} is not supported.`);
}
