import { GoogleGenAI } from '@google/genai';

export interface ExternalProviderResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  providerName: string;
}

let cachedKey = '';
let cachedAi: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY || '';
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured on the backend server.');
  }
  if (!cachedAi || cachedKey !== key) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({ apiKey: key });
  }
  return cachedAi;
}

function extractOutputText(interaction: unknown): string {
  const ix = interaction as {
    output_text?: string;
    outputs?: Array<{ type?: string; text?: string }>;
  };
  if (typeof ix?.output_text === 'string' && ix.output_text.trim()) {
    return ix.output_text.trim();
  }
  if (Array.isArray(ix?.outputs)) {
    const joined = ix.outputs
      .filter((o) => o && typeof o.text === 'string')
      .map((o) => o.text as string)
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  return '';
}

export async function callGeminiAdapter(
  sanitizedQuery: string,
  systemContext: string,
  modelName = 'gemini-4-hydrogen'
): Promise<ExternalProviderResult> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: modelName,
    store: false,
    system_instruction: systemContext,
    input: sanitizedQuery,
    generation_config: {
      max_output_tokens: 1024,
      thinking_level: 'low',
    },
  });

  const text = extractOutputText(interaction);
  const inputTokens = Math.ceil((systemContext.length + sanitizedQuery.length) / 4);
  const outputTokens = Math.ceil(text.length / 4);
  const estimatedCostUsd = Number(
    (inputTokens * 0.0000001 + outputTokens * 0.000004).toFixed(6)
  );

  return {
    text,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
    providerName: `Google Gemini (${modelName})`,
  };
}
