import { RefreshToken, RotatedRefreshToken } from '../../models/index.js';

/**
 * Refresh Token Repository (DAL)
 * Encapsulates raw database queries for the RefreshToken and RotatedRefreshToken collections.
 */
export const createRefreshToken = async ({ userId, tokenHash, expiresAt }) => {
  return RefreshToken.create({ userId, tokenHash, expiresAt });
};

export const findRefreshTokenByHash = async (tokenHash) => {
  return RefreshToken.findOne({ tokenHash });
};

export const deleteRefreshTokenByHash = async (tokenHash) => {
  return RefreshToken.deleteOne({ tokenHash });
};

export const deleteAllRefreshTokensForUser = async (userId) => {
  return Promise.all([
    RefreshToken.deleteMany({ userId }),
    RotatedRefreshToken.deleteMany({ userId })
  ]);
};

export const deleteOtherRefreshTokensForUser = async (userId, currentTokenHash) => {
  return Promise.all([
    RefreshToken.deleteMany({
      userId,
      tokenHash: { $ne: currentTokenHash }
    }),
    RotatedRefreshToken.deleteMany({ userId })
  ]);
};

export const recordRotatedRefreshToken = async ({
  userId,
  tokenHash,
  userAgentFamily,
  graceExpiresAt,
  expiresAt
}) => {
  return RotatedRefreshToken.findOneAndUpdate(
    { tokenHash },
    { userId, tokenHash, userAgentFamily, graceExpiresAt, expiresAt },
    { upsert: true, new: true }
  );
};

export const findRotatedRefreshTokenByHash = async (tokenHash) => {
  return RotatedRefreshToken.findOne({ tokenHash });
};

export const deleteRotatedRefreshTokenByHash = async (tokenHash) => {
  return RotatedRefreshToken.deleteOne({ tokenHash });
};
