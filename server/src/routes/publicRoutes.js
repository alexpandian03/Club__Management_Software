import express from 'express';
import { validate } from '../middleware/validate.js';
import {
  publicGeneralLimiter,
  publicEnquiryLimiter
} from '../middleware/rateLimiter.js';
import { publicCacheMiddleware } from '../utils/publicCache.js';
import {
  listPublicMembersQuerySchema,
  listPublicProjectsQuerySchema,
  listPublicMeetingsQuerySchema,
  listPublicNewsQuerySchema,
  publicProjectIdParamSchema,
  publicSlugParamSchema,
  publicEnquiryBodySchema,
  publicUnsubscribeBodySchema
} from '../validators/publicValidators.js';
import * as publicController from '../controllers/publicController.js';

const router = express.Router();

// General public rate limiting
router.use(publicGeneralLimiter);

// 1. Public Club Settings
router.get(
  '/settings',
  publicCacheMiddleware('settings'),
  publicController.getPublicSettings
);

// 2. Public Member Directory (Active & Approved only)
router.get(
  '/members',
  validate(listPublicMembersQuerySchema, 'query'),
  publicCacheMiddleware('members'),
  publicController.listPublicMembers
);

// 3. Public Projects Showcase (Approved & Not Deleted only)
router.get(
  '/projects',
  validate(listPublicProjectsQuerySchema, 'query'),
  publicCacheMiddleware('projects'),
  publicController.listPublicProjects
);

// 4. Public Project Detail by ID
router.get(
  '/projects/:id',
  validate(publicProjectIdParamSchema, 'params'),
  publicCacheMiddleware('projects', []),
  publicController.getPublicProjectById
);

// 5. Public Meetings Calendar (Approved & Not Deleted only)
router.get(
  '/meetings',
  validate(listPublicMeetingsQuerySchema, 'query'),
  publicCacheMiddleware('meetings'),
  publicController.listPublicMeetings
);

// 6. Public News Articles (Published only)
router.get(
  '/news',
  validate(listPublicNewsQuerySchema, 'query'),
  publicCacheMiddleware('news'),
  publicController.listPublicNews
);

// 7. Public News Article by Slug
router.get(
  '/news/:slug',
  validate(publicSlugParamSchema, 'params'),
  publicCacheMiddleware('news', []),
  publicController.getPublicNewsBySlug
);

// 8. Public Custom Pages List & Detail (Published only)
router.get(
  '/pages',
  publicCacheMiddleware('pages'),
  publicController.listPublicPages
);

router.get(
  '/pages/:slug',
  validate(publicSlugParamSchema, 'params'),
  publicCacheMiddleware('pages', []),
  publicController.getPublicPageBySlug
);

// 9. Ingest Public Visitor Enquiry (Rate limited: 5 / 15m; Honeypot protected)
router.post(
  '/enquiry',
  publicEnquiryLimiter,
  validate(publicEnquiryBodySchema, 'body'),
  publicController.submitPublicEnquiry
);

// 10. One-click unsubscribe from subscription reminder emails (signed token, no login)
router.post(
  '/unsubscribe',
  validate(publicUnsubscribeBodySchema, 'body'),
  publicController.unsubscribeReminders
);

// 11. System Workflow Overview
router.get('/workflow', publicController.getSystemWorkflow);

export default router;
