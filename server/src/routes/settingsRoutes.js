import express from 'express';
import {
  handleGetSettings,
  handleUpdateSettings,
  handleGetEmailStatus,
  handleSendTestEmail,
  handleRunReminders
} from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import { updateSettingsSchema, runRemindersSchema } from '../validators/settingsValidators.js';

const router = express.Router();

router.use(authenticate, mustChangePasswordGate);

router.get('/', requirePermission('settings:read'), handleGetSettings);
router.put('/', requirePermission('settings:update'), validate(updateSettingsSchema), handleUpdateSettings);

// Email Foundation Status & Test Email (Super Admin / settings:update only)
router.get('/email', requirePermission('settings:update'), handleGetEmailStatus);
router.post('/email/test', requirePermission('settings:update'), handleSendTestEmail);

// Manual / Dry-Run Reminders (Super Admin or Accounts Manager)
router.post('/reminders/run', validate(runRemindersSchema), handleRunReminders);

export default router;
