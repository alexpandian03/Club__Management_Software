import mongoose from 'mongoose';

const CustomFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    value: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const MemberSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: 50
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: 50
    },
    title: {
      type: String,
      default: '',
      trim: true,
      maxlength: 50
    },
    clubRole: {
      type: String,
      default: '',
      trim: true,
      maxlength: 50
    },
    dateOfBirth: {
      type: Date,
      default: null
    },
    weddingAnniversary: {
      type: Date,
      default: null
    },
    familyDetails: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    businessName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    businessClassification: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    profilePhotoUrl: {
      type: String,
      default: '',
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    email: {
      type: String,
      default: null,
      trim: true,
      lowercase: true
    },
    address: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300
    },
    membershipType: {
      type: String,
      default: 'Regular',
      required: true,
      trim: true
    },
    // Lifecycle status: 'Active', 'Inactive', 'Deactivated'.
    // Invariant: status is the ONLY lifecycle field (no isDeleted). Soft-delete = 'Deactivated'.
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Deactivated'],
      default: 'Active',
      required: true,
      index: true
    },
    joiningDate: {
      type: Date,
      default: Date.now,
      required: true
    },
    customFields: {
      type: [CustomFieldSchema],
      default: []
    },
    isApprovedForWebsite: {
      type: Boolean,
      default: false,
      required: true
    },
    emailOptOut: {
      type: Boolean,
      default: false
    },
    consentRecordedAt: {
      type: Date,
      default: null
    },
    deactivatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    deactivatedAt: {
      type: Date,
      default: null
    },
    deactivationReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300
    },
    reactivatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reactivatedAt: {
      type: Date,
      default: null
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

// Indexes
// Partial unique index: enforces uniqueness ONLY when email is a string, allowing multiple offline members without email (null or undefined)
MemberSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } }
  }
);
MemberSchema.index({ isApprovedForWebsite: 1, status: 1 });
MemberSchema.index({ lastName: 1, firstName: 1 });
MemberSchema.index({ phone: 1 });

export default mongoose.models.Member || mongoose.model('Member', MemberSchema);
