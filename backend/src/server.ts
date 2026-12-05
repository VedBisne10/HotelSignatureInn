import http from 'http';
import app from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { initSocketServer } from './sockets/socket.server';
import { logger } from './utils/logger';

const httpServer = http.createServer(app);
initSocketServer(httpServer);

const startServer = async (): Promise<void> => {
  await connectDatabase();

  httpServer.listen(env.PORT, () => {
    logger.info(`${env.HOTEL_NAME} Backend running on port ${env.PORT}`, {
      env: env.NODE_ENV,
      mongoConfigured: env.isMongoConfigured,
      openAIConfigured: env.isOpenAIConfigured,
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
