import cors from 'cors';
import express, { Application, RequestHandler } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { corsOptions } from './config/cors';
import { env } from './config/env';
import {
  registerGuestSessionValidator,
  registerStaffSessionValidator,
} from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter, mutationRateLimiter } from './middleware/rateLimiter';
import { initRlsContextMiddleware } from './middleware/rlsContext';
import { sanitizeInput } from './middleware/sanitizeInput';
import {
  validateActiveGuestSession,
  validateActiveStaffSession,
} from './modules/auth/auth.service';
import { notifyGuestOnRequestCompletion } from './modules/chat/chat.service';
import { registerRequestCompletionNotifier } from './modules/requests/requests.service';
import apiRouter from './routes';

// Register live checkout / QR revocation and staff deactivation checks for all JWT requests
registerGuestSessionValidator(validateActiveGuestSession);
registerStaffSessionValidator(validateActiveStaffSession);

// Register AI localized completion notification hook when staff mark a ticket completed
registerRequestCompletionNotifier(notifyGuestOnRequestCompletion);

export const createHttpsEnforcementMiddleware = (enabled: boolean): RequestHandler => {
  return (req, res, next) => {
    if (!enabled || req.path === '/api/health') {
      return next();
    }
    const forwardedProto = req.headers['x-forwarded-proto'];
    const isHttps =
      req.secure ||
      forwardedProto === 'https' ||
      (Array.isArray(forwardedProto) && forwardedProto.includes('https'));

    if (!isHttps) {
      const host = req.headers.host || 'localhost';
      return res.redirect(301, `https://${host}${req.originalUrl}`);
    }
    return next();
  };
};

export const createApp = (options?: { enforceHttps?: boolean }): Application => {
  const app = express();

  // Trust reverse proxy headers in cloud / HTTPS deployments
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Optional reverse-proxy HTTPS enforcement
  app.use(createHttpsEnforcementMiddleware(options?.enforceHttps ?? env.enforceHttps));

  // Hardened HTTP security headers
  app.use(
    helmet({
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  app.use(cors(corsOptions));

  // Dedicated 8MB body limit exclusively for Admin menu image uploads; all other routes remain capped at 32KB
  app.use('/api/hotels/menu-images', express.json({ limit: '8mb' }));

  // Strict payload size limits to prevent payload / prompt abuse
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: true, limit: '32kb' }));

  // Strip NoSQL operator injection (`$gt`, `$ne`, etc.), dotted keys, and null bytes
  app.use(sanitizeInput);

  // Initialize per-request MongoDB Row-Level Security (RLS) context
  app.use(initRlsContextMiddleware);

  // Global API read & mutation rate limiting
  app.use('/api', apiRateLimiter);
  app.use('/api', mutationRateLimiter);

  // API v1 / root routes
  app.use('/api', apiRouter);

  // Optional single-server static React SPA hosting in production
  if (env.serveFrontendDist) {
    const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
    if (fs.existsSync(frontendDistPath)) {
      app.use(express.static(frontendDistPath));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
          return next();
        }
        return res.sendFile(path.join(frontendDistPath, 'index.html'));
      });
    }
  }

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export const app = createApp();
export default app;
