import { PasswordResetToken } from '../../models/index.js';

export const invalidateUnusedResetTokensForUser = async (userId) => {
  return PasswordResetToken.updateMany(
    { userId, usedAt: null },
    { $set: { usedAt: new Date() } }
  );
};

export const createPasswordResetToken = async ({ userId, tokenHash, expiresAt }) => {
  return PasswordResetToken.create({
    userId,
    tokenHash,
    expiresAt,
    usedAt: null
  });
};

export const findPasswordResetTokenByHash = async (tokenHash) => {
  return PasswordResetToken.findOne({ tokenHash }).lean();
};

export const markPasswordResetTokenUsedAtomically = async (tokenHash) => {
  return PasswordResetToken.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() }
    },
    {
      $set: { usedAt: new Date() }
    },
    { new: true }
  );
};
