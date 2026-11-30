import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createNewsBodySchema,
  updateNewsBodySchema,
  newsIdParamSchema,
  listNewsQuerySchema
} from '../validators/newsValidators.js';
import * as newsController from '../controllers/newsController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List news articles (news:read)
router.get(
  '/',
  requirePermission('news:read'),
  validate(listNewsQuerySchema, 'query'),
  newsController.listNews
);

// Create news article (news:manage)
router.post(
  '/',
  requirePermission('news:manage'),
  validate(createNewsBodySchema, 'body'),
  newsController.createNews
);

// Get news article by ID (news:read)
router.get(
  '/:id',
  requirePermission('news:read'),
  validate(newsIdParamSchema, 'params'),
  newsController.getNewsById
);

// Update news article (news:manage)
router.put(
  '/:id',
  requirePermission('news:manage'),
  validate(newsIdParamSchema, 'params'),
  validate(updateNewsBodySchema, 'body'),
  newsController.updateNews
);

// Delete news article (soft-delete / archive) (news:manage)
router.delete(
  '/:id',
  requirePermission('news:manage'),
  validate(newsIdParamSchema, 'params'),
  newsController.deleteNews
);

export default router;
