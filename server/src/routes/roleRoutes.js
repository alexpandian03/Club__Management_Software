import express from 'express';
import { handleListRoles, handleUpdateRole } from '../controllers/roleController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import { roleIdParamSchema, updateRoleSchema } from '../validators/roleValidators.js';

const router = express.Router();

router.use(authenticate, mustChangePasswordGate);

router.get('/', requirePermission('roles:read'), handleListRoles);
router.put(
  '/:id',
  requirePermission('users:manage'),
  validate(roleIdParamSchema, 'params'),
  validate(updateRoleSchema),
  handleUpdateRole
);

export default router;
