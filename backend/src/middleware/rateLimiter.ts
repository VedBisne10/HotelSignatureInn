import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

let forceEnableInTests = false;

/**
 * Allows security integration tests to verify real 429 rate-limit enforcement
 * while keeping standard functional test suites fast.
 */
export const setRateLimitingEnabledForTests = (enabled: boolean): void => {
  forceEnableInTests = enabled;
};

const shouldSkipRateLimit = (): boolean => env.isTest && !forceEnableInTests;

/**
 * Tier 1: Global baseline rate limiter across all `/api/*` endpoints.
 */
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests. Please wait a moment before trying again.',
  },
});

/**
 * Tier 2: Strict brute-force shield for Staff Login & Guest Room+LastName Verification.
 * Counts failed attempts per IP + target identifier (10 failed attempts / 15 minutes).
 */
export const loginBruteForceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: shouldSkipRateLimit,
  keyGenerator: (req) => {
    const ip = req.ip ?? '127.0.0.1';
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : typeof body.qrToken === 'string'
        ? body.qrToken.trim().slice(0, 24)
        : 'unknown';
    return `login:${ip}:${target}`;
  },
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
    message: 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.',
  },
});

/**
 * Tier 3: Strict account creation limiter on `POST /api/auth/staff/register` (5 signups / hour / IP).
 */
export const registrationRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'REGISTRATION_RATE_LIMIT_EXCEEDED',
    message: 'Too many account creation attempts from this network. Please try again later.',
  },
});

/**
 * Tier 4: QR token enumeration shield on `GET /api/auth/guest/qr/:qrToken` (30 checks / 15 min / IP).
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
    message: 'Too many authentication checks. Please try again in 15 minutes.',
  },
});

/**
 * Tier 5: Per-stay / per-staff OpenAI burst rate limiter (`POST /api/chat/message` & `POST /api/ai/preview`).
 */
export const aiChatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.AI_CHAT_RATE_LIMIT_PER_MINUTE,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  keyGenerator: (req) => {
    if (req.guest?.stayId) {
      return `stay:${req.guest.stayId}`;
    }
    if (req.staff?.sub) {
      return `staff:${req.staff.sub}`;
    }
    return req.ip ?? '127.0.0.1';
  },
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'AI_CHAT_RATE_LIMIT',
    message: 'You are sending messages too quickly. Please wait a few seconds.',
  },
});

/**
 * Tier 6: Heavy payload / image upload rate limiter (`POST /api/hotels/menu-images` — 15 uploads / 10 min).
 */
export const heavyUploadRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  keyGenerator: (req) => (req.staff?.sub ? `upload:${req.staff.sub}` : req.ip ?? '127.0.0.1'),
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
    message: 'Too many image uploads in a short period. Please wait a few minutes.',
  },
});

/**
 * Tier 7: Authenticated write/mutation limiter across POST/PATCH/DELETE operations (60 writes / min).
 */
export const mutationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    shouldSkipRateLimit() || req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  keyGenerator: (req) => {
    if (req.staff?.sub) return `mut:staff:${req.staff.sub}`;
    if (req.guest?.stayId) return `mut:stay:${req.guest.stayId}`;
    return `mut:ip:${req.ip ?? '127.0.0.1'}`;
  },
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    code: 'MUTATION_RATE_LIMIT_EXCEEDED',
    message: 'Too many write actions in a short time. Please slow down slightly.',
  },
});
