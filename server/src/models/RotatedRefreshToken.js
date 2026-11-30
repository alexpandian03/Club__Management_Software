import mongoose from 'mongoose';

const RotatedRefreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userAgentFamily: {
      type: String,
      default: 'other'
    },
    graceExpiresAt: {
      type: Date,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true
  }
);

RotatedRefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default (
  mongoose.models.RotatedRefreshToken ||
  mongoose.model('RotatedRefreshToken', RotatedRefreshTokenSchema)
);
