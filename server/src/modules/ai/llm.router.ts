import { ERROR_CODES } from '@finlo/shared';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../lib/errors.js';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ProviderConfig {
  name: string;
  url: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
}

function getConfiguredProviders(): ProviderConfig[] {
  const providers: ProviderConfig[] = [];

  if (env.CEREBRAS_API_KEY) {
    providers.push({
      name: 'cerebras',
      url: 'https://api.cerebras.ai/v1/chat/completions',
      apiKey: env.CEREBRAS_API_KEY,
      model: 'llama-3.3-70b',
    });
  }

  if (env.GROQ_API_KEY) {
    providers.push({
      name: 'groq-120b',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.GROQ_API_KEY,
      model: 'openai/gpt-oss-120b',
    });
    providers.push({
      name: 'groq-qwen',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.GROQ_API_KEY,
      model: 'qwen/qwen3.8-27b',
    });
    providers.push({
      name: 'groq-20b',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.GROQ_API_KEY,
      model: 'openai/gpt-oss-20b',
    });
  }

  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_AI_TOKEN) {
    providers.push({
      name: 'cloudflare',
      url: `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
      apiKey: env.CLOUDFLARE_AI_TOKEN,
      model: '@cf/meta/llama-3.1-8b-instruct',
    });
  }

  if (env.OPENROUTER_API_KEY) {
    providers.push({
      name: 'openrouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: env.OPENROUTER_API_KEY,
      model: 'openrouter/free',
      extraHeaders: {
        'HTTP-Referer': env.BETTER_AUTH_URL,
        'X-Title': 'Finlo',
      },
    });
  }

  return providers;
}

export async function callFreeLlmRouter(
  messages: LlmMessage[]
): Promise<{ content: string; providerUsed: string }> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    throw new AppError(
      503,
      ERROR_CODES.INTERNAL_ERROR,
      'No AI provider key is configured on the server yet.'
    );
  }

  let lastError: unknown = null;

  for (const provider of providers) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(provider.url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
          ...(provider.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model: provider.model,
          messages,
          temperature: 0.65,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        logger.warn(
          { provider: provider.name, status: response.status, errBody: errBody.slice(0, 240) },
          'LLM provider failed'
        );
        lastError = new Error(`Provider ${provider.name} returned ${response.status}`);
        continue;
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = json.choices?.[0]?.message?.content?.trim();
      if (!rawContent) {
        lastError = new Error(`Empty response from ${provider.name}`);
        continue;
      }

      const cleaned = rawContent
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      return { content: cleaned, providerUsed: provider.name };
    } catch (err) {
      logger.warn({ provider: provider.name, err }, 'LLM provider error; falling back');
      lastError = err;
    } finally {
      clearTimeout(timeout);
    }
  }

  logger.error({ lastError }, 'All configured AI providers failed');
  throw new AppError(
    503,
    ERROR_CODES.INTERNAL_ERROR,
    'AI Coach is temporarily unavailable. Try again shortly.'
  );
}

const MIME_EXTENSIONS: Record<string, string> = {
  'audio/m4a': 'm4a',
  'audio/mp4': 'mp4',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
};

export async function transcribeAudioBufferWithGroqWhisper(
  audioBuffer: Buffer,
  mimeType: string,
  filename?: string
): Promise<{ transcript: string }> {
  if (!env.GROQ_API_KEY) {
    throw new AppError(
      503,
      ERROR_CODES.INTERNAL_ERROR,
      'Voice transcription requires a free GROQ_API_KEY in server/.env.'
    );
  }

  if (audioBuffer.byteLength === 0 || audioBuffer.byteLength > 5 * 1024 * 1024) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Audio clip must be under 5MB');
  }

  const ext = MIME_EXTENSIONS[mimeType] ?? 'm4a';
  const safeName = filename && /\.[a-z0-9]+$/i.test(filename) ? filename : `voice.${ext}`;
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), safeName);
  form.append('model', 'whisper-large-v3-turbo');
  form.append(
    'prompt',
    'Bangla, Banglish, and English personal finance terms: bKash, Priyo agent, Nagad, Rocket, cashout, rickshaw, basha bhara, mess meal, taka.'
  );

  const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    logger.warn({ status: response.status, errText: errText.slice(0, 300) }, 'Groq Whisper failed');
    throw new AppError(
      502,
      ERROR_CODES.INTERNAL_ERROR,
      response.status === 401
        ? 'GROQ_API_KEY in server/.env is invalid.'
        : 'Voice transcription failed. Try speaking clearly for 2-5 seconds.'
    );
  }

  const data = (await response.json()) as { text?: string };
  return { transcript: (data.text ?? '').trim() };
}

export async function transcribeAudioWithGroqWhisper(
  audioBase64: string,
  mimeType: string
): Promise<{ transcript: string }> {
  const audioBuffer = Buffer.from(audioBase64, 'base64');
  return transcribeAudioBufferWithGroqWhisper(audioBuffer, mimeType);
}
