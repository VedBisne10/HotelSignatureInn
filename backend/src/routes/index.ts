import { Router } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { aiRouter } from '../modules/ai/ai.controller';
import analyticsRouter from '../modules/analytics/analytics.routes';
import authRouter from '../modules/auth/auth.routes';
import chatRouter from '../modules/chat/chat.routes';
import departmentsRouter from '../modules/departments/departments.routes';
import employeesRouter from '../modules/employees/employees.routes';
import guestSessionsRouter from '../modules/guest-sessions/guestsessions.routes';
import hotelsRouter from '../modules/hotels/hotels.routes';
import knowledgeBaseRouter from '../modules/knowledge-base/knowledgebase.routes';
import notificationsRouter from '../modules/notifications/notifications.routes';
import qrCodesRouter from '../modules/qr-codes/qrcodes.routes';
import requestsRouter from '../modules/requests/requests.routes';
import roomsRouter from '../modules/rooms/rooms.routes';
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
      aiModuleConfigured: env.isAiConfigured,
      staffRegistrationRequiresCode: env.hasStaffRegistrationCode,
      timestamp: new Date().toISOString(),
    },
    'Hotel Signature Inn API is healthy'
  );
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/hotels', hotelsRouter);
apiRouter.use('/departments', departmentsRouter);
apiRouter.use('/rooms', roomsRouter);
apiRouter.use('/guest-sessions', guestSessionsRouter);
apiRouter.use('/qr-codes', qrCodesRouter);
apiRouter.use('/knowledge-base', knowledgeBaseRouter);
apiRouter.use('/employees', employeesRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/requests', requestsRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/chat', chatRouter);
apiRouter.use('/ai', aiRouter);

export default apiRouter;
