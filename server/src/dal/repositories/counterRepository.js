import Counter from '../../models/Counter.js';

/**
 * Counter Repository (DAL Layer)
 * Encapsulates atomic sequential counter updates on the Counter collection.
 *
 * @param {string} counterId - Unique counter identifier (e.g. 'receipt_2026', 'reversal_2026')
 * @param {import('mongoose').ClientSession|null} session - Active MongoDB transaction session
 * @returns {Promise<{ _id: string, seq: number }>} Updated counter document
 */
export const incrementCounter = async (counterId, session = null) => {
  return Counter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session }
  );
};
