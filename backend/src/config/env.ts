import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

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
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(200),
  AI_CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(15),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  isMongoConfigured: parsed.data.MONGODB_URI.trim().length > 0,
  isOpenAIConfigured: parsed.data.OPENAI_API_KEY.trim().length > 0,
  hasStaffRegistrationCode: parsed.data.STAFF_REGISTRATION_CODE.trim().length > 0,
};
