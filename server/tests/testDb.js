import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

process.env.SUPER_ADMIN_EMAIL = 'admin@ourclub.org';

if (!process.env.SUPER_ADMIN_PASSWORD) {
  process.env.SUPER_ADMIN_PASSWORD = 'InitialPassword123!';
}

let replSet = null;

export const connectTestDb = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  // Create an in-memory Replica Set with WiredTiger to support multi-document transactions
  // Generous launch timeout for Windows environments
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ launchTimeout: 60000 }]
  });

  const uri = replSet.getUri();
  await mongoose.connect(uri);
  return uri;
};

export const clearTestDb = async () => {
  if (mongoose.connection.readyState !== 0) {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  }
};

export const disconnectTestDb = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    try {
      await replSet.stop();
    } catch (err) {
      // On Windows, mongod process shutdown may momentarily hold WiredTiger .wt file handles,
      // causing an EBUSY error when mongodb-memory-server attempts immediate temp directory cleanup.
      if (err.code !== 'EBUSY' && err.syscall !== 'unlink') {
        throw err;
      }
    }
    replSet = null;
  }
};

export const getTestUri = () => {
  return replSet ? replSet.getUri() : null;
};
