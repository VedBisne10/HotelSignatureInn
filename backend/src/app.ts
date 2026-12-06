import cors from 'cors';
import express, { Application } from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors';
import { registerGuestSessionValidator } from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import { validateActiveGuestSession } from './modules/auth/auth.service';
import { notifyGuestOnRequestCompletion } from './modules/chat/chat.service';
import { registerRequestCompletionNotifier } from './modules/requests/requests.service';
import apiRouter from './routes';

// Register live checkout / QR revocation check for all Guest JWT requests
registerGuestSessionValidator(validateActiveGuestSession);

// Register AI localized completion notification hook when staff mark a ticket completed
registerRequestCompletionNotifier(notifyGuestOnRequestCompletion);

export const createApp = (): Application => {
  const app = express();

  // Trust reverse proxy headers in cloud / HTTPS deployments
  app.set('trust proxy', 1);

  // HTTP security headers & CORS
  app.use(helmet());
  app.use(cors(corsOptions));

  // Strict payload size limits to prevent payload / prompt abuse
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: true, limit: '32kb' }));

  // Global API rate limiting
  app.use('/api', apiRateLimiter);

  // API v1 / root routes
  app.use('/api', apiRouter);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export const app = createApp();
export default app;
