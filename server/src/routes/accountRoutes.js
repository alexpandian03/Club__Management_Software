import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission, requireAnyPermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createTransactionBodySchema,
  updateTransactionBodySchema,
  reverseTransactionBodySchema,
  listTransactionsQuerySchema,
  summaryQuerySchema,
  transactionIdParamSchema,
  projectIdParamSchema
} from '../validators/accountValidators.js';
import * as accountController from '../controllers/accountController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List general ledger transactions
router.get(
  '/transactions',
  requireAnyPermission('accounts:read', 'project_expense_create'),
  validate(listTransactionsQuerySchema, 'query'),
  accountController.listTransactions
);

// Record manual transaction (accounts:manage OR project_expense_create)
router.post(
  '/transactions',
  requireAnyPermission('accounts:manage', 'project_expense_create'),
  validate(createTransactionBodySchema, 'body'),
  accountController.createTransaction
);

// Get single transaction by ID
router.get(
  '/transactions/:id',
  requireAnyPermission('accounts:read', 'project_expense_create'),
  validate(transactionIdParamSchema, 'params'),
  accountController.getTransaction
);

// Update manual transaction (accounts:manage only)
router.put(
  '/transactions/:id',
  requirePermission('accounts:manage'),
  validate(transactionIdParamSchema, 'params'),
  validate(updateTransactionBodySchema, 'body'),
  accountController.updateTransaction
);

// Reverse manual transaction (accounts:manage only)
router.post(
  '/transactions/:id/reverse',
  requirePermission('accounts:manage'),
  validate(transactionIdParamSchema, 'params'),
  validate(reverseTransactionBodySchema, 'body'),
  accountController.reverseTransaction
);

// Get accounting summary (net of reversals)
router.get(
  '/summary',
  requirePermission('accounts:read'),
  validate(summaryQuerySchema, 'query'),
  accountController.getAccountsSummary
);

// Get project-specific financial summary
router.get(
  '/summary/project/:projectId',
  requireAnyPermission('accounts:read', 'project_expense_create'),
  validate(projectIdParamSchema, 'params'),
  validate(summaryQuerySchema, 'query'),
  accountController.getProjectSummary
);

// Reconcile financial balances integrity check (accounts:manage)
router.post(
  '/reconcile',
  requirePermission('accounts:manage'),
  accountController.reconcileAccounts
);

export default router;
