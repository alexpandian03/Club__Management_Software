import { EmailLog } from '../../models/index.js';

export const createEmailLog = async ({ type, recipientUserId = null, recipientMemberId = null }) => {
  return EmailLog.create({
    type,
    recipientUserId,
    recipientMemberId,
    status: 'queued',
    attempts: 0
  });
};

export const updateEmailLogById = async (id, updateData) => {
  return EmailLog.findByIdAndUpdate(id, updateData, { new: true }).lean();
};

export const getEmailLogSummaryAndRecent = async (limit = 20) => {
  const [grouped, groupedByType, recentLogs] = await Promise.all([
    EmailLog.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]),
    EmailLog.aggregate([
      {
        $group: {
          _id: { type: '$type', status: '$status' },
          count: { $sum: 1 }
        }
      }
    ]),
    EmailLog.find({})
      .select('type status attempts errorSummary sentAt createdAt')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
  ]);

  const summary = {
    queued: 0,
    sent: 0,
    failed: 0,
    total: 0
  };

  for (const row of grouped) {
    if (row._id && Object.prototype.hasOwnProperty.call(summary, row._id)) {
      summary[row._id] = row.count;
    }
    summary.total += row.count || 0;
  }

  const byType = {};
  for (const row of groupedByType) {
    const typeKey = row._id?.type || 'UNKNOWN';
    const statusKey = row._id?.status;
    if (!byType[typeKey]) {
      byType[typeKey] = { queued: 0, sent: 0, failed: 0, total: 0 };
    }
    if (statusKey && Object.prototype.hasOwnProperty.call(byType[typeKey], statusKey)) {
      byType[typeKey][statusKey] = row.count;
    }
    byType[typeKey].total += row.count || 0;
  }

  return { summary, byType, recentLogs };
};
