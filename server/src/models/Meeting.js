import mongoose from 'mongoose';

const AttendanceRecordSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Excused'],
      required: true
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    }
  },
  { _id: false }
);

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

const GuestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Guest name is required'],
      trim: true,
      maxlength: 100
    },
    designation: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    organization: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    invitedBy: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    }
  },
  { _id: false }
);

const MeetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: 100
    },
    meetingType: {
      type: String,
      enum: ['Regular', 'Board', 'AGM', 'Fellowship', 'Committee'],
      default: 'Regular',
      required: true
    },
    meetingDate: {
      type: Date,
      required: [true, 'Meeting date is required'],
      index: true
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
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
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    minutesOfMeeting: {
      type: String,
      default: ''
    },
    guests: {
      type: [GuestSchema],
      default: []
    },
    specialGuests: {
      type: [GuestSchema],
      default: []
    },
    sponsors: {
      type: [SponsorSchema],
      default: []
    },
    attendance: {
      type: [AttendanceRecordSchema],
      default: []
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
MeetingSchema.index({ isApprovedForWebsite: 1, isDeleted: 1, meetingDate: -1 });
MeetingSchema.index({ 'attendance.memberId': 1 });

export default mongoose.models.Meeting || mongoose.model('Meeting', MeetingSchema);
