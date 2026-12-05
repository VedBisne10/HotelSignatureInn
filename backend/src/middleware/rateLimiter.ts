import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests. Please wait a moment before trying again.',
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
    message: 'Too many login or verification attempts. Please try again in 15 minutes.',
  },
});

export const aiChatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.AI_CHAT_RATE_LIMIT_PER_MINUTE,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  keyGenerator: (req) => {
    if (req.guest?.stayId) {
      return `stay:${req.guest.stayId}`;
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
