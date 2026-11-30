import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  enquiryIdParamSchema,
  updateEnquiryStatusBodySchema,
  listEnquiriesQuerySchema
} from '../validators/enquiryValidators.js';
import * as enquiryController from '../controllers/enquiryController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List inquiries (enquiries:read)
router.get(
  '/',
  requirePermission('enquiries:read'),
  validate(listEnquiriesQuerySchema, 'query'),
  enquiryController.listEnquiries
);

// Get inquiry counts by status (enquiries:read)
router.get(
  '/counts',
  requirePermission('enquiries:read'),
  enquiryController.getEnquiryCounts
);

// Get inquiry by ID (enquiries:read)
router.get(
  '/:id',
  requirePermission('enquiries:read'),
  validate(enquiryIdParamSchema, 'params'),
  enquiryController.getEnquiryById
);

// Update inquiry status & append note (enquiries:manage)
router.patch(
  '/:id/status',
  requirePermission('enquiries:manage'),
  validate(enquiryIdParamSchema, 'params'),
  validate(updateEnquiryStatusBodySchema, 'body'),
  enquiryController.updateEnquiryStatus
);

export default router;
