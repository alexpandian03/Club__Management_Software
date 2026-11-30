import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createPageBodySchema,
  updatePageBodySchema,
  pageIdParamSchema,
  listPagesQuerySchema
} from '../validators/pageValidators.js';
import * as dynamicPageController from '../controllers/dynamicPageController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List pages (pages:read)
router.get(
  '/',
  requirePermission('pages:read'),
  validate(listPagesQuerySchema, 'query'),
  dynamicPageController.listPages
);

// Create page (pages:manage)
router.post(
  '/',
  requirePermission('pages:manage'),
  validate(createPageBodySchema, 'body'),
  dynamicPageController.createPage
);

// Get page by ID (pages:read)
router.get(
  '/:id',
  requirePermission('pages:read'),
  validate(pageIdParamSchema, 'params'),
  dynamicPageController.getPageById
);

// Update page (pages:manage)
router.put(
  '/:id',
  requirePermission('pages:manage'),
  validate(pageIdParamSchema, 'params'),
  validate(updatePageBodySchema, 'body'),
  dynamicPageController.updatePage
);

// Delete page (soft-delete / archive) (pages:manage)
router.delete(
  '/:id',
  requirePermission('pages:manage'),
  validate(pageIdParamSchema, 'params'),
  dynamicPageController.deletePage
);

export default router;
