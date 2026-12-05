import { Router } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';

const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  return sendSuccess(
    res,
    {
      service: 'hotel-signature-inn-api',
      hotelName: env.HOTEL_NAME,
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      database: getDatabaseStatus(),
      aiModuleConfigured: env.isOpenAIConfigured,
      aiModel: env.OPENAI_MODEL,
      timestamp: new Date().toISOString(),
    },
    'Hotel Signature Inn API is healthy'
  );
});

// Phase 2–4 domain module routes will mount here:
// apiRouter.use('/auth', authRoutes);
// apiRouter.use('/stays', stayRoutes);
// apiRouter.use('/qr-codes', qrCodeRoutes);
// apiRouter.use('/knowledge-base', knowledgeBaseRoutes);
// apiRouter.use('/employees', employeeRoutes);
// apiRouter.use('/chat', chatRoutes);
// apiRouter.use('/requests', requestRoutes);

export default apiRouter;
