import type { HybridSystemConfig } from '../../src/types/hybridAi';

function validateEndpointUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Local model endpoint must use http:// or https://');
  }
  return trimmed;
}

export async function callLocalModelAdapter(
  prompt: string,
  config: HybridSystemConfig['localModel']
): Promise<string> {
  if (!config.enabled) {
    throw new Error('Local LLM is disabled in Hybrid Control Center.');
  }

  const baseUrl = validateEndpointUrl(config.endpointUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    if (config.provider === 'OLLAMA') {
      const res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ model: config.modelName, prompt, stream: false }),
      });
      if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
      const data = (await res.json()) as { response?: string };
      return data.response ?? '';
    }

    // OpenAI-compatible / llama.cpp / ONNX Runtime server endpoint
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.modelName,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Local model error: ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timeout);
  }
}
