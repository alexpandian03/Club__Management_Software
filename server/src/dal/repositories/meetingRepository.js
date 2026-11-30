import mongoose from 'mongoose';
import Meeting from '../../models/Meeting.js';

export const createMeeting = async (data, session = null) => {
  const options = session ? { session } : {};
  const [created] = await Meeting.create([data], options);
  return created;
};

export const findMeetingById = async (id, session = null) => {
  const query = Meeting.findOne({ _id: id, isDeleted: false }).populate(
    'attendance.memberId',
    'firstName lastName title status'
  );
  if (session) query.session(session);
  return query;
};

export const findMeetings = async (filter = {}, options = {}) => {
  const { page = 1, limit = 25, sort = { meetingDate: -1 } } = options;
  const skip = (page - 1) * limit;

  const mongoFilter = { isDeleted: false };

  if (filter.meetingType) {
    mongoFilter.meetingType = filter.meetingType;
  }

  if (typeof filter.isApprovedForWebsite === 'boolean') {
    mongoFilter.isApprovedForWebsite = filter.isApprovedForWebsite;
  }

  if (filter.startDate || filter.endDate) {
    mongoFilter.meetingDate = {};
    if (filter.startDate) {
      mongoFilter.meetingDate.$gte = new Date(filter.startDate);
    }
    if (filter.endDate) {
      mongoFilter.meetingDate.$lte = new Date(filter.endDate);
    }
  }

  if (filter.search) {
    const escaped = filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    mongoFilter.$or = [
      { title: regex },
      { description: regex },
      { venue: regex },
      { minutesOfMeeting: regex }
    ];
  }

  const [docs, total] = await Promise.all([
    Meeting.find(mongoFilter)
      .populate('attendance.memberId', 'firstName lastName title status')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Meeting.countDocuments(mongoFilter)
  ]);

  return {
    docs,
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / limit)
  };
};

export const updateMeeting = async (id, updateData, session = null) => {
  const options = { new: true, runValidators: true };
  if (session) options.session = session;
  return Meeting.findOneAndUpdate({ _id: id, isDeleted: false }, updateData, options).populate(
    'attendance.memberId',
    'firstName lastName title status'
  );
};

export const softDeleteMeeting = async (id, userId, session = null) => {
  const options = { new: true };
  if (session) options.session = session;
  return Meeting.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { isDeleted: true, updatedBy: userId },
    options
  );
};

export const updateMeetingAttendance = async (id, attendanceList, userId, session = null) => {
  const options = { new: true, runValidators: true };
  if (session) options.session = session;
  return Meeting.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { attendance: attendanceList, updatedBy: userId },
    options
  ).populate('attendance.memberId', 'firstName lastName title status');
};

/**
 * Aggregates attendance statistics for a single member across all non-deleted meetings.
 * Uses the { 'attendance.memberId': 1 } index on the meetings collection.
 */
export const getMemberAttendanceAggregation = async (memberId) => {
  const mId = memberId instanceof mongoose.Types.ObjectId ? memberId : new mongoose.Types.ObjectId(String(memberId));

  const stats = await Meeting.aggregate([
    {
      $match: {
        isDeleted: false,
        'attendance.memberId': mId
      }
    },
    { $unwind: '$attendance' },
    {
      $match: {
        'attendance.memberId': mId
      }
    },
    {
      $group: {
        _id: null,
        meetingsCounted: { $sum: 1 },
        present: {
          $sum: {
            $cond: [{ $eq: ['$attendance.status', 'Present'] }, 1, 0]
          }
        },
        excused: {
          $sum: {
            $cond: [{ $eq: ['$attendance.status', 'Excused'] }, 1, 0]
          }
        },
        absent: {
          $sum: {
            $cond: [{ $eq: ['$attendance.status', 'Absent'] }, 1, 0]
          }
        }
      }
    }
  ]);

  if (!stats || stats.length === 0) {
    return {
      meetingsCounted: 0,
      present: 0,
      excused: 0,
      absent: 0,
      percentage: 0
    };
  }

  const { meetingsCounted, present, excused, absent } = stats[0];
  const percentage = meetingsCounted > 0 ? Number(((present / meetingsCounted) * 100).toFixed(2)) : 0;

  return {
    meetingsCounted,
    present,
    excused,
    absent,
    percentage
  };
};

export const findUpcomingMeetings = async (limit = 5, fromDate = new Date()) => {
  return Meeting.find({
    isDeleted: false,
    meetingDate: { $gte: fromDate }
  })
    .sort({ meetingDate: 1 })
    .limit(limit)
    .select('title meetingType meetingDate startTime endTime venue isApprovedForWebsite')
    .lean();
};
