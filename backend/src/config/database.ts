import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

export type DatabaseStatus = 'connected' | 'connecting' | 'disconnected' | 'unconfigured';

export const getDatabaseStatus = (): DatabaseStatus => {
  if (!env.isMongoConfigured) {
    return 'unconfigured';
  }
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    default:
      return 'disconnected';
  }
};

export const connectDatabase = async (): Promise<void> => {
  if (!env.isMongoConfigured) {
    logger.warn(
      'MONGODB_URI is blank in .env — skipping MongoDB Atlas connection for now. Add your URI to backend/.env to enable persistence.'
    );
    return;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    // Drop legacy TTL index on `qrcodes.expiresAt` if present so permanent per-room QR records never auto-expire
    try {
      const db = mongoose.connection.db;
      if (db) {
        const collections = await db.listCollections({ name: 'qrcodes' }).toArray();
        if (collections.length > 0) {
          const indexes = await db.collection('qrcodes').indexes();
          const legacyTtl = indexes.find(
            (idx) => idx.name === 'expiresAt_1' && typeof idx.expireAfterSeconds === 'number'
          );
          if (legacyTtl && legacyTtl.name) {
            await db.collection('qrcodes').dropIndex(legacyTtl.name);
            logger.info('Dropped legacy TTL index expiresAt_1 from qrcodes collection');
          }
        }
      }
    } catch {
      // Non-fatal index cleanup check
    }
    logger.info('Connected to MongoDB Atlas successfully');
  } catch (error) {
    logger.error('Failed to connect to MongoDB Atlas', {
      error: error instanceof Error ? error.message : String(error),
    });
    if (env.isProduction) {
      process.exit(1);
    }
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB Atlas');
  }
};
