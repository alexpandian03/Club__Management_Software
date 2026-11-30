import SubscriptionPlan from '../../models/SubscriptionPlan.js';

export const findSubscriptionPlans = async (filter = {}, options = {}) => {
  const { skip = 0, limit = 25, sort = { createdAt: -1 } } = options;
  const [data, total] = await Promise.all([
    SubscriptionPlan.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    SubscriptionPlan.countDocuments(filter)
  ]);
  return { data, total };
};

export const findSubscriptionPlanById = async (id, session = null) => {
  const query = SubscriptionPlan.findById(id);
  if (session) query.session(session);
  return query.lean();
};

export const createSubscriptionPlan = async (data, session = null) => {
  if (session) {
    const [doc] = await SubscriptionPlan.create([data], { session });
    return doc.toObject();
  }
  const doc = await SubscriptionPlan.create(data);
  return doc.toObject();
};

export const updateSubscriptionPlanById = async (id, updateData, session = null) => {
  const options = { new: true, runValidators: true, lean: true };
  if (session) options.session = session;
  return SubscriptionPlan.findByIdAndUpdate(id, { $set: updateData }, options);
};

export const countSubscriptionPlans = async (filter = {}) => {
  return SubscriptionPlan.countDocuments(filter);
};
