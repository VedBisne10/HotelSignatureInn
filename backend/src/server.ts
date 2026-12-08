import http from 'http';
import app from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { initSocketServer } from './sockets/socket.server';
import { logger } from './utils/logger';
import { getPreferredLanIp } from './utils/networkIp';

const httpServer = http.createServer(app);
initSocketServer(httpServer);

const startServer = async (): Promise<void> => {
  await connectDatabase();

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    const lanIp = getPreferredLanIp();
    logger.info(`${env.HOTEL_NAME} Backend running on port ${env.PORT}`, {
      env: env.NODE_ENV,
      localUrl: `http://localhost:${env.PORT}`,
      lanUrl: lanIp ? `http://${lanIp}:${env.PORT}` : undefined,
      mongoConfigured: env.isMongoConfigured,
      openRouterConfigured: env.isAiConfigured,
      aiModel: env.aiModel,
    });
  });
};

const gracefulShutdown = async (signal: string): Promise<void> => {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  httpServer.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
};

process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));

void startServer();
