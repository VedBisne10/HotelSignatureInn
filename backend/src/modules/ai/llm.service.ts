import OpenAI from 'openai';
import { env } from '../../config/env';

let openAIClient: OpenAI | null = null;

/**
 * Allows injecting a mock OpenAI client during unit & integration tests,
 * while lazily initializing the official OpenAI API client (`https://api.openai.com/v1`) at runtime.
 */
export const setOpenAIClientForTesting = (client: OpenAI | null): void => {
  openAIClient = client;
};

// Alias preserved for compatibility across test suites
export const setLlmClientForTesting = setOpenAIClientForTesting;

export const getOpenAIClient = (): OpenAI | null => {
  if (openAIClient) {
    return openAIClient;
  }
  // Never make real external OpenAI API calls during automated test runs unless a mock client was injected
  if (env.isTest || !env.isOpenAIConfigured) {
    return null;
  }

  openAIClient = new OpenAI({
    apiKey: env.aiApiKey,
    baseURL: env.aiBaseUrl,
    timeout: 25000,
    maxRetries: 1,
  });

  return openAIClient;
};

export const callStructuredJsonCompletion = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('OPENAI_UNCONFIGURED');
  }

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  try {
    const response = await client.chat.completions.create({
      model: env.aiModel,
      reasoning_effort: env.aiReasoningEffort,
      max_completion_tokens: 700,
      response_format: { type: 'json_object' },
      messages,
    } as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming);

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('EMPTY_OPENAI_RESPONSE');
    }
    return content;
  } catch (error) {
    // Fallback retry if a model snapshot rejects `response_format` or `reasoning_effort`
    const status = (error as { status?: number } | undefined)?.status;
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      status === 400 &&
      (msg.includes('response_format') || msg.includes('reasoning_effort'))
    ) {
      const retryRes = await client.chat.completions.create({
        model: env.aiModel,
        max_completion_tokens: 700,
        messages,
      });
      const retryContent = retryRes.choices[0]?.message?.content?.trim();
      if (!retryContent) {
        throw new Error('EMPTY_OPENAI_RESPONSE');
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
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('OPENAI_UNCONFIGURED');
  }

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  try {
    const response = await client.chat.completions.create({
      model: env.aiModel,
      reasoning_effort: env.aiReasoningEffort,
      max_completion_tokens: 250,
      messages,
    } as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming);

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('EMPTY_OPENAI_RESPONSE');
    }
    return content;
  } catch (error) {
    const status = (error as { status?: number } | undefined)?.status;
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (status === 400 && msg.includes('reasoning_effort')) {
      const retryRes = await client.chat.completions.create({
        model: env.aiModel,
        max_completion_tokens: 250,
        messages,
      });
      const retryContent = retryRes.choices[0]?.message?.content?.trim();
      if (!retryContent) {
        throw new Error('EMPTY_OPENAI_RESPONSE');
      }
      return retryContent;
    }
    throw error;
  }
};
