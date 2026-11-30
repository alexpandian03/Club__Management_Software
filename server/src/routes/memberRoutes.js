import express from 'express';
import {
  handleListMembers,
  handleGetMember,
  handleCreateMember,
  handleUpdateMember,
  handleDeactivateMember,
  handleReactivateMember,
  handleExportMembers
} from '../controllers/memberController.js';
import { getMemberAttendanceSummary } from '../controllers/meetingController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission, requireAnyPermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createMemberSchema,
  updateMemberSchema,
  deactivateMemberSchema,
  memberIdParamSchema,
  listMembersQuerySchema
} from '../validators/memberValidators.js';

const router = express.Router();

router.use(authenticate, mustChangePasswordGate);

router.get('/', requirePermission('members:read'), validate(listMembersQuerySchema, 'query'), handleListMembers);
router.get('/export', requirePermission('members:export'), validate(listMembersQuerySchema, 'query'), handleExportMembers);
router.get('/:id', requirePermission('members:read'), validate(memberIdParamSchema, 'params'), handleGetMember);
router.get('/:id/attendance-summary', requireAnyPermission('members:read', 'meetings:read'), validate(memberIdParamSchema, 'params'), getMemberAttendanceSummary);
router.post('/', requirePermission('members:manage'), validate(createMemberSchema), handleCreateMember);
router.put('/:id', requirePermission('members:manage'), validate(memberIdParamSchema, 'params'), validate(updateMemberSchema), handleUpdateMember);
router.delete('/:id', requirePermission('members:manage'), validate(memberIdParamSchema, 'params'), validate(deactivateMemberSchema), handleDeactivateMember);
router.post('/:id/deactivate', requirePermission('members:manage'), validate(memberIdParamSchema, 'params'), validate(deactivateMemberSchema), handleDeactivateMember);
router.post('/:id/reactivate', requirePermission('members:manage'), validate(memberIdParamSchema, 'params'), handleReactivateMember);

export default router;
