import mongoose from 'mongoose';
import Subscription from '../../models/Subscription.js';
import {
  buildSubscriptionDerivedStatusExpr,
  buildSubscriptionIsOverdueExpr
} from '../services/subscriptionStatus.js';

export const findSubscriptions = async (filter = {}, options = {}, now = new Date()) => {
  const { page = 1, limit = 25, sort = { createdAt: -1 } } = options;
  const skip = (page - 1) * limit;

  // 1. Initial match on native stored fields
  const initialMatch = {};
  if (filter.memberId) {
    initialMatch.memberId =
      filter.memberId instanceof mongoose.Types.ObjectId
        ? filter.memberId
        : new mongoose.Types.ObjectId(String(filter.memberId));
  }
  if (filter.planId) {
    initialMatch.planId =
      filter.planId instanceof mongoose.Types.ObjectId
        ? filter.planId
        : new mongoose.Types.ObjectId(String(filter.planId));
  }
  if (filter.fiscalYear) {
    initialMatch.fiscalYear = filter.fiscalYear;
  }

  // 2. Aggregation pipeline evaluating derived status inside MongoDB
  const pipeline = [
    { $match: initialMatch },
    {
      $lookup: {
        from: 'members',
        localField: 'memberId',
        foreignField: '_id',
        as: 'member'
      }
    },
    { $unwind: { path: '$member', preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        balance: { $max: [0, { $subtract: ['$amountPayable', '$amountPaid'] }] },
        derivedStatus: buildSubscriptionDerivedStatusExpr(now),
        isOverdue: buildSubscriptionIsOverdueExpr(now)
      }
    }
  ];

  // 3. Post-match on MongoDB-derived status and overdue flags
  const postMatch = {};
  if (filter.status) {
    postMatch.derivedStatus = filter.status;
  }
  if (filter.overdue !== undefined && filter.overdue !== null) {
    postMatch.isOverdue = filter.overdue === true || filter.overdue === 'true';
  }

  if (Object.keys(postMatch).length > 0) {
    pipeline.push({ $match: postMatch });
  }

  // 4. Facet for pagination and total count
  pipeline.push({
    $facet: {
      data: [
        { $sort: sort },
        { $skip: skip },
        { $limit: limit },
        {
          $project: {
            _id: 1,
            memberId: 1,
            planId: 1,
            title: 1,
            fiscalYear: 1,
            amountPayable: 1,
            amountPaid: 1,
            startDate: 1,
            endDate: 1,
            dueDate: 1,
            balance: 1,
            status: '$derivedStatus',
            isOverdue: 1,
            createdAt: 1,
            updatedAt: 1,
            member: {
              _id: '$member._id',
              firstName: '$member.firstName',
              lastName: '$member.lastName',
              phone: '$member.phone',
              email: '$member.email',
              status: '$member.status'
            }
          }
        }
      ],
      total: [{ $count: 'count' }]
    }
  });

  const [result] = await Subscription.aggregate(pipeline);
  const data = result?.data || [];
  const total = result?.total?.[0]?.count || 0;

  return { data, total };
};

export const findSubscriptionById = async (id, session = null) => {
  const query = Subscription.findById(id).populate('memberId', 'firstName lastName phone email status');
  if (session) query.session(session);
  return query.lean();
};

export const findSubscriptionByMemberAndPlan = async (memberId, planId, session = null) => {
  const query = Subscription.findOne({ memberId, planId });
  if (session) query.session(session);
  return query.lean();
};

export const createSubscriptions = async (subscriptionsArray, session = null) => {
  const options = session ? { session } : {};
  return Subscription.create(subscriptionsArray, options);
};

export const countSubscriptions = async (filter = {}, session = null) => {
  const query = Subscription.countDocuments(filter);
  if (session) query.session(session);
  return query;
};

export const findAllSubscriptionIds = async () => {
  return Subscription.find().select('_id').lean();
};

