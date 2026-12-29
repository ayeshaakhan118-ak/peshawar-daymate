import { GoogleGenAI } from '@google/genai';

/**
 * Modular AI provider boundary for Peshawar DayMate.
 * Keeping SDK initialization and tool interaction calls isolated here makes it
 * straightforward to swap the AI Studio Gemini API client for Google Cloud Vertex AI
 * (e.g., setting `LLM_PROVIDER=vertex-ai`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`)
 * without changing any frontend code, tool definitions, or deterministic validators.
 */

export type ProviderId = 'gemini-helium' | 'vertex-ai';

export interface ProviderConfig {
  provider: ProviderId;
  model: string;
}

export function getProviderConfig(): ProviderConfig {
  const configured = (process.env.LLM_PROVIDER ?? 'gemini').toLowerCase();
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  if (configured === 'vertex-ai') {
    return { provider: 'vertex-ai', model };
  }
  return { provider: 'gemini-helium', model };
}

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const config = getProviderConfig();

  if (config.provider === 'vertex-ai') {
    const project = process.env.GOOGLE_CLOUD_PROJECT;
    const location = process.env.GOOGLE_CLOUD_LOCATION || 'asia-south1';
    if (!project) {
      throw new Error(
        'LLM_PROVIDER is set to "vertex-ai" but GOOGLE_CLOUD_PROJECT is missing in server environment.'
      );
    }
    if (!cachedClient) {
      cachedClient = new GoogleGenAI({
        vertexai: true,
        project,
        location,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return cachedClient;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in the Settings > Secrets panel.'
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}
