import 'dotenv/config';
import dns from 'node:dns';
import mongoose from 'mongoose';
import app from './src/app.js';
import { logger } from './src/utils/logger.js';
import { validateEnvSecurity } from './src/config/envValidator.js';
import { startScheduler, stopScheduler } from './src/services/scheduler.js';

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/club_management';

const startServer = async () => {
  let replSet = null;

  try {
    // Validate security invariants at startup
    validateEnvSecurity();

    logger.info('Connecting to MongoDB...');
    const connectTimeoutMs = MONGODB_URI.startsWith('mongodb+srv://') ? 10000 : 2000;
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: connectTimeoutMs });
      logger.info('MongoDB connection established successfully.');
    } catch (dbErr) {
      if (
        MONGODB_URI.startsWith('mongodb+srv://') &&
        (dbErr.message?.includes('querySrv ECONNREFUSED') || dbErr.message?.includes('querySrv ETIMEOUT'))
      ) {
        logger.warn('DNS SRV lookup refused by default resolver; retrying with public DNS (8.8.8.8, 1.1.1.1)...');
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
        logger.info('MongoDB connection established successfully.');
      } else {
        const isLocal = MONGODB_URI.includes('localhost') || MONGODB_URI.includes('127.0.0.1');
        if (process.env.NODE_ENV !== 'production' && isLocal) {
          logger.warn('Local MongoDB not running on port 27017.');
          logger.info('Auto-starting In-Memory MongoDB Replica Set for local development...');
          const { MongoMemoryReplSet } = await import('mongodb-memory-server');
          replSet = await MongoMemoryReplSet.create({
            replSet: { count: 1, storageEngine: 'wiredTiger' }
          });
          const memoryUri = replSet.getUri('club_management_dev');
          logger.info(`In-Memory MongoDB Replica Set started at: ${memoryUri}`);
          await mongoose.connect(memoryUri);
          logger.info('MongoDB connected. Auto-seeding initial database...');
          const { seedDatabase } = await import('./scripts/seed.js');
          await seedDatabase();
        } else {
          throw dbErr;
        }
      }
    }

    const server = app.listen(PORT, () => {
      logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
      logger.info(`Console dashboard available at: http://localhost:${PORT}`);
      logger.info(`Health check available at: http://localhost:${PORT}/api/v1/health`);
      startScheduler();
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        logger.error(`Port ${PORT} is already in use by another process.`);
        logger.info(`To free port ${PORT} on Windows, run: Stop-Process -Id (Get-NetTCPConnection -LocalPort ${PORT}).OwningProcess -Force`);
      } else {
        logger.fatal({ err }, 'Server socket error');
      }
      process.exit(1);
    });

    // Graceful Shutdown
    const shutdown = async (signal) => {
      logger.info(`Received ${signal}. Initiating graceful shutdown...`);
      stopScheduler();

      server.close(async () => {
        logger.info('HTTP server closed.');
        try {
          await mongoose.connection.close(false);
          logger.info('MongoDB connection closed.');
          if (replSet) {
            await replSet.stop();
            logger.info('In-Memory MongoDB stopped cleanly.');
          }
          process.exit(0);
        } catch (closeErr) {
          logger.error({ err: closeErr }, 'Error closing MongoDB connection');
          process.exit(1);
        }
      });

      // Force shutdown if connections do not close in 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown due to timeout (10s limit exceeded).');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    if (err.name === 'MongooseServerSelectionError' || err.message?.includes('ECONNREFUSED')) {
      const redactedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
      logger.error('----------------------------------------------------------------------');
      logger.error('DATABASE CONNECTION ERROR: Unable to reach MongoDB.');
      logger.error(`Reason: ${err.message}`);
      logger.error(`Attempted URI: ${redactedUri}`);
      logger.error('Please verify:');
      logger.error('1. If using MongoDB Atlas: Ensure your IP is whitelisted, DNS SRV works, or use the standard mongodb:// connection string in server/.env.');
      logger.error('2. If using local MongoDB: Ensure the MongoDB service is started on port 27017.');
      logger.error('----------------------------------------------------------------------');
    } else {
      logger.fatal({ err }, 'Failed to initialize server application');
    }
    process.exit(1);
  }
};

startServer();
