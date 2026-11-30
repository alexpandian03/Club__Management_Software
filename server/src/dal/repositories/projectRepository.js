import mongoose from 'mongoose';
import Project from '../../models/Project.js';
import AccountTransaction from '../../models/AccountTransaction.js';
import { buildProjectStatusFilter } from '../../utils/dateHelper.js';

export const createProject = async (data, session = null) => {
  const options = session ? { session } : {};
  const [created] = await Project.create([data], options);
  return created;
};

export const findProjectById = async (id, session = null) => {
  const query = Project.findOne({ _id: id, isDeleted: false }).populate(
    'chairmanId',
    'firstName lastName title status businessClassification phone email'
  );
  if (session) query.session(session);
  return query;
};

export const findProjectRawById = async (id, session = null) => {
  const query = Project.findById(id);
  if (session) query.session(session);
  return query;
};

export const findProjects = async (filter = {}, options = {}) => {
  const { page = 1, limit = 25, sort = { startDate: -1 } } = options;
  const skip = (page - 1) * limit;

  const andConditions = [{ isDeleted: false }];

  if (filter.status) {
    andConditions.push(buildProjectStatusFilter(filter.status));
  }

  if (typeof filter.isApprovedForWebsite === 'boolean') {
    andConditions.push({ isApprovedForWebsite: filter.isApprovedForWebsite });
  }

  if (filter.search) {
    const escaped = filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    andConditions.push({
      $or: [
        { title: regex },
        { description: regex },
        { venue: regex },
        { category: regex }
      ]
    });
  }

  const mongoFilter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

  const [docs, total] = await Promise.all([
    Project.find(mongoFilter)
      .populate('chairmanId', 'firstName lastName title status email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(mongoFilter)
  ]);

  return {
    docs,
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / limit)
  };
};

export const updateProject = async (id, updateData, session = null) => {
  const options = { new: true, runValidators: true };
  if (session) options.session = session;
  return Project.findOneAndUpdate({ _id: id, isDeleted: false }, updateData, options).populate(
    'chairmanId',
    'firstName lastName title status'
  );
};

export const softDeleteProject = async (id, userId, session = null) => {
  const options = { new: true };
  if (session) options.session = session;
  return Project.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { isDeleted: true, updatedBy: userId },
    options
  );
};

export const countProjects = async (filter = {}, session = null) => {
  const query = Project.countDocuments({ isDeleted: false, ...filter });
  if (session) query.session(session);
  return query;
};

export const findUserAccessibleProjects = async (userId, chairmanMemberIds = []) => {
  const orConditions = [{ createdBy: userId }];
  if (chairmanMemberIds.length > 0) {
    orConditions.push({ chairmanId: { $in: chairmanMemberIds } });
  }
  return Project.find({
    isDeleted: false,
    $or: orConditions
  }).select('_id title').lean();
};

export const findUpcomingProjects = async (limit = 5, fromDate = new Date()) => {
  return Project.find({
    isDeleted: false,
    $or: [
      { status: { $in: ['Upcoming', 'Ongoing'] } },
      { startDate: { $gte: fromDate } }
    ]
  })
    .sort({ startDate: 1 })
    .limit(limit)
    .select('title category startDate endDate status venue isApprovedForWebsite')
    .lean();
};

/**
 * Computes derived actualIncome and actualExpense from AccountTransaction records
 * by relatedProjectId (net of reversals). Never stored.
 *
 * Formula:
 * - actualIncome = sum(Income where isReversal: false) - sum(Income where isReversal: true)
 * - actualExpense = sum(Expense where isReversal: false) - sum(Expense where isReversal: true)
 */
export const getProjectFinancials = async (projectId) => {
  const pId = projectId instanceof mongoose.Types.ObjectId ? projectId : new mongoose.Types.ObjectId(String(projectId));

  const stats = await AccountTransaction.aggregate([
    { $match: { relatedProjectId: pId } },
    {
      $group: {
        _id: { type: '$type', isReversal: '$isReversal' },
        total: { $sum: '$amount' }
      }
    }
  ]);

  let incomeNormal = 0;
  let incomeReversal = 0;
  let expenseNormal = 0;
  let expenseReversal = 0;

  for (const s of stats) {
    if (s._id.type === 'Income') {
      if (s._id.isReversal) {
        incomeReversal += s.total;
      } else {
        incomeNormal += s.total;
      }
    } else if (s._id.type === 'Expense') {
      if (s._id.isReversal) {
        expenseReversal += s.total;
      } else {
        expenseNormal += s.total;
      }
    }
  }

  return {
    actualIncome: Math.max(0, incomeNormal - incomeReversal),
    actualExpense: Math.max(0, expenseNormal - expenseReversal)
  };
};

/**
 * Computes derived actualIncome and actualExpense for a batch of project IDs.
 */
export const getMultipleProjectsFinancials = async (projectIds) => {
  if (!projectIds || projectIds.length === 0) return new Map();

  const objectIds = projectIds.map((id) =>
    id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(String(id))
  );

  const stats = await AccountTransaction.aggregate([
    { $match: { relatedProjectId: { $in: objectIds } } },
    {
      $group: {
        _id: {
          projectId: '$relatedProjectId',
          type: '$type',
          isReversal: '$isReversal'
        },
        total: { $sum: '$amount' }
      }
    }
  ]);

  const map = new Map();
  for (const id of objectIds) {
    map.set(String(id), {
      incomeNormal: 0,
      incomeReversal: 0,
      expenseNormal: 0,
      expenseReversal: 0
    });
  }

  for (const s of stats) {
    const key = String(s._id.projectId);
    if (!map.has(key)) continue;
    const entry = map.get(key);

    if (s._id.type === 'Income') {
      if (s._id.isReversal) entry.incomeReversal += s.total;
      else entry.incomeNormal += s.total;
    } else if (s._id.type === 'Expense') {
      if (s._id.isReversal) entry.expenseReversal += s.total;
      else entry.expenseNormal += s.total;
    }
  }

  const result = new Map();
  for (const [key, entry] of map.entries()) {
    result.set(key, {
      actualIncome: Math.max(0, entry.incomeNormal - entry.incomeReversal),
      actualExpense: Math.max(0, entry.expenseNormal - entry.expenseReversal)
    });
  }

  return result;
};
