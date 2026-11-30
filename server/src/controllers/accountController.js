import {
  recordTransaction as recordTransactionService,
  listTransactions as listTransactionsService,
  getTransactionById as getTransactionByIdService,
  updateTransaction as updateTransactionService,
  reverseManualTransaction as reverseManualTransactionService,
  getAccountsSummary as getAccountsSummaryService,
  getProjectSummary as getProjectSummaryService
} from '../dal/services/accountService.js';
import { reconcileAllSubscriptions } from '../dal/services/reconciliationService.js';

export const createTransaction = async (req, res, next) => {
  try {
    const result = await recordTransactionService(req.body, req.user);
    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const listTransactions = async (req, res, next) => {
  try {
    const result = await listTransactionsService({
      query: req.query,
      user: req.user
    });
    res.status(200).json({
      success: true,
      data: result.transactions,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const getTransaction = async (req, res, next) => {
  try {
    const result = await getTransactionByIdService(req.params.id, {
      user: req.user
    });
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const updateTransaction = async (req, res, next) => {
  try {
    const result = await updateTransactionService(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const reverseTransaction = async (req, res, next) => {
  try {
    const result = await reverseManualTransactionService(req.params.id, req.body.reason, req.user);
    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const getAccountsSummary = async (req, res, next) => {
  try {
    const result = await getAccountsSummaryService({
      query: req.query,
      user: req.user
    });
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const getProjectSummary = async (req, res, next) => {
  try {
    const result = await getProjectSummaryService(req.params.projectId, {
      query: req.query,
      user: req.user
    });
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const reconcileAccounts = async (req, res, next) => {
  try {
    const report = await reconcileAllSubscriptions();
    res.status(200).json({
      success: true,
      data: {
        subscriptionsChecked: report.total,
        discrepanciesFound: report.mismatchedCount,
        status: report.isHealthy ? 'HEALTHY' : 'DISCREPANCIES_DETECTED'
      }
    });
  } catch (err) {
    next(err);
  }
};
