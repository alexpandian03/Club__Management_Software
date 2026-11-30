import express from 'express';
import {
  handleListUsers,
  handleGetUser,
  handleCreateUser,
  handleUpdateUser,
  handleUnlockUser
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema
} from '../validators/userValidators.js';

const router = express.Router();

// Apply authentication and password-change gate to all user management routes
router.use(authenticate, mustChangePasswordGate);

router.get('/', requirePermission('users:read'), validate(listUsersQuerySchema, 'query'), handleListUsers);
router.post('/', requirePermission('users:manage'), validate(createUserSchema), handleCreateUser);
router.get('/:id', requirePermission('users:read'), validate(idParamSchema, 'params'), handleGetUser);
router.put(
  '/:id',
  requirePermission('users:manage'),
  validate(idParamSchema, 'params'),
  validate(updateUserSchema),
  handleUpdateUser
);
router.post(
  '/:id/unlock',
  requirePermission('users:manage'),
  validate(idParamSchema, 'params'),
  handleUnlockUser
);

export default router;
