import mongoose from 'mongoose';

import { env } from '@/config/env';
import { logger } from '@/config/logger';

const redactMongoUri = (uri: string) =>
  uri.replace(/\/\/([^:@/]+):([^@/]+)@/, '//[REDACTED]:[REDACTED]@');

export const connectDatabase = async () => {
  try {
    await mongoose.connect(env.mongodbUri);
    logger.info({ database: redactMongoUri(env.mongodbUri) }, 'MongoDB connected');
  } catch (error) {
    logger.error({ err: error }, 'MongoDB connection failed');
    throw error;
  }
};

export const disconnectDatabase = async () => {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
};

export const isMongoConnected = () => mongoose.connection.readyState === 1;

mongoose.connection.on('connected', () => {
  logger.info('MongoDB connection established');
});

mongoose.connection.on('error', (error) => {
  logger.error({ err: error }, 'MongoDB connection error');
});

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
});
