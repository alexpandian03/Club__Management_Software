import mongoose from 'mongoose';

const PaymentReversalSchema = new mongoose.Schema(
  {
    originalPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: [true, 'Original payment ID is required'],
      unique: true,
      index: true
    },
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      required: [true, 'Subscription ID is required'],
      index: true
    },
    reversalVoucherNumber: {
      type: String,
      required: [true, 'Reversal voucher number is required'],
      unique: true,
      trim: true
    },
    // Strictly positive integer paise (>= 1 paise)
    amount: {
      type: Number,
      required: [true, 'Reversal amount is required'],
      min: [1, 'Reversal amount must be at least 1 paise'],
      validate: {
        validator: Number.isInteger,
        message: 'Reversal amount must be an integer in paise'
      }
    },
    reversalDate: {
      type: Date,
      default: Date.now,
      required: true
    },
    reason: {
      type: String,
      required: [true, 'Reversal reason is mandatory'],
      trim: true,
      minlength: [5, 'Reason must be at least 5 characters'],
      maxlength: [300, 'Reason cannot exceed 300 characters']
    },
    authorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Authorizing staff user ID is required']
    },
    linkedReversalTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccountTransaction',
      default: null
    }
  },
  {
    timestamps: true
  }
);

/**
 * IMMUTABILITY GUARDS
 * Invariant: PaymentReversal records are strictly immutable once created.
 * Any attempt to update, replace, or delete an existing reversal document will throw an error.
 */
const throwImmutableReversalError = function (next) {
  const err = new Error('IMMUTABLE_RECORD: Existing PaymentReversal documents cannot be updated, replaced, or deleted.');
  err.code = 'IMMUTABLE_REVERSAL_ERROR';
  if (typeof next === 'function') {
    return next(err);
  }
  throw err;
};

// Document-level save guard
PaymentReversalSchema.pre('save', function (next) {
  if (!this.isNew) {
    return throwImmutableReversalError(next);
  }
  next();
});

// Document-level delete guard
PaymentReversalSchema.pre('deleteOne', { document: true, query: false }, throwImmutableReversalError);

// Query-level update and delete guards
PaymentReversalSchema.pre('updateOne', throwImmutableReversalError);
PaymentReversalSchema.pre('updateMany', throwImmutableReversalError);
PaymentReversalSchema.pre('findOneAndUpdate', throwImmutableReversalError);
PaymentReversalSchema.pre('replaceOne', throwImmutableReversalError);
PaymentReversalSchema.pre('deleteOne', { document: false, query: true }, throwImmutableReversalError);
PaymentReversalSchema.pre('deleteMany', throwImmutableReversalError);
PaymentReversalSchema.pre('findOneAndDelete', throwImmutableReversalError);

export default mongoose.models.PaymentReversal || mongoose.model('PaymentReversal', PaymentReversalSchema);
