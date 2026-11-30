import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import * as dashboardController from '../controllers/dashboardController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// Get dashboard summary metrics (filtered by caller permissions)
router.get(
  '/summary',
  requirePermission('dashboard:read'),
  dashboardController.getDashboardSummary
);

export default router;
