import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createMeetingBodySchema,
  updateMeetingBodySchema,
  meetingIdParamSchema,
  listMeetingsQuerySchema,
  attendanceChecklistBodySchema
} from '../validators/meetingValidators.js';
import * as meetingController from '../controllers/meetingController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List meetings (meetings:read)
router.get(
  '/',
  requirePermission('meetings:read'),
  validate(listMeetingsQuerySchema, 'query'),
  meetingController.listMeetings
);

// Create meeting (meetings:manage)
router.post(
  '/',
  requirePermission('meetings:manage'),
  validate(createMeetingBodySchema, 'body'),
  meetingController.createMeeting
);

// Get meeting details & attendance counts (meetings:read)
router.get(
  '/:id',
  requirePermission('meetings:read'),
  validate(meetingIdParamSchema, 'params'),
  meetingController.getMeeting
);

// Update meeting details / minutes / schedule (meetings:manage)
router.put(
  '/:id',
  requirePermission('meetings:manage'),
  validate(meetingIdParamSchema, 'params'),
  validate(updateMeetingBodySchema, 'body'),
  meetingController.updateMeeting
);

// Soft delete meeting (meetings:delete)
router.delete(
  '/:id',
  requirePermission('meetings:delete'),
  validate(meetingIdParamSchema, 'params'),
  meetingController.deleteMeeting
);

// Submit attendance checklist (meetings:manage)
router.post(
  '/:id/attendance',
  requirePermission('meetings:manage'),
  validate(meetingIdParamSchema, 'params'),
  validate(attendanceChecklistBodySchema, 'body'),
  meetingController.recordAttendance
);

export default router;
