import 'dotenv/config';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { logger } from '../src/utils/logger.js';
import { seedDatabase } from './seed.js';

const PORT = process.env.PORT || 5000;

const startDevServer = async () => {
  try {
    logger.info('Starting In-Memory MongoDB Replica Set for local development...');
    const replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' }
    });

    const uri = replSet.getUri('club_management_dev');
    logger.info(`In-Memory MongoDB Replica Set started at: ${uri}`);

    await mongoose.connect(uri);
    logger.info('MongoDB connection established successfully.');

    // Auto-seed in-memory database
    await seedDatabase();

    const server = app.listen(PORT, () => {
      logger.info(`Dev Server running on http://localhost:${PORT}`);
      logger.info(`Health check available at: http://localhost:${PORT}/api/v1/health`);
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}. Shutting down in-memory dev server...`);
      server.close(async () => {
        await mongoose.connection.close(false);
        await replSet.stop();
        logger.info('In-memory MongoDB stopped cleanly.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    logger.fatal({ err }, 'Failed to start in-memory development server');
    process.exit(1);
  }
};

startDevServer();
