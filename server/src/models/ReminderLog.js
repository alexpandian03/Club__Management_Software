import mongoose from 'mongoose';

const { Schema } = mongoose;

const reminderLogSchema = new Schema(
  {
    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Subscription',
      required: true
    },
    memberId: {
      type: Schema.Types.ObjectId,
      ref: 'Member',
      required: true
    },
    kind: {
      type: String,
      enum: ['DUE_SOON', 'DUE_TODAY', 'OVERDUE', 'ENDING_SOON'],
      required: true
    },
    dueKey: {
      type: String,
      required: true,
      trim: true,
      maxLength: 20
    },
    emailLogId: {
      type: Schema.Types.ObjectId,
      ref: 'EmailLog',
      default: null
    },
    sentAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate reminders for the same subscription, kind, and target date
reminderLogSchema.index({ subscriptionId: 1, kind: 1, dueKey: 1 }, { unique: true });

const ReminderLog = mongoose.models.ReminderLog || mongoose.model('ReminderLog', reminderLogSchema);

export default ReminderLog;
