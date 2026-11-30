import {
  recordPayment as recordPaymentService,
  getPrintableReceipt as getPrintableReceiptService,
  reversePayment as reversePaymentService,
  resendReceiptEmail as resendReceiptEmailService,
  listPayments as listPaymentsService,
  listSubscriptionPayments as listSubscriptionPaymentsService
} from '../dal/services/paymentService.js';

export const recordSubscriptionPayment = async (req, res, next) => {
  try {
    const result = await recordPaymentService(req.params.id, req.body, req.user._id);
    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const getReceipt = async (req, res, next) => {
  try {
    const receipt = await getPrintableReceiptService(req.params.id);
    res.status(200).json({
      success: true,
      data: receipt
    });
  } catch (err) {
    next(err);
  }
};

export const reversePayment = async (req, res, next) => {
  try {
    const result = await reversePaymentService(req.params.id, req.body.reason, req.user._id);
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const resendReceipt = async (req, res, next) => {
  try {
    const roleName = req.user?.roleId?.name;
    if (!['Super Admin', 'Accounts Manager'].includes(roleName)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only Super Admin or Accounts Manager can resend receipt emails.'
        }
      });
    }

    const result = await resendReceiptEmailService(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Receipt email has been queued for delivery.',
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const listPayments = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.subscriptionId) filter.subscriptionId = req.query.subscriptionId;
    if (req.query.memberId) filter.memberId = req.query.memberId;
    if (req.query.paymentMode) filter.paymentMode = req.query.paymentMode;

    const options = {
      page: req.query.page || 1,
      limit: req.query.limit || 25
    };

    const result = await listPaymentsService(filter, options);
    res.status(200).json({
      success: true,
      data: result.payments,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const listSubscriptionPayments = async (req, res, next) => {
  try {
    const options = {
      page: req.query.page || 1,
      limit: req.query.limit || 25
    };

    const result = await listSubscriptionPaymentsService(req.params.id, options);
    res.status(200).json({
      success: true,
      data: result.payments,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};
