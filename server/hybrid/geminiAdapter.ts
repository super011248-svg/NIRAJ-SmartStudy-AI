import { GoogleGenAI } from '@google/genai';
import {
  classifyGeminiError,
  getModelRetryAfterSec,
  isModelInCooldown,
  recordModelFailure,
  recordModelSuccess,
  summarizeGeminiError,
} from './quotaRegistry.ts';

export interface ExternalProviderResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  providerName: string;
  modelName: string;
}

const DEFAULT_MODEL = 'gemini-helium';
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_TRANSIENT_RETRIES = 1;

let cachedKey = '';
let cachedAi: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY || '';
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured on the backend server.');
  }
  if (!cachedAi || cachedKey !== key) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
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

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`);
      err.name = 'AbortError';
      reject(err);
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function callGeminiAdapter(
  sanitizedQuery: string,
  systemContext: string,
  modelName = DEFAULT_MODEL
): Promise<ExternalProviderResult> {
  const model = String(modelName || DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  if (isModelInCooldown(model)) {
    const waitSec = getModelRetryAfterSec(model);
    const err = new Error(`Model ${model} is in quota cooldown for ~${waitSec}s (429).`);
    (err as { status?: number }).status = 429;
    throw err;
  }

  const ai = getClient();
  let lastErr: unknown;

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model,
          store: false,
          system_instruction: systemContext,
          input: sanitizedQuery,
          generation_config: {
            max_output_tokens: 1024,
            thinking_level: 'low',
          },
        }),
        REQUEST_TIMEOUT_MS,
        `Gemini (${model})`
      );

      const text = extractOutputText(interaction);
      if (!text) {
        const emptyErr = new Error(`Empty response from ${model}.`);
        recordModelFailure(model, emptyErr);
        throw emptyErr;
      }

      recordModelSuccess(model);

      const inputTokens = Math.ceil((systemContext.length + sanitizedQuery.length) / 4);
      const outputTokens = Math.ceil(text.length / 4);
      const estimatedCostUsd = Number(
        (inputTokens * 0.0000001 + outputTokens * 0.0000004).toFixed(6)
      );

      return {
        text,
        inputTokens,
        outputTokens,
        estimatedCostUsd,
        providerName: `Google Gemini (${model})`,
        modelName: model,
      };
    } catch (err) {
      lastErr = err;
      const kind = recordModelFailure(model, err);
      // Never retry quota exhaustion, auth errors, missing model, or timeouts
      if (kind === 'QUOTA_429' || kind === 'AUTH' || kind === 'NOT_FOUND' || kind === 'TIMEOUT') {
        throw new Error(summarizeGeminiError(err));
      }
      if (attempt < MAX_TRANSIENT_RETRIES && (kind === 'SERVER_5XX' || kind === 'NETWORK')) {
        await new Promise((r) => setTimeout(r, 450));
        continue;
      }
      throw new Error(summarizeGeminiError(err));
    }
  }

  throw new Error(summarizeGeminiError(lastErr));
}
