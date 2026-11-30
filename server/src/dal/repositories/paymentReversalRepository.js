import PaymentReversal from '../../models/PaymentReversal.js';

export const createPaymentReversal = async (reversalsArray, session = null) => {
  const options = session ? { session } : {};
  return PaymentReversal.create(reversalsArray, options);
};

export const findReversalByOriginalPaymentId = async (originalPaymentId, session = null) => {
  const query = PaymentReversal.findOne({ originalPaymentId });
  if (session) query.session(session);
  return query.lean();
};

export const findReversalsByPaymentIds = async (paymentIds, session = null) => {
  const query = PaymentReversal.find({ originalPaymentId: { $in: paymentIds } });
  if (session) query.session(session);
  return query.lean();
};

export const findReversalById = async (id, session = null) => {
  const query = PaymentReversal.findById(id);
  if (session) query.session(session);
  return query.lean();
};

export const countReversals = async (filter = {}, session = null) => {
  const query = PaymentReversal.countDocuments(filter);
  if (session) query.session(session);
  return query;
};
