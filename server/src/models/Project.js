import mongoose from 'mongoose';

const SponsorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Sponsor name is required'],
      trim: true,
      maxlength: 100
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 250
    }
  },
  { _id: false }
);

const ProjectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: 120
    },
    category: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    description: {
      type: String,
      required: [true, 'Project description is required']
    },
    chairmanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Project Chairman is required'],
      index: true
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required']
    },
    startTime: {
      type: String,
      default: '',
      trim: true
    },
    endTime: {
      type: String,
      default: '',
      trim: true
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      maxlength: 150
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Ongoing', 'Completed'],
      default: 'Upcoming',
      required: true,
      index: true
    },
    beneficiaryCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'beneficiaryCount must be an integer'
      }
    },
    manHours: {
      type: Number,
      default: 0,
      min: [0, 'manHours cannot be negative'],
      required: true,
      validate: {
        validator: (val) => Number.isFinite(val) && Math.round(val * 100) === val * 100,
        message: 'manHours cannot have more than 2 decimal places'
      }
    },
    sponsors: {
      type: [SponsorSchema],
      default: []
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    // Label only in Phase 1
    recurringSchedule: {
      type: String,
      enum: ['None', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'],
      default: 'None',
      required: true
    },
    // Non-negative integer paise (>= 0)
    budgetedIncome: {
      type: Number,
      default: 0,
      min: [0, 'budgetedIncome cannot be negative'],
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'budgetedIncome must be an integer in paise'
      }
    },
    // Non-negative integer paise (>= 0)
    budgetedExpense: {
      type: Number,
      default: 0,
      min: [0, 'budgetedExpense cannot be negative'],
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'budgetedExpense must be an integer in paise'
      }
    },
    photos: {
      type: [String],
      default: []
    },
    documents: {
      type: [String],
      default: []
    },
    isApprovedForWebsite: {
      type: Boolean,
      default: false,
      required: true
    },
    isDeleted: {
      type: Boolean,
      default: false,
      required: true,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

// Indexes
ProjectSchema.index({ isApprovedForWebsite: 1, isDeleted: 1, startDate: -1 });

export default mongoose.models.Project || mongoose.model('Project', ProjectSchema);