export const atomicRecordPayment = async (subscriptionId, amount, session) => {
  return Subscription.updateOne(
    {
      _id: subscriptionId,
      $expr: {
        $lte: ['$amountPaid', { $subtract: ['$amountPayable', amount] }]
      }
    },
    {
      $inc: { amountPaid: amount }
    },
    { session }
  );
};

export const atomicReversePayment = async (subscriptionId, amount, session) => {
  return Subscription.updateOne(
    {
      _id: subscriptionId,
      amountPaid: { $gte: amount }
    },
    {
      $inc: { amountPaid: -amount }
    },
    { session }
  );
};

export const getDuesDashboardMetrics = async (now = new Date()) => {
  const stats = await Subscription.aggregate([
    {
      $lookup: {
        from: 'members',
        localField: 'memberId',
        foreignField: '_id',
        as: 'member'
      }
    },
    { $unwind: '$member' },
    { $match: { 'member.status': { $ne: 'Deactivated' } } },
    {
      $addFields: {
        balance: { $max: [0, { $subtract: ['$amountPayable', '$amountPaid'] }] },
        isOverdue: buildSubscriptionIsOverdueExpr(now)
      }
    },
    {
      $group: {
        _id: null,
        totalPayable: { $sum: '$amountPayable' },
        collected: { $sum: '$amountPaid' },
        outstandingBalance: { $sum: '$balance' },
        overdueCount: {
          $sum: {
            $cond: [{ $eq: ['$isOverdue', true] }, 1, 0]
          }
        },
        outstandingMembers: {
          $addToSet: {
            $cond: [{ $gt: ['$balance', 0] }, '$memberId', '$$REMOVE']
          }
        }
      }
    }
  ]);

  if (!stats || stats.length === 0) {
    return {
      totalPayable: 0,
      collected: 0,
      outstandingBalance: 0,
      overdueCount: 0,
      outstandingMembersCount: 0
    };
  }

  const { totalPayable, collected, outstandingBalance, overdueCount, outstandingMembers } = stats[0];
  return {
    totalPayable: Math.max(0, totalPayable),
    collected: Math.max(0, collected),
    outstandingBalance: Math.max(0, outstandingBalance),
    overdueCount: Math.max(0, overdueCount),
    outstandingMembersCount: Array.isArray(outstandingMembers) ? outstandingMembers.length : 0
  };
};

export const findAttentionDues = async (limit = 5, now = new Date()) => {
  const pipeline = [
    {
      $lookup: {
        from: 'members',
        localField: 'memberId',
        foreignField: '_id',
        as: 'member'
      }
    },
    { $unwind: '$member' },
    { $match: { 'member.status': { $ne: 'Deactivated' } } },
    {
      $addFields: {
        balance: { $max: [0, { $subtract: ['$amountPayable', '$amountPaid'] }] },
        derivedStatus: buildSubscriptionDerivedStatusExpr(now),
        isOverdue: buildSubscriptionIsOverdueExpr(now)
      }
    },
    {
      $match: {
        balance: { $gt: 0 }
      }
    },
    {
      $addFields: {
        attentionPriority: {
          $switch: {
            branches: [
              { case: { $eq: ['$derivedStatus', 'Expired'] }, then: 1 },
              { case: { $eq: ['$isOverdue', true] }, then: 2 },
              { case: { $eq: ['$derivedStatus', 'Partial'] }, then: 3 }
            ],
            default: 4
          }
        }
      }
    },
    { $sort: { attentionPriority: 1, dueDate: 1, createdAt: -1 } },
    { $limit: limit },
    {
      $project: {
        _id: 1,
        title: 1,
        fiscalYear: 1,
        amountPayable: 1,
        amountPaid: 1,
        balance: 1,
        status: '$derivedStatus',
        isOverdue: 1,
        dueDate: 1,
        member: {
          _id: '$member._id',
          firstName: '$member.firstName',
          lastName: '$member.lastName'
        }
      }
    }
  ];

  return Subscription.aggregate(pipeline);
};

export const findAllSubscriptionsForReminders = async () => {
  return Subscription.find({})
    .populate('memberId', 'firstName lastName title email status emailOptOut')
    .lean();
};
