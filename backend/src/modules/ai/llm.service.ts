import OpenAI from 'openai';
import { env } from '../../config/env';

let openAiClient: OpenAI | null = null;

/**
 * Allows injecting a mock OpenAI client during unit/integration tests while lazily
 * initializing the real OpenAI client from `OPENAI_API_KEY` in runtime environments.
 */
export const setOpenAIClientForTesting = (client: OpenAI | null): void => {
  openAiClient = client;
};

export const getOpenAIClient = (): OpenAI | null => {
  if (openAiClient) {
    return openAiClient;
  }
  if (!env.isOpenAIConfigured) {
    return null;
  }
  openAiClient = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    timeout: 20000,
    maxRetries: 1,
  });
  return openAiClient;
};

export const callStructuredJsonCompletion = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('OPENAI_UNCONFIGURED');
  }

  const response = await client.chat.completions.create({
    model: env.OPENAI_MODEL,
    temperature: 0.2,
    max_tokens: 500,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('EMPTY_OPENAI_RESPONSE');
  }
  return content;
};

export const callTextCompletion = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('OPENAI_UNCONFIGURED');
  }

  const response = await client.chat.completions.create({
    model: env.OPENAI_MODEL,
    temperature: 0.4,
    max_tokens: 180,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('EMPTY_OPENAI_RESPONSE');
  }
  return content;
};
