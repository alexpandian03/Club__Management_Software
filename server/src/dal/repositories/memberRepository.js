import Member from '../../models/Member.js';

export const findMembers = async (filter = {}, options = {}) => {
  const { skip = 0, limit = 25, sort = { lastName: 1, firstName: 1 } } = options;
  const [data, total] = await Promise.all([
    Member.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Member.countDocuments(filter)
  ]);
  return { data, total };
};

export const findAllMembersMatching = async (filter = {}, sort = { lastName: 1, firstName: 1 }) => {
  return Member.find(filter).sort(sort).lean();
};

export const findMemberById = async (id, session = null) => {
  const query = Member.findById(id);
  if (session) query.session(session);
  return query.lean();
};

export const findMembersByIds = async (ids, session = null) => {
  const query = Member.find({ _id: { $in: ids } });
  if (session) query.session(session);
  return query.lean();
};

export const findMemberByEmail = async (email) => {
  if (!email) return null;
  return Member.findOne({ email: email.toLowerCase().trim() }).lean();
};

export const createMember = async (memberData) => {
  return Member.create(memberData);
};

export const updateMemberById = async (id, updateData) => {
  return Member.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true }).lean();
};

export const getMemberDashboardMetrics = async (fiscalYearStart, fiscalYearEnd) => {
  const [total, active, newThisFiscalYear] = await Promise.all([
    Member.countDocuments({}),
    Member.countDocuments({ status: 'Active' }),
    Member.countDocuments({
      createdAt: { $gte: fiscalYearStart, $lte: fiscalYearEnd }
    })
  ]);
  return { total, active, newThisFiscalYear };
};
