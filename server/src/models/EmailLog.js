import mongoose from 'mongoose';

const { Schema } = mongoose;

const emailLogSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      trim: true,
      maxLength: 60
    },
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    recipientMemberId: {
      type: Schema.Types.ObjectId,
      ref: 'Member',
      default: null
    },
    status: {
      type: String,
      enum: ['queued', 'sent', 'failed'],
      default: 'queued',
      required: true
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0
    },
    errorSummary: {
      type: String,
      default: '',
      maxLength: 500
    },
    sentAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Retain EmailLog records for 90 days only
emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
emailLogSchema.index({ status: 1, createdAt: -1 });

const EmailLog = mongoose.models.EmailLog || mongoose.model('EmailLog', emailLogSchema);

export default EmailLog;
