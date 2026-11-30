import mongoose from 'mongoose';

const PaymentSchema = new mongoose.Schema(
  {
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      required: [true, 'Subscription ID is required'],
      index: true
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member ID is required'],
      index: true
    },
    receiptNumber: {
      type: String,
      required: [true, 'Receipt number is required'],
      unique: true,
      trim: true
    },
    // Strictly positive integer paise (>= 1 paise)
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [1, 'Payment amount must be at least 1 paise'],
      validate: {
        validator: Number.isInteger,
        message: 'Payment amount must be an integer in paise'
      }
    },
    paymentDate: {
      type: Date,
      default: Date.now,
      required: true,
      index: true
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'Cheque', 'UPI', 'Other'],
      default: 'Cash',
      required: true
    },
    referenceNumber: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    proofImageUrl: {
      type: String,
      default: '',
      trim: true
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Receiving staff user ID is required']
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    linkedAccountTransactionId: {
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
 * Invariant: Payment records are strictly immutable once created.
 * Any attempt to update, replace, or delete an existing payment document will throw an error.
 */
const throwImmutablePaymentError = function (next) {
  const err = new Error('IMMUTABLE_RECORD: Existing Payment documents cannot be updated, replaced, or deleted.');
  err.code = 'IMMUTABLE_PAYMENT_ERROR';
  if (typeof next === 'function') {
    return next(err);
  }
  throw err;
};

// Document-level save guard (prevent modifying existing document)
PaymentSchema.pre('save', function (next) {
  if (!this.isNew) {
    return throwImmutablePaymentError(next);
  }
  if (!this.recordedBy && this.receivedBy) {
    this.recordedBy = this.receivedBy;
  }
  next();
});

// Document-level delete guard
PaymentSchema.pre('deleteOne', { document: true, query: false }, throwImmutablePaymentError);

// Query-level update and delete guards
PaymentSchema.pre('updateOne', throwImmutablePaymentError);
PaymentSchema.pre('updateMany', throwImmutablePaymentError);
PaymentSchema.pre('findOneAndUpdate', throwImmutablePaymentError);
PaymentSchema.pre('replaceOne', throwImmutablePaymentError);
PaymentSchema.pre('deleteOne', { document: false, query: true }, throwImmutablePaymentError);
PaymentSchema.pre('deleteMany', throwImmutablePaymentError);
PaymentSchema.pre('findOneAndDelete', throwImmutablePaymentError);

export default mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
