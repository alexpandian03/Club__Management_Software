import mongoose from 'mongoose';

/**
 * Executes a function within an isolated MongoDB multi-document ACID transaction.
 * Handles session lifecycle (creation, commit/abort, and cleanup).
 *
 * @template T
 * @param {(session: import('mongoose').ClientSession) => Promise<T>} workFn - Work to execute within transaction
 * @returns {Promise<T>} Result of workFn
 */
export const withTransaction = async (workFn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
