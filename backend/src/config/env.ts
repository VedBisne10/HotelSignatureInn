import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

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

  // OpenRouter AI Module Configuration (Primary: GPT-6 Luna via OpenRouter)
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_MODEL: z.string().default('openai/gpt-6-luna'),

  // Legacy fallback compatibility if OPENAI_API_KEY was set with an OpenRouter key
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().optional().default(''),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(200),
  AI_CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(15),
  ENFORCE_HTTPS: z.enum(['true', 'false']).optional().default('false'),
  SERVE_FRONTEND_DIST: z.enum(['true', 'false']).optional().default('false'),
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

const resolvedAiApiKey = (
  parsed.data.OPENROUTER_API_KEY.trim() || parsed.data.OPENAI_API_KEY.trim()
);

const resolvedAiModel =
  parsed.data.OPENROUTER_MODEL.trim() || 'openai/gpt-6-luna';

export const env = {
  ...parsed.data,
  aiProvider: 'openrouter' as const,
  aiApiKey: resolvedAiApiKey,
  aiBaseUrl: parsed.data.OPENROUTER_BASE_URL.trim(),
  aiModel: resolvedAiModel,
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
