import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createProjectBodySchema,
  updateProjectBodySchema,
  projectIdParamSchema,
  listProjectsQuerySchema
} from '../validators/projectValidators.js';
import * as projectController from '../controllers/projectController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List projects (projects:read)
router.get(
  '/',
  requirePermission('projects:read'),
  validate(listProjectsQuerySchema, 'query'),
  projectController.listProjects
);

// Create project (projects:create)
router.post(
  '/',
  requirePermission('projects:create'),
  validate(createProjectBodySchema, 'body'),
  projectController.createProject
);

// Get project details (projects:read)
router.get(
  '/:id',
  requirePermission('projects:read'),
  validate(projectIdParamSchema, 'params'),
  projectController.getProject
);

// Update project (projects:update)
router.put(
  '/:id',
  requirePermission('projects:update'),
  validate(projectIdParamSchema, 'params'),
  validate(updateProjectBodySchema, 'body'),
  projectController.updateProject
);

// Soft delete project (projects:delete)
router.delete(
  '/:id',
  requirePermission('projects:delete'),
  validate(projectIdParamSchema, 'params'),
  projectController.deleteProject
);

export default router;
