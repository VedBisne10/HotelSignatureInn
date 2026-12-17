import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Always resolve backend/.env relative to this file without overriding explicit runtime vars (e.g. Vitest NODE_ENV=test)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const INSECURE_DEFAULT_SECRETS = new Set([
  'dev-hotel-signature-inn-jwt-secret-change-in-prod-2026',
  'change-this-to-a-strong-random-64-char-secret-in-production',
]);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  HOTEL_NAME: z.string().min(1).default('Hotel Signature Inn'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters long')
    .default('dev-hotel-signature-inn-jwt-secret-change-in-prod-2026'),
  JWT_STAFF_EXPIRES_IN: z.string().default('12h'),
  JWT_GUEST_EXPIRES_IN: z.string().default('7d'),
  STAFF_REGISTRATION_CODE: z.string().optional().default(''),

  // Official OpenAI API Configuration (Primary Model: GPT-6 Luna -> `gpt-6-luna`)
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  OPENAI_MODEL: z.string().default('gpt-6-luna'),
  OPENAI_REASONING_EFFORT: z
    .enum(['none', 'low', 'medium', 'high'])
    .default('none'),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(200),
  AI_CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(15),
  AI_DAILY_MESSAGE_LIMIT_PER_ROOM: z.coerce.number().int().positive().default(50),
  ENFORCE_HTTPS: z.enum(['true', 'false']).optional().default('false'),
  SERVE_FRONTEND_DIST: z.enum(['true', 'false']).optional().default('false'),

  // Optional Mobile Notification Channels (PWA Web Push + Telegram Bot)
  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  VAPID_SUBJECT: z.string().optional().default('mailto:concierge@signatureinn.com'),
  TELEGRAM_BOT_TOKEN: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === 'production' &&
  INSECURE_DEFAULT_SECRETS.has(parsed.data.JWT_SECRET)
) {
  console.error(
    'FATAL: Refusing to boot in production with default placeholder JWT_SECRET. Generate a strong random secret.'
  );
  process.exit(1);
}

const resolvedAiApiKey = parsed.data.OPENAI_API_KEY.trim().replace(/^['"]+|['"]+$/g, '');

// Normalize `openai/gpt-6-luna` -> `gpt-6-luna` automatically for direct OpenAI API calls
const rawModel = parsed.data.OPENAI_MODEL.trim() || 'gpt-6-luna';
const resolvedAiModel = rawModel.startsWith('openai/')
  ? rawModel.slice('openai/'.length)
  : rawModel;

export const env = {
  ...parsed.data,
  aiProvider: 'openai' as const,
  aiApiKey: resolvedAiApiKey,
  aiBaseUrl: parsed.data.OPENAI_BASE_URL.trim(),
  aiModel: resolvedAiModel,
  aiReasoningEffort: parsed.data.OPENAI_REASONING_EFFORT,
  OPENAI_MODEL: resolvedAiModel,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  isMongoConfigured: parsed.data.MONGODB_URI.trim().length > 0,
  isAiConfigured: resolvedAiApiKey.length > 0,
  isOpenAIConfigured: resolvedAiApiKey.length > 0,
  hasStaffRegistrationCode: parsed.data.STAFF_REGISTRATION_CODE.trim().length > 0,
  enforceHttps: parsed.data.ENFORCE_HTTPS === 'true',
  serveFrontendDist: parsed.data.SERVE_FRONTEND_DIST === 'true',
};
