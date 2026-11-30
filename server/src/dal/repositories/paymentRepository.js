import Payment from '../../models/Payment.js';

export const hasAnyPayment = async (session = null) => {
  const query = Payment.countDocuments();
  if (session) query.session(session);
  const count = await query;
  return count > 0;
};

export const findPaymentById = async (id, session = null) => {
  const query = Payment.findById(id);
  if (session) query.session(session);
  return query.lean();
};

export const createPayment = async (paymentsArray, session = null) => {
  const options = session ? { session } : {};
  return Payment.create(paymentsArray, options);
};

export const findPayments = async (filter = {}, options = {}, session = null) => {
  const { page = 1, limit = 25, sort = { createdAt: -1 } } = options;
  const skip = (page - 1) * limit;

  const dataQuery = Payment.find(filter)
    .populate('memberId', 'firstName lastName phone email')
    .populate('subscriptionId', 'title fiscalYear')
    .sort(sort)
    .skip(skip)
    .limit(limit);
  const countQuery = Payment.countDocuments(filter);

  if (session) {
    dataQuery.session(session);
    countQuery.session(session);
  }

  const [data, total] = await Promise.all([dataQuery.lean(), countQuery]);
  return { data, total };
};

export const findPaymentsBySubscriptionId = async (subscriptionId, session = null) => {
  const query = Payment.find({ subscriptionId }).sort({ createdAt: 1, paymentDate: 1 });
  if (session) query.session(session);
  return query.lean();
};

export const countPayments = async (filter = {}, session = null) => {
  const query = Payment.countDocuments(filter);
  if (session) query.session(session);
  return query;
};

export const findRecentPayments = async (limit = 5) => {
  const payments = await Payment.find()
    .sort({ paymentDate: -1, createdAt: -1 })
    .limit(limit)
    .populate('memberId', 'firstName lastName')
    .select('_id receiptNumber amount paymentMode paymentDate isReversed memberId')
    .lean();

  return payments.map((p) => ({
    _id: p._id,
    receiptNumber: p.receiptNumber,
    amount: p.amount,
    paymentMode: p.paymentMode,
    paymentDate: p.paymentDate,
    isReversed: p.isReversed,
    member: p.memberId
      ? {
          _id: p.memberId._id,
          firstName: p.memberId.firstName,
          lastName: p.memberId.lastName
        }
      : null
  }));
};
