import OpenAI from 'openai';
import { env } from '../../config/env';

let openRouterClient: OpenAI | null = null;

/**
 * Allows injecting a mock OpenRouter/OpenAI-compatible client during unit & integration tests,
 * while lazily initializing the OpenRouter client (`https://openrouter.ai/api/v1`) at runtime.
 */
export const setLlmClientForTesting = (client: OpenAI | null): void => {
  openRouterClient = client;
};

// Alias preserved for backwards compatibility with existing test suites
export const setOpenAIClientForTesting = setLlmClientForTesting;

export const getOpenRouterClient = (): OpenAI | null => {
  if (openRouterClient) {
    return openRouterClient;
  }
  if (!env.isAiConfigured) {
    return null;
  }

  const refererOrigin = env.FRONTEND_URL.split(',')[0].trim() || 'http://localhost:5173';

  openRouterClient = new OpenAI({
    apiKey: env.aiApiKey,
    baseURL: env.aiBaseUrl,
    timeout: 25000,
    maxRetries: 1,
    defaultHeaders: {
      'HTTP-Referer': refererOrigin,
      'X-Title': env.HOTEL_NAME,
    },
  });

  return openRouterClient;
};

export const callStructuredJsonCompletion = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const client = getOpenRouterClient();
  if (!client) {
    throw new Error('OPENROUTER_UNCONFIGURED');
  }

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  try {
    const response = await client.chat.completions.create({
      model: env.aiModel,
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: 'json_object' },
      messages,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('EMPTY_OPENROUTER_RESPONSE');
    }
    return content;
  } catch (error) {
    // Some OpenRouter routed providers do not accept `response_format`; retry once in pure prompt-JSON mode
    const status = (error as { status?: number } | undefined)?.status;
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (status === 400 && msg.includes('response_format')) {
      const retryRes = await client.chat.completions.create({
        model: env.aiModel,
        temperature: 0.2,
        max_tokens: 600,
        messages,
      });
      const retryContent = retryRes.choices[0]?.message?.content?.trim();
      if (!retryContent) {
        throw new Error('EMPTY_OPENROUTER_RESPONSE');
      }
      return retryContent;
    }
    throw error;
  }
};

export const callTextCompletion = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const client = getOpenRouterClient();
  if (!client) {
    throw new Error('OPENROUTER_UNCONFIGURED');
  }

  const response = await client.chat.completions.create({
    model: env.aiModel,
    temperature: 0.4,
    max_tokens: 200,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('EMPTY_OPENROUTER_RESPONSE');
  }
  return content;
};
