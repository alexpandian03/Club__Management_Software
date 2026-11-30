import mongoose from 'mongoose';

const ClubSettingsSchema = new mongoose.Schema(
  {
    clubName: {
      type: String,
      required: [true, 'Club name is required'],
      trim: true,
      maxlength: 120
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Official club email is required'],
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      default: '',
      trim: true
    },
    address: {
      type: String,
      required: [true, 'Registered club address is required'],
      trim: true,
      maxlength: 300
    },
    contactPerson: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    officeInfo: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200
    },
    websiteUrl: {
      type: String,
      default: '',
      trim: true
    },
    socialLinks: {
      facebook: { type: String, default: '', trim: true },
      instagram: { type: String, default: '', trim: true },
      linkedin: { type: String, default: '', trim: true },
      youtube: { type: String, default: '', trim: true },
      twitter: { type: String, default: '', trim: true }
    },
    googleMapsUrl: {
      type: String,
      default: '',
      trim: true
    },
    charterNumber: {
      type: String,
      default: '',
      trim: true
    },
    bankDetails: {
      accountName: { type: String, default: '', trim: true },
      accountNumber: { type: String, default: '', trim: true },
      bankName: { type: String, default: '', trim: true },
      ifscCode: { type: String, default: '', trim: true },
      branch: { type: String, default: '', trim: true }
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    // Note: Default is 1 (calendar year) until client confirms Question 7 (unconfirmed)
    fiscalYearStartMonth: {
      type: Number,
      default: 1,
      min: 1,
      max: 12,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'fiscalYearStartMonth must be an integer between 1 and 12'
      }
    },
    // Phase 2 Task 14B: Notification & Reminder Configuration
    emailReceiptsEnabled: {
      type: Boolean,
      default: true
    },
    enquiryNotificationEmails: {
      type: [String],
      default: []
    },
    reminderSettings: {
      dueSoonEnabled: { type: Boolean, default: true },
      dueSoonDays: { type: Number, default: 7, min: 0, max: 60 },
      dueTodayEnabled: { type: Boolean, default: true },
      overdueEnabled: { type: Boolean, default: true },
      overdueDays: { type: Number, default: 7, min: 0, max: 60 },
      endingSoonEnabled: { type: Boolean, default: true },
      endingSoonDays: { type: Number, default: 14, min: 0, max: 60 }
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);


export default mongoose.models.ClubSettings || mongoose.model('ClubSettings', ClubSettingsSchema);
