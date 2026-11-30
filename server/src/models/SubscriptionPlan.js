import mongoose from 'mongoose';

const SubscriptionPlanSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Subscription plan title is required'],
      trim: true,
      maxlength: 100
    },
    fiscalYear: {
      type: String,
      default: () => `${new Date().getFullYear()}`,
      required: [true, 'Fiscal year is required'],
      trim: true,
      index: true
    },
    // Strictly positive integer paise (>= 1 paise)
    amountPayable: {
      type: Number,
      required: [true, 'Subscription plan fee amount is required'],
      min: [1, 'Plan fee must be at least 1 paise'],
      validate: {
        validator: Number.isInteger,
        message: 'Plan fee amount must be an integer in paise'
      }
    },
    startDate: {
      type: Date,
      default: () => new Date(),
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      required: [true, 'End date is required']
    },
    cycle: {
      type: String,
      enum: ['Annual', 'Monthly', 'Quarterly', 'Custom'],
      default: 'Annual',
      required: true
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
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
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Model-level invariant: endDate must be strictly after startDate
SubscriptionPlanSchema.pre('validate', function (next) {
  if (this.startDate && this.endDate) {
    const start = this.startDate instanceof Date ? this.startDate.getTime() : new Date(this.startDate).getTime();
    const end = this.endDate instanceof Date ? this.endDate.getTime() : new Date(this.endDate).getTime();
    if (end <= start) {
      this.invalidate('endDate', 'End date must be strictly after start date');
    }
  }
  next();
});


export default mongoose.models.SubscriptionPlan || mongoose.model('SubscriptionPlan', SubscriptionPlanSchema);
