import mongoose from 'mongoose';

const SubscriptionSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member ID is required'],
      index: true
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: [true, 'Subscription plan ID is required'],
      index: true
    },
    // Snapshotted fields from SubscriptionPlan at time of assignment
    title: {
      type: String,
      default: 'Subscription',
      required: [true, 'Subscription title is required'],
      trim: true
    },
    fiscalYear: {
      type: String,
      default: () => `${new Date().getFullYear()}`,
      required: [true, 'Fiscal year is required'],
      trim: true,
      index: true
    },
    // Strictly positive integer paise (>= 1 paise) snapshotted from plan
    amountPayable: {
      type: Number,
      required: [true, 'Payable amount is required'],
      min: [1, 'amountPayable must be at least 1 paise'],
      validate: {
        validator: Number.isInteger,
        message: 'amountPayable must be an integer in paise'
      }
    },
    // Non-negative integer paise (>= 0)
    // Updated only inside payment or reversal database transactions
    amountPaid: {
      type: Number,
      default: 0,
      min: [0, 'amountPaid cannot be negative'],
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaid must be an integer in paise'
      }
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      index: true
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
    // Invariants:
    // 1. balance = amountPayable - amountPaid is derived dynamically and NEVER stored.
    // 2. status (Active, Partial, Pending, Expired, Inactive) is derived on read and NEVER stored.
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Virtual derived balance (amountPayable - amountPaid)
SubscriptionSchema.virtual('balance').get(function () {
  return Math.max(0, (this.amountPayable || 0) - (this.amountPaid || 0));
});

// Compound Unique Index: prevents duplicate plan assignments to the same member for the same plan
SubscriptionSchema.index({ memberId: 1, planId: 1 }, { unique: true });

export default mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema);
