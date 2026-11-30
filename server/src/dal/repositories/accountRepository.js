import mongoose from 'mongoose';
import AccountTransaction from '../../models/AccountTransaction.js';

export const createAccountTransactions = async (transactionsArray, session = null) => {
  const options = session ? { session } : {};
  return AccountTransaction.create(transactionsArray, options);
};

export const createTransaction = async (data, session = null) => {
  const options = session ? { session } : {};
  const [created] = await AccountTransaction.create([data], options);
  return created;
};

export const updateTransaction = async (id, data, session = null) => {
  const options = { new: true, runValidators: true };
  if (session) options.session = session;
  return AccountTransaction.findByIdAndUpdate(id, { $set: data }, options);
};

export const findTransactions = async (filter = {}, options = {}, session = null) => {
  const { skip = 0, limit = 25, sort = { transactionDate: -1, createdAt: -1 } } = options;

  const dataQuery = AccountTransaction.find(filter)
    .populate('relatedProjectId', 'title isApprovedForWebsite category venue')
    .populate('relatedMeetingId', 'title meetingDate venue')
    .populate('relatedMemberId', 'firstName lastName title status')
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email')
    .sort(sort)
    .skip(skip)
    .limit(limit);

  const countQuery = AccountTransaction.countDocuments(filter);

  if (session) {
    dataQuery.session(session);
    countQuery.session(session);
  }

  const [data, total] = await Promise.all([dataQuery.lean(), countQuery]);
  return { data, total };
};

export const findTransactionById = async (id, session = null) => {
  const query = AccountTransaction.findById(id)
    .populate('relatedProjectId', 'title isApprovedForWebsite category venue')
    .populate('relatedMeetingId', 'title meetingDate venue')
    .populate('relatedMemberId', 'firstName lastName title status')
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email');

  if (session) query.session(session);
  return query.lean();
};

export const findTransactionRawById = async (id, session = null) => {
  const query = AccountTransaction.findById(id);
  if (session) query.session(session);
  return query.lean();
};

export const findReversalByOriginalTransactionId = async (originalTransactionId, session = null) => {
  const query = AccountTransaction.findOne({
    isReversal: true,
    relatedTransactionId: originalTransactionId
  });
  if (session) query.session(session);
  return query.lean();
};

/**
 * Aggregates complete accounts summary:
 * - totalIncome (Income non-reversal minus Income reversal)
 * - totalExpenses (Expense non-reversal minus Expense reversal)
 * - netBalance
 * - categoryBreakdown (reversals netted per category)
 * - incomeByCategory
 * - expensesByCategory
 * - projectWise (income, expense, and net per project)
 */
export const getAggregatedSummary = async (filter = {}, session = null) => {
  const basePipeline = [
    { $match: filter },
    {
      $group: {
        _id: {
          category: '$category',
          type: '$type',
          isReversal: '$isReversal'
        },
        total: { $sum: '$amount' }
      }
    }
  ];

  const projectPipeline = [
    {
      $match: {
        ...filter,
        relatedProjectId: { $ne: null }
      }
    },
    {
      $group: {
        _id: {
          projectId: '$relatedProjectId',
          type: '$type',
          isReversal: '$isReversal'
        },
        total: { $sum: '$amount' }
      }
    },
    {
      $lookup: {
        from: 'projects',
        localField: '_id.projectId',
        foreignField: '_id',
        as: 'project'
      }
    },
    {
      $unwind: { path: '$project', preserveNullAndEmptyArrays: true }
    }
  ];

  const [categoryStats, projectStats] = await Promise.all([
    AccountTransaction.aggregate(basePipeline).session(session),
    AccountTransaction.aggregate(projectPipeline).session(session)
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;

  const categoryMap = {};

  for (const item of categoryStats) {
    const { category, type, isReversal } = item._id;
    const amount = item.total;

    if (!categoryMap[category]) {
      categoryMap[category] = { income: 0, expense: 0, net: 0 };
    }

    if (type === 'Income') {
      if (isReversal) {
        totalIncome -= amount;
        categoryMap[category].income -= amount;
      } else {
        totalIncome += amount;
        categoryMap[category].income += amount;
      }
    } else if (type === 'Expense') {
      if (isReversal) {
        totalExpenses -= amount;
        categoryMap[category].expense -= amount;
      } else {
        totalExpenses += amount;
        categoryMap[category].expense += amount;
      }
    }
  }

  // Ensure non-negative paise where appropriate and compute net
  totalIncome = Math.max(0, totalIncome);
  totalExpenses = Math.max(0, totalExpenses);
  const netBalance = totalIncome - totalExpenses;

  const incomeByCategory = {};
  const expensesByCategory = {};
  const categoryBreakdown = {};

  for (const [cat, val] of Object.entries(categoryMap)) {
    const netCatIncome = Math.max(0, val.income);
    const netCatExpense = Math.max(0, val.expense);
    const netCat = netCatIncome - netCatExpense;

    categoryBreakdown[cat] = {
      income: netCatIncome,
      expense: netCatExpense,
      net: netCat
    };

    if (netCatIncome > 0) {
      incomeByCategory[cat] = netCatIncome;
    }
    if (netCatExpense > 0) {
      expensesByCategory[cat] = netCatExpense;
    }
  }

  // Process projectWise
  const projectMap = new Map();

  for (const item of projectStats) {
    const pId = String(item._id.projectId);
    const { type, isReversal } = item._id;
    const amount = item.total;
    const title = item.project?.title || 'Unknown Project';

    if (!projectMap.has(pId)) {
      projectMap.set(pId, {
        projectId: pId,
        projectTitle: title,
        income: 0,
        expense: 0,
        net: 0
      });
    }

    const entry = projectMap.get(pId);
    if (type === 'Income') {
      entry.income += isReversal ? -amount : amount;
    } else if (type === 'Expense') {
      entry.expense += isReversal ? -amount : amount;
    }
  }

  const projectWise = Array.from(projectMap.values()).map((p) => {
    const inc = Math.max(0, p.income);
    const exp = Math.max(0, p.expense);
    return {
      projectId: p.projectId,
      projectTitle: p.projectTitle,
      income: inc,
      expense: exp,
      net: inc - exp
    };
  });

  return {
    totalIncome,
    totalExpenses,
    totalExpense: totalExpenses, // backwards compatibility
    netBalance,
    categoryBreakdown,
    incomeByCategory,
    expensesByCategory,
    projectWise
  };
};

/**
 * Summarizes financials for a single project (net of reversals).
 */
export const getProjectFinancialSummary = async (projectId, filter = {}, session = null) => {
  const pId =
    projectId instanceof mongoose.Types.ObjectId
      ? projectId
      : new mongoose.Types.ObjectId(String(projectId));

  const stats = await AccountTransaction.aggregate([
    {
      $match: {
        ...filter,
        relatedProjectId: pId
      }
    },
    {
      $group: {
        _id: { type: '$type', isReversal: '$isReversal' },
        total: { $sum: '$amount' }
      }
    }
  ]).session(session);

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

  const income = Math.max(0, incomeNormal - incomeReversal);
  const expenses = Math.max(0, expenseNormal - expenseReversal);
  const net = income - expenses;

  return {
    projectId: String(pId),
    income,
    expenses,
    net
  };
};

export const getAggregatedTotals = async (filter = {}, session = null) => {
  const summary = await getAggregatedSummary(filter, session);
  return {
    totalIncome: summary.totalIncome,
    totalExpense: summary.totalExpenses,
    totalExpenses: summary.totalExpenses,
    netBalance: summary.netBalance
  };
};
