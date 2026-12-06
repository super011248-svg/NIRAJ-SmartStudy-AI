const CACHE_KEY = 'niraj_ai_mascot_v1';
const FALLBACK_MASCOT_URL =
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=60';

export async function generateMascot(): Promise<string> {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) return cached;
  } catch {
    // Ignore storage access errors
  }

  return FALLBACK_MASCOT_URL;
}
